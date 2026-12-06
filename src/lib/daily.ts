import type { Tip } from "./types";

/** 한국 시간 기준 오늘 날짜 (YYYY-MM-DD) */
export function todayKST(now = new Date()): string {
  return new Date(now.getTime() + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function hash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

/**
 * 날짜를 시드로 팁을 섞어 매일 다른 추천을 만든다.
 * 같은 날에는 누구에게나 같은 추천이 보이고, 최근 3일 안에 새로 들어온 팁은 우선 노출한다.
 */
export function pickDailyTips(tips: Tip[], date: string, count = 5): Tip[] {
  const threeDaysAgo = new Date(Date.parse(date) - 3 * 864e5).toISOString();
  const fresh = tips.filter((t) => t.createdAt >= threeDaysAgo);
  const rest = tips
    .filter((t) => t.createdAt < threeDaysAgo)
    .sort((a, b) => hash(date + a.id) - hash(date + b.id));

  const picked: Tip[] = [];
  const usedCategories = new Set<string>();
  // 카테고리가 겹치지 않게 먼저 한 바퀴 고르고, 모자라면 나머지로 채운다.
  for (const t of [...fresh, ...rest]) {
    if (picked.length >= count) break;
    if (!usedCategories.has(t.category)) {
      picked.push(t);
      usedCategories.add(t.category);
    }
  }
  for (const t of [...fresh, ...rest]) {
    if (picked.length >= count) break;
    if (!picked.includes(t)) picked.push(t);
  }
  return picked;
}
