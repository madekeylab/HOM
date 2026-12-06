import type { Platform } from "./types";

const ALLOWED_HOSTS: Record<string, Platform> = {
  "instagram.com": "instagram",
  "www.instagram.com": "instagram",
  "threads.net": "threads",
  "www.threads.net": "threads",
  "threads.com": "threads",
  "www.threads.com": "threads",
};

export interface PostMeta {
  url: string;
  platform: Platform;
  title: string | null;
  description: string | null;
  image: string | null;
}

export function detectPlatform(rawUrl: string): { url: URL; platform: Platform } {
  let url: URL;
  try {
    url = new URL(rawUrl.trim());
  } catch {
    throw new Error("올바른 링크 형식이 아니에요.");
  }
  const platform = ALLOWED_HOSTS[url.hostname.toLowerCase()];
  if (url.protocol !== "https:" || !platform) {
    throw new Error("인스타그램 또는 쓰레드 링크만 지원해요.");
  }
  return { url, platform };
}

function decodeEntities(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&amp;/g, "&");
}

function metaContent(html: string, prop: string): string | null {
  const re = new RegExp(
    `<meta[^>]+(?:property|name)=["']${prop}["'][^>]*content=["']([^"']*)["']|<meta[^>]+content=["']([^"']*)["'][^>]*(?:property|name)=["']${prop}["']`,
    "i",
  );
  const m = html.match(re);
  const v = m?.[1] ?? m?.[2];
  return v ? decodeEntities(v) : null;
}

/**
 * 공개 게시물의 Open Graph 메타데이터(제목·설명·대표 이미지)를 가져온다.
 * 인스타그램/쓰레드는 로그인 벽이나 봇 차단으로 메타데이터를 안 주는 경우가 많아서
 * 실패해도 에러를 던지지 않고 빈 값을 돌려준다. 그럴 땐 사용자가 본문을 직접 붙여넣는다.
 */
export async function fetchPostMeta(rawUrl: string): Promise<PostMeta> {
  const { url, platform } = detectPlatform(rawUrl);
  const empty: PostMeta = { url: url.toString(), platform, title: null, description: null, image: null };
  try {
    const res = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; HOMBot/0.1)", "Accept-Language": "ko,en;q=0.8" },
      redirect: "follow",
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok) return empty;
    const html = (await res.text()).slice(0, 500_000);
    return {
      ...empty,
      title: metaContent(html, "og:title"),
      description: metaContent(html, "og:description") ?? metaContent(html, "description"),
      image: metaContent(html, "og:image"),
    };
  } catch {
    return empty;
  }
}
