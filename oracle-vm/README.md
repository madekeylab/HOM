# 오라클 무료 VM 자동 신청

자리가 날 때까지 5분마다 무료 ARM VM(2 OCPU / 12GB / 디스크 50GB, Ubuntu 24.04)을 신청합니다.
API 키를 쓰므로 브라우저 로그인이나 쿠키 연장이 필요 없습니다.

## 1. API 키 발급 (한 번만)

1. [오라클 클라우드](https://cloud.oracle.com)에 가입하고 로그인합니다.
2. 오른쪽 위 프로필 → **User settings** → **API keys**(또는 **Tokens and keys**) → **Add API key**
3. **Generate API key pair** → **Download private key** → **Add**
4. 내려받은 파일을 홈 폴더의 `.oci` 폴더에 `oci_api_key.pem` 이름으로 옮깁니다.
5. 화면의 **Configuration file preview** 내용을 같은 폴더에 `config`(확장자 없음)로 저장하고,
   `key_file` 줄을 `key_file=~/.oci/oci_api_key.pem` 으로 고칩니다.

Mac/Linux는 `chmod 600 ~/.oci/config ~/.oci/oci_api_key.pem` 도 실행합니다.
개인 키는 채팅에 붙여넣거나 이 저장소에 올리지 마세요.

## 2. 실행

Python 3이 필요합니다. 이 폴더에서 실행하세요. Windows는 `python3` 대신 `py` 를 씁니다.

```bash
python3 -m venv .venv
```

```bash
.venv/bin/python -m pip install -r requirements.txt
```

로그인 확인 (아무것도 만들지 않음):

```bash
.venv/bin/python create_vm.py --check
```

시작:

```bash
.venv/bin/python create_vm.py
```

Windows는 `.venv/bin/python` 대신 `.venv\Scripts\python` 을 씁니다.
성공하면 SSH 접속 명령을 출력하고 끝납니다. 멈추려면 Ctrl+C.
컴퓨터가 잠들면 시도도 멈추니 절전을 꺼 두세요.

## 알아둘 점

- 필요한 네트워크와 SSH 키(`~/.ssh/oracle_free_vm`)는 자동으로 만듭니다. SSH 포트(22)는 인터넷에 열립니다.
- ARM VM이 이미 있으면 무료 한도를 넘지 않도록 새로 만들지 않습니다. 디스크 무료 한도는 확인하지 않습니다.
- 자리 부족은 계속 재시도하고, 요청 제한에 걸리면 간격을 늘립니다. 권한·한도 오류는 바로 멈춥니다.
- 오라클은 오래 놀고 있는 무료 VM을 회수할 수 있습니다.
