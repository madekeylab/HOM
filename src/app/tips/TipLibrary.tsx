"use client";

import { useMemo, useState } from "react";
import { TipCard } from "@/components/TipCard";
import { Button, ErrorBox, inputCls, postJSON } from "@/components/ui";
import { ImagePicker, toPayload, type PickedImage } from "@/components/ImagePicker";
import { CATEGORIES, type Tip } from "@/lib/types";

export function TipLibrary({ initialTips }: { initialTips: Tip[] }) {
  const [tips, setTips] = useState(initialTips);
  const [category, setCategory] = useState<string>("전체");
  const [query, setQuery] = useState("");

  const [url, setUrl] = useState("");
  const [text, setText] = useState("");
  const [images, setImages] = useState<PickedImage[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return tips.filter(
      (t) =>
        (category === "전체" || t.category === category) &&
        (!q || [t.title, t.summary, ...t.tags].join(" ").toLowerCase().includes(q)),
    );
  }, [tips, category, query]);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    try {
      const tip = await postJSON<Tip>("/api/tips", {
        url: url || undefined,
        text: text || undefined,
        images: toPayload(images),
      });
      setTips((prev) => [tip, ...prev]);
      setUrl("");
      setText("");
      setImages([]);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <form onSubmit={submit} className="rounded-2xl border border-[var(--line)] bg-white p-6 space-y-3 mb-10">
        <p className="font-bold">꿀팁 추가하기</p>
        <input
          className={inputCls}
          placeholder="https://www.instagram.com/p/…  또는  https://www.threads.net/@…/post/…"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
        />
        <textarea
          className={inputCls + " min-h-24"}
          placeholder="(선택) 게시물 본문·캡션을 붙여넣으면 더 정확해요. 링크에서 내용을 못 가져올 때는 본문이나 캡처 이미지가 필요해요."
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <ImagePicker images={images} onChange={setImages} />
        <ErrorBox message={error} />
        <Button type="submit" loading={loading} disabled={!url && !text && images.length === 0}>
          AI로 정리해서 추가
        </Button>
      </form>

      <div className="flex flex-wrap gap-2 mb-4">
        {["전체", ...CATEGORIES].map((c) => (
          <button
            key={c}
            onClick={() => setCategory(c)}
            className={`rounded-full px-3 py-1.5 text-sm border transition ${
              category === c
                ? "bg-[var(--fg)] text-white border-[var(--fg)]"
                : "bg-white border-[var(--line)] text-[var(--muted)] hover:text-[var(--fg)]"
            }`}
          >
            {c}
          </button>
        ))}
      </div>
      <input className={inputCls + " mb-6"} placeholder="검색 (제목, 내용, 태그)" value={query} onChange={(e) => setQuery(e.target.value)} />

      <div className="space-y-4">
        {filtered.map((tip) => (
          <TipCard key={tip.id} tip={tip} />
        ))}
        {filtered.length === 0 && <p className="text-center text-[var(--muted)] py-10">해당하는 팁이 없어요.</p>}
      </div>
    </div>
  );
}
