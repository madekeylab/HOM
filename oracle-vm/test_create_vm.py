import unittest
from types import SimpleNamespace as NS
from unittest.mock import MagicMock, patch

import create_vm as c


def err(status, code, msg):
    return c.ServiceError(status, code, {}, msg)


FULL = err(500, "InternalError", "Out of host capacity.")


def creator(existing=(), launches=()):
    x = c.Creator.__new__(c.Creator)
    x.root, x.public_key = "root", "ssh-ed25519 test"
    x.compute, x.net, x.identity = MagicMock(), MagicMock(), MagicMock()
    x.arm_instances = MagicMock(return_value=list(existing))
    x.launch_args = ("img", "sub", ["AD-1", "AD-2"])
    x.compute.launch_instance.side_effect = list(launches)
    x.wait_for_ip = MagicMock(return_value="1.2.3.4")
    return x


def vm(name, ocpus=1, mem=6):
    return NS(display_name=name, shape_config=NS(ocpus=ocpus, memory_in_gbs=mem))


@patch.object(c, "log")
@patch.object(c.time, "sleep")
class Tests(unittest.TestCase):
    def test_retries_capacity_until_success(self, sleep, _):
        x = creator(launches=[FULL, FULL, FULL, NS(data=vm(c.NAME))])
        self.assertEqual(c.run(x, 300), "1.2.3.4")
        sleep.assert_called_once_with(300)
        d = x.compute.launch_instance.call_args.args[0]
        self.assertEqual((d.shape_config.ocpus, d.shape_config.memory_in_gbs), (2, 12))

    def test_backs_off_when_throttled(self, sleep, _):
        t = err(429, "TooManyRequests", "slow")
        c.run(creator(launches=[t, t, NS(data=vm(c.NAME))]), 300)
        self.assertEqual([a.args[0] for a in sleep.call_args_list], [600, 1200])

    def test_stops_on_permanent_error(self, sleep, _):
        with self.assertRaises(c.ServiceError):
            c.run(creator(launches=[err(400, "LimitExceeded", "limit")]), 300)
        sleep.assert_not_called()

    def test_does_not_create_second_vm(self, sleep, _):
        x = creator(existing=[vm(c.NAME)])
        self.assertEqual(c.run(x, 300), "1.2.3.4")
        x.compute.launch_instance.assert_not_called()

    def test_refuses_to_exceed_free_limit(self, sleep, _):
        x = creator(existing=[vm("other")])
        with self.assertRaises(c.Fatal):
            c.run(x, 300)
        x.compute.launch_instance.assert_not_called()

    def test_timeout_then_finds_created_vm(self, sleep, _):
        x = creator(launches=[c.RequestException("timeout")])
        x.arm_instances.side_effect = [[], [vm(c.NAME)]]
        self.assertEqual(c.run(x, 300), "1.2.3.4")
        self.assertEqual(x.compute.launch_instance.call_count, 1)


if __name__ == "__main__":
    unittest.main()
