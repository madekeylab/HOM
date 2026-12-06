"use client";

import { useState } from "react";
import { Button, ErrorBox, inputCls, postJSON } from "@/components/ui";
import { ImagePicker, toPayload, type PickedImage } from "@/components/ImagePicker";
import type { Generated, Template } from "@/lib/claude";

function Step({ n, title, children }: { n: number; title: string; children: React.ReactNode }) {
  return (
    <section className="rounded-2xl border border-[var(--line)] bg-white p-6 space-y-3">
      <p className="font-bold">
        <span className="text-[var(--accent)] mr-2">{n}</span>
        {title}
      </p>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[88px_1fr] gap-3 text-sm py-2 border-t border-[var(--line)] first:border-t-0">
      <span className="text-[var(--muted)]">{label}</span>
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

function toPlainText(g: Generated) {
  return [
    g.hook,
    "",
    ...g.parts.map((p) => `[${p.label}]\n${p.text}`),
    "",
    "— 캡션 —",
    g.caption,
    "",
    g.hashtags.map((h) => `#${h}`).join(" "),
  ].join("\n");
}

export function Studio() {
  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [images, setImages] = useState<PickedImage[]>([]);
  const [template, setTemplate] = useState<Template | null>(null);

  const [topic, setTopic] = useState("");
  const [audience, setAudience] = useState("");
  const [extra, setExtra] = useState("");
  const [result, setResult] = useState<Generated | null>(null);

  const [loading, setLoading] = useState<"analyze" | "generate" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  async function analyze(e: React.FormEvent) {
    e.preventDefault();
    setLoading("analyze");
    setError(null);
    setTemplate(null);
    setResult(null);
    try {
      const data = await postJSON<{ template: Template }>("/api/analyze", {
        url: url || undefined,
        text: text || undefined,
        images: toPayload(images),
      });
      setTemplate(data.template);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(null);
    }
  }

  async function generate(e: React.FormEvent) {
    e.preventDefault();
    if (!template) return;
    setLoading("generate");
    setError(null);
    try {
      setResult(await postJSON<Generated>("/api/generate", { template, topic, audience, extra }));
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(null);
    }
  }

  async function copy() {
    if (!result) return;
    await navigator.clipboard.writeText(toPlainText(result));
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  }

  return (
    <div className="space-y-5">
      <Step n={1} title="참고할 게시물">
        <form onSubmit={analyze} className="space-y-3">
          <input
            className={inputCls}
            placeholder="인스타그램 또는 쓰레드 게시물 링크"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
          />
          <textarea
            className={inputCls + " min-h-28"}
            placeholder="(권장) 캡션을 붙여넣어 주세요. 릴스라면 대본도 함께요."
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <ImagePicker images={images} onChange={setImages} />
          <Button type="submit" loading={loading === "analyze"} disabled={!url && !text && images.length === 0}>
            템플릿 분석하기
          </Button>
        </form>
      </Step>

      {template && (
        <Step n={2} title="분석된 템플릿">
          <div>
            <Row label="형식">{template.format}</Row>
            <Row label="훅">
              <p className="font-medium">“{template.hook.text}”</p>
              <p className="text-[var(--muted)]">공식: {template.hook.pattern}</p>
            </Row>
            <Row label="구조">
              <ol className="list-decimal pl-5 space-y-1">
                {template.structure.map((s, i) => (
                  <li key={i}>
                    <b>{s.role}</b> — {s.description}
                  </li>
                ))}
              </ol>
            </Row>
            <Row label="말투">{template.tone}</Row>
            <Row label="비주얼">{template.visual_notes}</Row>
            <Row label="CTA">{template.cta}</Row>
            <Row label="해시태그">{template.hashtag_strategy}</Row>
            <Row label="잘 된 이유">
              <ul className="list-disc pl-5 space-y-1">
                {template.why_it_works.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            </Row>
          </div>
        </Step>
      )}

      {template && (
        <Step n={3} title="내 주제로 만들기">
          <form onSubmit={generate} className="space-y-3">
            <input
              className={inputCls}
              placeholder="주제 (예: 자취생 한 달 식비 20만원으로 버티기)"
              value={topic}
              onChange={(e) => setTopic(e.target.value)}
            />
            <input
              className={inputCls}
              placeholder="(선택) 타깃 독자 (예: 사회초년생)"
              value={audience}
              onChange={(e) => setAudience(e.target.value)}
            />
            <textarea
              className={inputCls + " min-h-20"}
              placeholder="(선택) 꼭 넣고 싶은 내용, 내 경험, 브랜드 정보 등"
              value={extra}
              onChange={(e) => setExtra(e.target.value)}
            />
            <Button type="submit" loading={loading === "generate"} disabled={!topic.trim()}>
              콘텐츠 생성하기
            </Button>
          </form>
        </Step>
      )}

      <ErrorBox message={error} />

      {result && (
        <section className="rounded-2xl bg-[var(--fg)] text-white p-6 space-y-5">
          <div className="flex items-center">
            <p className="font-bold">완성된 콘텐츠</p>
            <button onClick={copy} className="ml-auto text-sm rounded-lg bg-white/10 px-3 py-1.5 hover:bg-white/20">
              {copied ? "복사됨!" : "전체 복사"}
            </button>
          </div>
          <p className="text-xl font-extrabold leading-snug">{result.hook}</p>
          <div className="space-y-3">
            {result.parts.map((p, i) => (
              <div key={i} className="rounded-xl bg-white/5 p-4">
                <p className="text-xs text-white/50 mb-1">{p.label}</p>
                <p className="whitespace-pre-wrap leading-relaxed">{p.text}</p>
              </div>
            ))}
          </div>
          <div>
            <p className="text-xs text-white/50 mb-1">캡션</p>
            <p className="whitespace-pre-wrap leading-relaxed">{result.caption}</p>
            <p className="mt-2 text-sm text-[#f4a587]">{result.hashtags.map((h) => `#${h}`).join(" ")}</p>
          </div>
          <div>
            <p className="text-xs text-white/50 mb-1">제작 팁</p>
            <ul className="list-disc pl-5 text-sm text-white/80 space-y-1">
              {result.design_tips.map((t, i) => (
                <li key={i}>{t}</li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
