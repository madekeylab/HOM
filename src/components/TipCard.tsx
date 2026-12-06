import type { Tip } from "@/lib/types";

const PLATFORM_LABEL: Record<Tip["platform"], string> = {
  instagram: "Instagram",
  threads: "Threads",
  직접입력: "에디터 픽",
};

export function TipCard({ tip, index }: { tip: Tip; index?: number }) {
  return (
    <article className="rounded-2xl border border-[var(--line)] bg-white p-6">
      <div className="flex items-center gap-2 text-xs text-[var(--muted)] mb-3">
        {index !== undefined && (
          <span className="font-bold text-[var(--accent)]">#{index + 1}</span>
        )}
        <span className="rounded-full bg-[#f2f0e8] px-2 py-0.5">{tip.category}</span>
        <span>{PLATFORM_LABEL[tip.platform]}</span>
        {tip.author && <span>@{tip.author}</span>}
      </div>
      <h3 className="text-lg font-bold mb-2">{tip.title}</h3>
      <p className="text-[15px] leading-relaxed text-[#3a3934] mb-4">{tip.summary}</p>
      <ol className="space-y-1.5 text-sm text-[#3a3934] list-decimal pl-5 marker:text-[var(--muted)]">
        {tip.steps.map((s, i) => (
          <li key={i}>{s}</li>
        ))}
      </ol>
      <div className="mt-4 flex flex-wrap items-center gap-2">
        {tip.tags.map((t) => (
          <span key={t} className="text-xs text-[var(--muted)]">#{t}</span>
        ))}
        {tip.sourceUrl && (
          <a
            href={tip.sourceUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ml-auto text-xs font-medium text-[var(--accent)] hover:underline"
          >
            원문 보기 →
          </a>
        )}
      </div>
    </article>
  );
}
