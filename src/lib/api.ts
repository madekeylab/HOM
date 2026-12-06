import Anthropic from "@anthropic-ai/sdk";
import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function errorResponse(err: unknown) {
  if (err instanceof ZodError) {
    return NextResponse.json({ error: err.issues[0]?.message ?? "입력값이 올바르지 않아요." }, { status: 400 });
  }
  if (err instanceof Anthropic.AuthenticationError) {
    return NextResponse.json({ error: "서버에 Claude API 키가 설정되지 않았어요." }, { status: 500 });
  }
  if (err instanceof Anthropic.RateLimitError) {
    return NextResponse.json({ error: "요청이 많아요. 잠시 후 다시 시도해 주세요." }, { status: 429 });
  }
  if (err instanceof Anthropic.APIError) {
    return NextResponse.json({ error: "AI 서버 오류가 났어요. 다시 시도해 주세요." }, { status: 502 });
  }
  if (err instanceof Anthropic.AnthropicError) {
    // 요청 전에 SDK가 던지는 오류(대부분 API 키 미설정)
    console.error(err);
    return NextResponse.json({ error: "서버에 Claude API 키가 설정되지 않았어요. .env.local을 확인해 주세요." }, { status: 500 });
  }
  const message = err instanceof Error ? err.message : "알 수 없는 오류";
  return NextResponse.json({ error: message }, { status: 400 });
}

/** 링크 메타데이터 + 사용자가 붙여넣은 본문을 합쳐 분석용 텍스트를 만든다. */
export function buildPostText(meta: { title: string | null; description: string | null } | null, pasted?: string) {
  const parts = [meta?.title, meta?.description, pasted?.trim()].filter(Boolean);
  return parts.join("\n\n");
}
