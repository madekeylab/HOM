"""네이버 플레이스 방문자 리뷰 크롤러.

실제 브라우저(Playwright)로 모바일 플레이스 리뷰 페이지를 열고,
페이지가 스스로 받아오는 리뷰 데이터(초기 HTML의 __APOLLO_STATE__ 와
'펼쳐서 더보기' 클릭 시 GraphQL 응답)를 모아 CSV / 엑셀로 저장한다.

네이버가 보안 확인(캡차)을 띄우면 자동으로 우회하지 않는다.
--headed 로 실행하면 열린 브라우저 창에서 사람이 직접 확인을 마친 뒤
터미널에서 Enter 를 눌러 이어서 수집할 수 있다.

사용 예:
    python crawler/naver_place_reviews.py 1297847318 --headed
"""

from __future__ import annotations

import argparse
import csv
import json
import os
import re
import sys
import time
from datetime import datetime, timedelta, timezone
from pathlib import Path

from playwright.sync_api import Response, sync_playwright

REVIEW_URL = "https://m.place.naver.com/place/{place_id}/review/visitor?reviewSort=recent"
GRAPHQL_HOST = "api.place.naver.com"
KST = timezone(timedelta(hours=9))

COLUMNS = [
    "review_id", "작성일시", "별점", "작성자", "방문횟수", "인증방식",
    "본문", "키워드", "사진URL", "조회수", "사장님답글", "답글일자",
]


def _to_kst(iso: str | None) -> str:
    if not iso:
        return ""
    try:
        dt = datetime.fromisoformat(iso.replace("Z", "+00:00"))
        return dt.astimezone(KST).strftime("%Y-%m-%d %H:%M")
    except ValueError:
        return iso


def normalize(item: dict, resolve=lambda x: x) -> dict:
    """GraphQL 리뷰 item(또는 Apollo 캐시 객체)을 한 줄짜리 레코드로 변환."""
    author = resolve(item.get("author") or {}) or {}
    reply = item.get("reply") or {}
    media = item.get("media") or []
    return {
        "review_id": item.get("reviewId") or item.get("id"),
        "작성일시": _to_kst(item.get("representativeVisitDateTime")) or item.get("created", ""),
        "별점": item.get("rating") or "",
        "작성자": author.get("nickname") or item.get("nickname") or "",
        "방문횟수": item.get("visitCount") or "",
        "인증방식": item.get("originType") or "",
        "본문": (item.get("body") or "").strip(),
        "키워드": ", ".join(k.get("name", "") for k in (item.get("votedKeywords") or [])),
        "사진URL": " ".join(m.get("thumbnail", "").split("?")[0] for m in media if m.get("thumbnail")),
        "조회수": item.get("viewCount") or "",
        "사장님답글": (reply.get("body") or "").strip(),
        "답글일자": reply.get("date") or reply.get("created") or "",
    }


def parse_initial_state(html: str) -> tuple[list[dict], int | None]:
    """초기 HTML에 들어있는 __APOLLO_STATE__ 에서 첫 페이지 리뷰를 꺼낸다."""
    m = re.search(r"window\.__APOLLO_STATE__\s*=\s*(\{.*?\});\s*window\.", html, re.S)
    if not m:
        return [], None
    state = json.loads(m.group(1))

    def resolve(obj):
        if isinstance(obj, dict) and "__ref" in obj:
            return state.get(obj["__ref"], {})
        return obj

    rows, total = [], None
    for key, val in state.get("ROOT_QUERY", {}).items():
        if key.startswith("visitorReviews(") and '"includeContent":true' in key:
            total = val.get("total")
            rows = [normalize(resolve(ref), resolve) for ref in val.get("items", [])]
            break
    return rows, total


def crawl(place_id: str, headed: bool, max_pages: int, delay: float, profile_dir: str | None) -> list[dict]:
    reviews: dict[str, dict] = {}
    state = {"total": None, "blocked": False, "last_count": 0}

    def on_response(resp: Response):
        if GRAPHQL_HOST not in resp.url or "graphql" not in resp.url:
            return
        body = resp.request.post_data or ""
        if "getVisitorReviews" not in body:
            return
        if resp.status != 200:
            state["blocked"] = True
            return
        try:
            data = resp.json()
        except Exception:
            state["blocked"] = True
            return
        for part in data if isinstance(data, list) else [data]:
            vr = ((part or {}).get("data") or {}).get("visitorReviews")
            if not vr:
                continue
            state["total"] = vr.get("total") or state["total"]
            for it in vr.get("items") or []:
                row = normalize(it)
                reviews.setdefault(row["review_id"], row)

    with sync_playwright() as p:
        launch_kw = {"headless": not headed}
        exe = os.environ.get("CHROMIUM_PATH")
        if exe:
            launch_kw["executable_path"] = exe
        device = p.devices["iPhone 13"]
        if profile_dir:
            ctx = p.chromium.launch_persistent_context(profile_dir, locale="ko-KR", **device, **launch_kw)
            browser = None
        else:
            browser = p.chromium.launch(**launch_kw)
            ctx = browser.new_context(locale="ko-KR", **device)
        page = ctx.new_page()
        page.on("response", on_response)

        resp = page.goto(REVIEW_URL.format(place_id=place_id), wait_until="networkidle")
        first, total = parse_initial_state(resp.text() if resp else page.content())
        for row in first:
            reviews.setdefault(row["review_id"], row)
        state["total"] = total
        print(f"[init] {len(reviews)}건 / 전체 {total}건")

        for i in range(max_pages):
            if state["total"] and len(reviews) >= state["total"]:
                break
            btn = page.get_by_text("펼쳐서 더보기").last
            if not btn.count():
                print("[done] 더보기 버튼이 없습니다.")
                break
            before = len(reviews)
            state["blocked"] = False
            btn.scroll_into_view_if_needed()
            btn.click()
            page.wait_for_timeout(int(delay * 1000))

            if state["blocked"]:
                if headed and sys.stdin.isatty():
                    input("[captcha] 브라우저 창에서 보안 확인을 완료한 뒤 Enter 를 누르세요...")
                    continue
                print("[stop] 네이버 보안 확인(캡차)에 막혔습니다. --headed 로 실행해 직접 확인해 주세요.")
                break
            print(f"[page {i + 2}] {len(reviews)}건 / 전체 {state['total']}건")
            if len(reviews) == before:
                time.sleep(delay)

        ctx.close()
        if browser:
            browser.close()

    return sorted(reviews.values(), key=lambda r: r["작성일시"], reverse=True)


def save(rows: list[dict], out: Path) -> None:
    out.parent.mkdir(parents=True, exist_ok=True)
    csv_path = out.with_suffix(".csv")
    with csv_path.open("w", newline="", encoding="utf-8-sig") as f:
        w = csv.DictWriter(f, fieldnames=COLUMNS)
        w.writeheader()
        w.writerows(rows)
    print(f"[save] {csv_path}")
    try:
        import pandas as pd

        xlsx_path = out.with_suffix(".xlsx")
        pd.DataFrame(rows, columns=COLUMNS).to_excel(xlsx_path, index=False)
        print(f"[save] {xlsx_path}")
    except ImportError:
        print("[skip] pandas/openpyxl 이 없어 엑셀 저장은 건너뜁니다.")


def main() -> None:
    ap = argparse.ArgumentParser(description="네이버 플레이스 방문자 리뷰 크롤러")
    ap.add_argument("place_id", nargs="?", default="1297847318", help="플레이스 ID (기본: 메이드키)")
    ap.add_argument("--headed", action="store_true", help="브라우저 창을 띄워 실행 (캡차 수동 확인용)")
    ap.add_argument("--max-pages", type=int, default=100, help="더보기 최대 클릭 횟수")
    ap.add_argument("--delay", type=float, default=2.5, help="요청 간 대기(초)")
    ap.add_argument("--profile", help="브라우저 프로필 폴더 (네이버 로그인 유지용)")
    ap.add_argument("-o", "--out", default="data/reviews", help="저장 경로 (확장자 제외)")
    args = ap.parse_args()

    rows = crawl(args.place_id, args.headed, args.max_pages, args.delay, args.profile)
    print(f"[result] 총 {len(rows)}건 수집")
    save(rows, Path(args.out))


if __name__ == "__main__":
    main()
