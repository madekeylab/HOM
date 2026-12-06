import { getAllTips } from "@/lib/store";
import { TipLibrary } from "./TipLibrary";

export const dynamic = "force-dynamic";

export default async function TipsPage() {
  const tips = await getAllTips();
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight mb-2">꿀팁 모음</h1>
      <p className="text-[var(--muted)] mb-8">지금까지 모인 팁 {tips.length}개. 좋은 게시물을 찾으면 링크로 추가해 주세요.</p>
      <TipLibrary initialTips={tips} />
    </div>
  );
}
