import { NextResponse } from "next/server";
import { getKeycap } from "@/lib/db";

export const runtime = "nodejs";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const keycap = getKeycap(id);
  if (!keycap) return NextResponse.json({ error: "Not found" }, { status: 404 });
  return NextResponse.json({ keycap });
}
