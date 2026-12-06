import Link from "next/link";
import { TipCard } from "@/components/TipCard";
import { pickDailyTips, todayKST } from "@/lib/daily";
import { getAllTips } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const date = todayKST();
  const tips = pickDailyTips(await getAllTips(), date, 5);
  const [y, m, d] = date.split("-");

  return (
    <div>
      <section className="mb-10">
        <p className="text-sm text-[var(--muted)] mb-2">{y}년 {Number(m)}월 {Number(d)}일</p>
        <h1 className="text-3xl font-extrabold tracking-tight leading-tight">
          오늘 써먹을 꿀팁 <span className="text-[var(--accent)]">{tips.length}개</span>
        </h1>
        <p className="mt-3 text-[var(--muted)]">
          인스타그램·쓰레드에서 모은 팁 중에 매일 다른 분야로 골라 드려요.
        </p>
      </section>

      <div className="space-y-4">
        {tips.map((tip, i) => (
          <TipCard key={tip.id} tip={tip} index={i} />
        ))}
      </div>

      <section className="mt-12 grid gap-4 sm:grid-cols-2">
        <Link href="/tips" className="rounded-2xl border border-[var(--line)] bg-white p-6 hover:border-[var(--fg)] transition">
          <p className="font-bold mb-1">꿀팁 제보하기 →</p>
          <p className="text-sm text-[var(--muted)]">좋은 게시물 링크를 넣으면 AI가 정리해서 모음에 추가해요.</p>
        </Link>
        <Link href="/studio" className="rounded-2xl bg-[var(--fg)] text-white p-6 hover:opacity-90 transition">
          <p className="font-bold mb-1">이 형식으로 내 콘텐츠 만들기 →</p>
          <p className="text-sm text-white/70">잘 된 게시물 링크를 넣으면 템플릿을 분석해 내 주제로 만들어 줘요.</p>
        </Link>
      </section>
    </div>
  );
}
