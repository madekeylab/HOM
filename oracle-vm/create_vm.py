#!/usr/bin/env python3
"""오라클 클라우드 무료 ARM VM을 자리가 날 때까지 주기적으로 신청한다.

~/.oci/config 의 API 키로 인증한다. 만들어지면 접속 주소를 출력하고 끝난다.
"""
import argparse
import subprocess
import sys
import time
from datetime import datetime
from pathlib import Path

import oci
from oci.core import models as m
from oci.exceptions import RequestException, ServiceError

SHAPE = "VM.Standard.A1.Flex"
FREE_OCPUS = 2
FREE_MEMORY_GB = 12
NAME = "free-arm-vm"
MAX_WAIT = 3600
DEAD = ("TERMINATED", "TERMINATING")


class Fatal(Exception):
    """다시 시도해도 해결되지 않는 문제."""


def log(msg):
    print(f"[{datetime.now():%m-%d %H:%M:%S}] {msg}", flush=True)


def is_transient(e):
    if isinstance(e, ServiceError):
        return e.status == 429 or e.status >= 500
    return isinstance(e, RequestException)


def fetch_all(fn, *args, **kwargs):
    return oci.pagination.list_call_get_all_results(fn, *args, **kwargs).data


def ssh_public_key(path):
    pub = Path(f"{path}.pub")
    if not pub.exists():
        if path.exists():
            raise Fatal(f"{path} 는 있는데 {pub} 가 없습니다. --ssh-key 로 다른 경로를 지정하세요.")
        path.parent.mkdir(mode=0o700, parents=True, exist_ok=True)
        subprocess.run(["ssh-keygen", "-q", "-t", "ed25519", "-N", "", "-f", str(path)], check=True)
        log(f"SSH 키를 만들었습니다: {path}")
    return pub.read_text().strip()


class Creator:
    def __init__(self, config, public_key):
        opts = {"retry_strategy": oci.retry.NoneRetryStrategy(), "timeout": (10, 60)}
        self.config = config
        self.root = config["tenancy"]
        self.public_key = public_key
        self.identity = oci.identity.IdentityClient(config, **opts)
        self.compute = oci.core.ComputeClient(config, **opts)
        self.net = oci.core.VirtualNetworkClient(config, **opts)
        self.launch_args = None

    def check_home_region(self):
        regions = self.identity.list_region_subscriptions(self.root).data
        home = next(r.region_name for r in regions if r.is_home_region)
        if home != self.config["region"]:
            raise Fatal(f"무료 VM은 홈 리전에서만 됩니다. ~/.oci/config 의 region 을 {home} 로 바꾸세요.")

    def arm_instances(self):
        """계정 전체에서 살아 있는 ARM VM."""
        compartments = fetch_all(self.identity.list_compartments, self.root,
                                 compartment_id_in_subtree=True, access_level="ACCESSIBLE",
                                 lifecycle_state="ACTIVE")
        found = []
        for cid in [self.root] + [c.id for c in compartments]:
            found += [i for i in fetch_all(self.compute.list_instances, cid)
                      if i.shape == SHAPE and i.lifecycle_state not in DEAD]
        return found

    def find_or_create(self, list_fn, create_fn, details, **filters):
        for item in fetch_all(list_fn, self.root, **filters):
            if item.display_name == details.display_name and item.lifecycle_state in ("AVAILABLE", "PROVISIONING"):
                return item
        log(f"네트워크 생성: {details.display_name}")
        return create_fn(details).data

    def subnet_id(self):
        vcn = self.find_or_create(
            self.net.list_vcns, self.net.create_vcn,
            m.CreateVcnDetails(compartment_id=self.root, display_name=f"{NAME}-vcn", cidr_blocks=["10.0.0.0/16"]))
        oci.wait_until(self.net, self.net.get_vcn(vcn.id), "lifecycle_state", "AVAILABLE", max_wait_seconds=120)
        gateway = self.find_or_create(
            self.net.list_internet_gateways, self.net.create_internet_gateway,
            m.CreateInternetGatewayDetails(compartment_id=self.root, vcn_id=vcn.id,
                                           display_name=f"{NAME}-gateway", is_enabled=True),
            vcn_id=vcn.id)
        table = self.net.get_route_table(vcn.default_route_table_id).data
        if not any(r.network_entity_id == gateway.id for r in table.route_rules):
            route = m.RouteRule(destination="0.0.0.0/0", destination_type="CIDR_BLOCK", network_entity_id=gateway.id)
            self.net.update_route_table(table.id, m.UpdateRouteTableDetails(route_rules=table.route_rules + [route]))
        subnet = self.find_or_create(
            self.net.list_subnets, self.net.create_subnet,
            m.CreateSubnetDetails(compartment_id=self.root, vcn_id=vcn.id,
                                  display_name=f"{NAME}-subnet", cidr_block="10.0.0.0/24"),
            vcn_id=vcn.id)
        oci.wait_until(self.net, self.net.get_subnet(subnet.id), "lifecycle_state", "AVAILABLE", max_wait_seconds=120)
        return subnet.id

    def prepare(self):
        self.check_home_region()
        images = self.compute.list_images(
            self.root, operating_system="Canonical Ubuntu", operating_system_version="24.04",
            shape=SHAPE, sort_by="TIMECREATED", sort_order="DESC").data
        if not images:
            raise Fatal("Ubuntu 24.04 ARM 이미지를 찾지 못했습니다.")
        zones = [ad.name for ad in self.identity.list_availability_domains(self.root).data]
        self.launch_args = (images[0].id, self.subnet_id(), zones)

    def attempt(self):
        """한 바퀴 시도한다. 만들어졌거나 이미 있으면 인스턴스를, 자리가 없으면 None 을 돌려준다."""
        # 응답이 끊긴 사이 만들어졌을 수도 있으므로 매번 먼저 확인한다.
        existing = self.arm_instances()
        for inst in existing:
            if inst.display_name == NAME:
                return inst
        ocpus = sum(i.shape_config.ocpus for i in existing)
        memory = sum(i.shape_config.memory_in_gbs for i in existing)
        if existing:
            raise Fatal(f"이미 ARM VM이 있습니다({ocpus:g} OCPU/{memory:g}GB). "
                        "더 만들면 무료 한도를 넘어 요금이 나올 수 있어 멈춥니다.")
        if self.launch_args is None:
            self.prepare()
        image, subnet, zones = self.launch_args
        for zone in zones:
            details = m.LaunchInstanceDetails(
                compartment_id=self.root, availability_domain=zone, display_name=NAME, shape=SHAPE,
                shape_config=m.LaunchInstanceShapeConfigDetails(ocpus=FREE_OCPUS, memory_in_gbs=FREE_MEMORY_GB),
                source_details=m.InstanceSourceViaImageDetails(image_id=image, boot_volume_size_in_gbs=50),
                create_vnic_details=m.CreateVnicDetails(subnet_id=subnet, assign_public_ip=True),
                metadata={"ssh_authorized_keys": self.public_key})
            try:
                return self.compute.launch_instance(details).data
            except ServiceError as e:
                if e.status < 500 or "capacity" not in str(e.message).lower():
                    raise
                log(f"자리 없음: {zone}")
        return None

    def wait_for_ip(self, inst):
        """실행될 때까지 기다려 공인 IP를 돌려준다. 생성이 취소됐으면 None."""
        deadline = time.time() + 900
        while time.time() < deadline:
            try:
                state = self.compute.get_instance(inst.id).data.lifecycle_state
                if state in DEAD:
                    return None
                if state == "STOPPED":
                    raise Fatal("VM은 이미 있지만 꺼져 있습니다. 오라클 콘솔에서 켜 주세요.")
                if state == "RUNNING":
                    for a in self.compute.list_vnic_attachments(inst.compartment_id, instance_id=inst.id).data:
                        if a.lifecycle_state == "ATTACHED":
                            ip = self.net.get_vnic(a.vnic_id).data.public_ip
                            if ip:
                                return ip
            except (ServiceError, RequestException) as e:
                if not is_transient(e):
                    raise
            time.sleep(10)
        raise Fatal("VM은 만들어졌지만 IP를 확인하지 못했습니다. 오라클 콘솔에서 확인하세요.")


def run(creator, interval, once=False):
    wait = interval
    while True:
        try:
            inst = creator.attempt()
            if inst:
                log("VM을 확보했습니다. 켜지는 중...")
                ip = creator.wait_for_ip(inst)
                if ip:
                    return ip
                log("생성이 도중에 취소됐습니다.")
            wait = interval
        except (ServiceError, RequestException) as e:
            if not is_transient(e):
                raise
            if isinstance(e, ServiceError) and e.status == 429:
                wait = min(wait * 2, max(MAX_WAIT, interval))
                log("요청이 너무 잦다고 합니다. 간격을 늘립니다.")
            else:
                wait = interval
                log(f"일시적인 오류: {getattr(e, 'message', None) or type(e).__name__}")
        if once:
            return None
        log(f"{wait / 60:g}분 뒤 다시 시도합니다.")
        time.sleep(wait)


def main():
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument("--profile", default="DEFAULT", help="~/.oci/config 프로필")
    p.add_argument("--minutes", type=float, default=5, help="시도 간격(분), 최소 1")
    p.add_argument("--ssh-key", type=Path, default=Path.home() / ".ssh" / "oracle_free_vm")
    p.add_argument("--check", action="store_true", help="로그인만 확인하고 아무것도 만들지 않음")
    p.add_argument("--once", action="store_true", help="한 번만 시도")
    args = p.parse_args()
    if args.minutes < 1:
        p.error("--minutes 는 1 이상이어야 합니다.")
    try:
        config = oci.config.from_file(profile_name=args.profile)
        oci.config.validate_config(config)
        if args.check:
            creator = Creator(config, "")
            creator.check_home_region()
            log(f"로그인 성공. 리전 {config['region']}, 현재 ARM VM {len(creator.arm_instances())}개")
            return 0
        key = args.ssh_key.expanduser()
        ip = run(Creator(config, ssh_public_key(key)), args.minutes * 60, args.once)
        if not ip:
            return 1
        log(f'완료! 접속: ssh -i "{key}" ubuntu@{ip}')
        return 0
    except KeyboardInterrupt:
        log("중지했습니다.")
        return 130
    except Fatal as e:
        log(f"중단: {e}")
    except ServiceError as e:
        log(f"중단: 오라클이 요청을 거부했습니다 ({e.status} {e.code}): {e.message}")
    except RequestException as e:
        log(f"중단: 오라클에 연결하지 못했습니다: {e}")
    except (oci.exceptions.ClientError, OSError, subprocess.CalledProcessError) as e:
        log(f"중단: 설정을 확인하세요: {e}")
    return 2


if __name__ == "__main__":
    sys.exit(main())
