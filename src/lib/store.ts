import { promises as fs } from "fs";
import path from "path";
import seed from "../../data/seed-tips.json";
import type { Tip } from "./types";

// MVP 저장소: 시드 데이터 + 사용자가 추가한 팁을 로컬 JSON 파일에 저장한다.
// 서버리스 환경(Vercel 등)에 배포할 땐 DB(Supabase, Postgres 등)로 바꿔야 한다.
const LOCAL_FILE = path.join(process.cwd(), "data", "tips.local.json");

async function readLocal(): Promise<Tip[]> {
  try {
    return JSON.parse(await fs.readFile(LOCAL_FILE, "utf8")) as Tip[];
  } catch {
    return [];
  }
}

export async function getAllTips(): Promise<Tip[]> {
  const local = await readLocal();
  return [...local, ...(seed as Tip[])].sort((a, b) =>
    b.createdAt.localeCompare(a.createdAt),
  );
}

export async function addTip(tip: Tip): Promise<void> {
  const local = await readLocal();
  local.unshift(tip);
  await fs.writeFile(LOCAL_FILE, JSON.stringify(local, null, 2), "utf8");
}

export async function hasSourceUrl(url: string): Promise<boolean> {
  return (await getAllTips()).some((t) => t.sourceUrl === url);
}
