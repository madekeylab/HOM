import { NextResponse } from "next/server";
import { nanoid } from "nanoid";
import { insertKeycap, listKeycaps } from "@/lib/db";
import { deleteImage, saveImage, UploadError } from "@/lib/storage";
import { isHexColor, isProfile, type Keycap } from "@/lib/types";

export const runtime = "nodejs";

export async function GET() {
  return NextResponse.json({ keycaps: listKeycaps() });
}

export async function POST(req: Request) {
  let form: FormData;
  try {
    form = await req.formData();
  } catch {
    return NextResponse.json({ error: "잘못된 요청이에요." }, { status: 400 });
  }

  const name = String(form.get("name") ?? "").trim().slice(0, 60);
  const description = String(form.get("description") ?? "").trim().slice(0, 500);
  const profile = form.get("profile");
  const sideColor = form.get("sideColor");
  const legendColor = form.get("legendColor");
  const image = form.get("image");
  const original = form.get("original");

  if (!name) return NextResponse.json({ error: "키캡 이름을 입력해 주세요." }, { status: 400 });
  if (!isProfile(profile)) return NextResponse.json({ error: "알 수 없는 프로파일이에요." }, { status: 400 });
  if (!isHexColor(sideColor) || !isHexColor(legendColor))
    return NextResponse.json({ error: "색상 값이 올바르지 않아요." }, { status: 400 });
  if (!(image instanceof File)) return NextResponse.json({ error: "키캡 사진을 올려 주세요." }, { status: 400 });

  const saved: string[] = [];
  try {
    const imageName = await saveImage(image);
    saved.push(imageName);
    let originalName: string | null = null;
    if (original instanceof File && original.size > 0) {
      originalName = await saveImage(original);
      saved.push(originalName);
    }
    const keycap: Keycap = {
      id: nanoid(10),
      name,
      description,
      profile,
      sideColor: sideColor.toLowerCase(),
      legendColor: legendColor.toLowerCase(),
      image: imageName,
      original: originalName,
      createdAt: new Date().toISOString(),
    };
    insertKeycap(keycap);
    return NextResponse.json({ keycap }, { status: 201 });
  } catch (err) {
    await Promise.all(saved.map(deleteImage));
    if (err instanceof UploadError) return NextResponse.json({ error: err.message }, { status: 400 });
    console.error(err);
    return NextResponse.json({ error: "저장 중 오류가 발생했어요." }, { status: 500 });
  }
}
