import { NextResponse } from "next/server";
import { analyzeTemplate } from "@/lib/claude";
import { fetchPostMeta } from "@/lib/fetchPost";
import { buildPostText, errorResponse } from "@/lib/api";
import { parseImages } from "@/lib/images";

/** 링크(+선택: 본문)를 받아 콘텐츠 템플릿으로 분해한다. */
export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { url?: string; text?: string; images?: unknown };
    const { url, text } = body;
    const images = parseImages(body.images);
    if (!url && !text?.trim() && images.length === 0) throw new Error("링크, 본문, 이미지 중 하나는 입력해 주세요.");

    const meta = url ? await fetchPostMeta(url) : null;
    const postText = buildPostText(meta, text);
    if (postText.length < 20 && images.length === 0) {
      throw new Error("게시물 내용을 가져오지 못했어요. 본문을 붙여넣거나 캡처 이미지를 올려 주세요.");
    }
    const template = await analyzeTemplate(postText, images);
    return NextResponse.json({ template, meta });
  } catch (err) {
    return errorResponse(err);
  }
}
