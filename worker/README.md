# LIFE TYPE v2·v3 · AI 그림 중계 서버 (fal.ai · Meta Muse Image 2)

사이트(GitHub Pages)는 누구나 코드를 볼 수 있어서 fal.ai 키를 넣으면 안 돼요.
이 Cloudflare Worker가 키를 숨긴 채 fal.ai를 대신 불러 줘요.

- 사진이 있으면 `meta/muse-image-2/edit`에 사진을 참고 이미지로 넣어 **같은 얼굴**로 그려요.
- 사진이 없으면 `meta/muse-image-2`로 그려요.
- `sync_mode`로 받아서 그림이 fal.ai 기록에 남지 않아요. 이 서버도 사진을 저장하지 않아요.
- `ALLOWED_ORIGINS`에 적은 사이트에서 온 요청만 받아요.
- 비용: 1장 약 $0.01 (한 판 24장 ≈ $0.24)

## 배포 (처음 한 번)

1. fal.ai 대시보드 → Billing에서 잔액을 충전하고, 지출 한도(spending limit)도 걸어 두세요.
2. fal.ai 대시보드 → Keys에서 API 키를 만들어요.
3. Cloudflare 계정을 만들고 이 폴더에서:
   ```
   npm i -g wrangler
   wrangler login
   wrangler secret put FAL_KEY      # 키는 여기에만 붙여 넣어요 (코드·저장소에 넣지 않기)
   wrangler deploy
   ```
4. 나온 주소(예: `https://lifetype-ai.내계정.workers.dev`)를 `v2/js/config.js`, `v3/js/config.js`의 `aiProxy`에 넣고 올려요.

`aiProxy`가 비어 있거나 잔액이 떨어지면 AI 그림 없이 기본 그림으로 보여 줘요. 무료 공개 도구(Hugging Face, Pollinations 등)는 쓰지 않아요.

## 보안
- 허용한 사이트(`ALLOWED_ORIGINS`)에서 온 요청만 받아요.
- 한 사람(IP)당 1분에 12장, 서버 전체 1분에 120장까지만 그려요 (`wrangler.toml`의 `ratelimits`). 숫자는 바꿀 수 있어요.
- 사진은 JPG·PNG·WEBP 데이터만, 1.5MB 이하만 받아요. 글자 수도 1500자로 잘라요.
- fal.ai 쪽 오류 내용(계정 정보가 들어 있을 수 있음)은 사이트로 보내지 않아요.
- 요청 로그를 남기지 않아요 (`observability` 꺼 둠). 사진·그림은 저장하지 않아요.
- Origin 검사는 브라우저가 아닌 프로그램이 흉내 낼 수 있어요. 그래서 요청 제한과 fal.ai 지출 한도가 마지막 방어선이에요.

## 주의
- 지금 결제가 테스트 모드라, 사이트에 들어온 누구나 그림을 만들 수 있어요(=비용 발생). 실제 결제를 붙이기 전까지는 fal.ai 지출 한도를 꼭 걸어 두세요.
