"use client";

import { useRef, useState } from "react";
import { MAX_IMAGES, type ImageInput } from "@/lib/images";

const MAX_EDGE = 1600; // 글자를 읽기엔 충분하고, 토큰·전송량은 줄이는 크기

export interface PickedImage extends ImageInput {
  id: string;
  previewUrl: string;
}

/** 브라우저에서 긴 변 1600px 이하 JPEG로 줄인다. GIF는 첫 프레임만 남는다. */
async function compress(file: File): Promise<PickedImage> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#fff"; // 투명 PNG 배경
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
  return {
    id: crypto.randomUUID(),
    mediaType: "image/jpeg",
    data: dataUrl.split(",")[1],
    previewUrl: dataUrl,
  };
}

export function ImagePicker({
  images,
  onChange,
}: {
  images: PickedImage[];
  onChange: (images: PickedImage[]) => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  async function addFiles(files: FileList | File[]) {
    const list = Array.from(files).filter((f) => f.type.startsWith("image/"));
    if (list.length === 0) return;
    const room = MAX_IMAGES - images.length;
    setNotice(list.length > room ? `이미지는 최대 ${MAX_IMAGES}장까지예요. 앞의 ${Math.max(room, 0)}장만 추가했어요.` : null);
    if (room <= 0) return;
    setBusy(true);
    try {
      const added: PickedImage[] = [];
      for (const f of list.slice(0, room)) {
        try {
          added.push(await compress(f));
        } catch {
          setNotice(`'${f.name}' 파일을 열 수 없어요. (HEIC는 JPG로 바꿔서 올려 주세요)`);
        }
      }
      onChange([...images, ...added]);
    } finally {
      setBusy(false);
    }
  }

  function move(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= images.length) return;
    const next = [...images];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  }

  return (
    <div
      onPaste={(e) => addFiles(e.clipboardData.files)}
      onDragOver={(e) => {
        e.preventDefault();
        setDragging(true);
      }}
      onDragLeave={() => setDragging(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragging(false);
        addFiles(e.dataTransfer.files);
      }}
      className={`rounded-xl border-2 border-dashed p-4 transition ${
        dragging ? "border-[var(--accent)] bg-[#fff4ef]" : "border-[var(--line)] bg-white"
      }`}
    >
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (e.target.files) addFiles(e.target.files);
          e.target.value = "";
        }}
      />

      {images.length > 0 && (
        <ol className="grid grid-cols-3 sm:grid-cols-5 gap-2 mb-3">
          {images.map((img, i) => (
            <li key={img.id} className="group relative aspect-[4/5] overflow-hidden rounded-lg border border-[var(--line)] bg-[#f2f0e8]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.previewUrl} alt={`${i + 1}번째 이미지`} className="h-full w-full object-cover" />
              <span className="absolute left-1 top-1 rounded bg-black/60 px-1.5 text-xs font-bold text-white">{i + 1}</span>
              <button
                type="button"
                onClick={() => onChange(images.filter((x) => x.id !== img.id))}
                className="absolute right-1 top-1 h-6 w-6 rounded-full bg-black/60 text-xs text-white hover:bg-black"
                aria-label="삭제"
              >
                ✕
              </button>
              <div className="absolute inset-x-0 bottom-0 flex justify-between p-1 sm:opacity-0 sm:group-hover:opacity-100 transition">
                <button type="button" onClick={() => move(i, -1)} className="h-6 w-6 rounded bg-white/90 text-xs" aria-label="앞으로">
                  ←
                </button>
                <button type="button" onClick={() => move(i, 1)} className="h-6 w-6 rounded bg-white/90 text-xs" aria-label="뒤로">
                  →
                </button>
              </div>
            </li>
          ))}
        </ol>
      )}

      <div className="flex flex-wrap items-center gap-3 text-sm">
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={busy || images.length >= MAX_IMAGES}
          className="rounded-lg border border-[var(--line)] px-3 py-2 font-medium hover:border-[var(--fg)] disabled:opacity-40"
        >
          {busy ? "이미지 준비 중…" : "＋ 이미지 추가"}
        </button>
        <span className="text-[var(--muted)]">
          캐러셀 장표·캡처를 순서대로 올려 주세요. 끌어다 놓기·붙여넣기(Ctrl+V)도 돼요. ({images.length}/{MAX_IMAGES})
        </span>
      </div>
      {notice && <p className="mt-2 text-sm text-[#b3261e]">{notice}</p>}
    </div>
  );
}

export function toPayload(images: PickedImage[]): ImageInput[] {
  return images.map(({ mediaType, data }) => ({ mediaType, data }));
}
