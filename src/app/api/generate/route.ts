import { NextResponse } from "next/server";
import { generateFromTemplate, TemplateSchema } from "@/lib/claude";
import { errorResponse } from "@/lib/api";

export async function POST(req: Request) {
  try {
    const body = (await req.json()) as { template?: unknown; topic?: string; audience?: string; extra?: string };
    const template = TemplateSchema.parse(body.template);
    if (!body.topic?.trim()) throw new Error("만들고 싶은 주제를 입력해 주세요.");
    const result = await generateFromTemplate({
      template,
      topic: body.topic.trim().slice(0, 500),
      audience: body.audience?.slice(0, 200),
      extra: body.extra?.slice(0, 1000),
    });
    return NextResponse.json(result);
  } catch (err) {
    return errorResponse(err);
  }
}
