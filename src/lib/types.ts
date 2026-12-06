export const CATEGORIES = [
  "생산성",
  "AI·툴",
  "디자인",
  "마케팅",
  "커리어",
  "돈관리",
  "생활",
  "기타",
] as const;

export type Category = (typeof CATEGORIES)[number];

export type Platform = "instagram" | "threads" | "직접입력";

export interface Tip {
  id: string;
  title: string;
  summary: string;
  steps: string[];
  category: Category;
  tags: string[];
  platform: Platform;
  sourceUrl: string | null;
  author: string | null;
  createdAt: string;
}
