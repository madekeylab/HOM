# 네이버 플레이스 리뷰 크롤러

메이드키(플레이스 ID `1297847318`)의 방문자 리뷰를 CSV와 엑셀 파일로 저장합니다.

## 설치

```bash
pip install -r crawler/requirements.txt
python -m playwright install chromium
```

## 실행

```bash
python crawler/naver_place_reviews.py --headed --profile .naver-profile
```

- `--headed`: 브라우저 창을 띄워서 실행합니다. 네이버가 보안 확인(캡차)을 띄우면 창에서 직접 확인을 마치고 터미널에서 Enter를 누르면 이어서 수집합니다.
- `--profile`: 브라우저 프로필 폴더를 지정합니다. 한 번 네이버에 로그인해 두면 다음 실행부터 보안 확인이 덜 뜹니다.
- 다른 매장을 수집하려면 플레이스 ID를 인자로 넘기면 됩니다: `python crawler/naver_place_reviews.py <플레이스ID>`
- 결과는 `data/reviews.csv`, `data/reviews.xlsx`에 저장됩니다. 이 폴더는 git에 올리지 않습니다.

저장되는 열: review_id, 작성일시(KST), 별점, 작성자, 방문횟수, 인증방식, 본문, 키워드, 사진URL, 조회수, 사장님답글, 답글일자
