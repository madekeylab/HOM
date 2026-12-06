import { NextResponse } from "next/server";
import { randomUUID } from "crypto";
import { extractTip } from "@/lib/claude";
import { fetchPostMeta } from "@/lib/fetchPost";
import { addTip, getAllTips, hasSourceUrl } from "@/lib/store";
import { buildPostText, errorResponse } from "@/lib/api";
import { parseImages } from "@/lib/images";
import type { Tip } from "@/lib/types";

export async function GET() {
  return NextResponse.json(await getAllTips());
}

/** 링크(+선택: 본문)를 받아 꿀팁으로 정리해 저장한다. */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string; text?: string; images?: unknown };
    const { url, text } = body;
    const images = parseImages(body.images);
    if (!url && !text?.trim() && images.length === 0) throw new Error("링크, 본문, 이미지 중 하나는 입력해 주세요.");

    const meta = url ? await fetchPostMeta(url) : null;
    if (meta && (await hasSourceUrl(meta.url))) throw new Error("이미 등록된 게시물이에요.");

    const postText = buildPostText(meta, text);
    if (postText.length < 20 && images.length === 0) {
      throw new Error("게시물 내용을 가져오지 못했어요. 본문을 붙여넣거나 캡처 이미지를 올려 주세요.");
    }

    const extracted = await extractTip(postText, images);
    if (!extracted.is_tip) throw new Error("따라 할 만한 팁을 찾지 못했어요. 다른 게시물을 시도해 주세요.");

    const tip: Tip = {
      id: randomUUID(),
      title: extracted.title,
      summary: extracted.summary,
      steps: extracted.steps,
      category: extracted.category,
      tags: extracted.tags,
      platform: meta?.platform ?? "직접입력",
      sourceUrl: meta?.url ?? null,
      author: meta?.title?.match(/@([\w.]+)/)?.[1] ?? null,
      createdAt: new Date().toISOString(),
    };
    await addTip(tip);
    return NextResponse.json(tip);
  } catch (err) {
    return errorResponse(err);
  }
}
