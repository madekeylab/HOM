"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Scene from "./SceneLoader";
import { PROFILES } from "@/lib/keycapGeometry";
import { averageColor, legendColorFor } from "@/lib/textures";
import { PROFILE_NAMES, type ProfileName } from "@/lib/types";

interface Crop { x: number; y: number; size: number } // natural-image pixels, square
const MAX_OUTPUT = 1024;

export default function UploadForm() {
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [crop, setCrop] = useState<Crop | null>(null);
  const [preview, setPreview] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [description, setDescription] = useState("");
  const [profile, setProfile] = useState<ProfileName>("cherry");
  const [sideColor, setSideColor] = useState("#d9d4c7");
  const [legendColor, setLegendColor] = useState("#1f1f1f");
  const [drag, setDrag] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const boxRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<{ kind: "move" | "resize"; sx: number; sy: number; start: Crop } | null>(null);

  const pick = (f: File | undefined | null) => {
    if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return setError("PNG, JPG, WEBP 이미지만 지원해요.");
    if (f.size > 10 * 1024 * 1024) return setError("이미지는 10MB 이하만 업로드할 수 있어요.");
    setError(null);
    setFile(f);
    if (!name) setName(f.name.replace(/\.[^.]+$/, "").slice(0, 60));
    setSrc((old) => {
      if (old) URL.revokeObjectURL(old);
      return URL.createObjectURL(f);
    });
  };

  useEffect(() => {
    if (!src) return;
    const el = new Image();
    el.onload = () => {
      const size = Math.round(Math.min(el.naturalWidth, el.naturalHeight) * 0.8);
      setImg(el);
      setCrop({ x: (el.naturalWidth - size) / 2, y: (el.naturalHeight - size) / 2, size });
    };
    el.src = src;
  }, [src]);

  const renderCrop = useCallback(
    (c: Crop): HTMLCanvasElement | null => {
      if (!img) return null;
      const out = Math.min(MAX_OUTPUT, Math.round(c.size));
      const canvas = document.createElement("canvas");
      canvas.width = out;
      canvas.height = out;
      canvas.getContext("2d")!.drawImage(img, c.x, c.y, c.size, c.size, 0, 0, out, out);
      return canvas;
    },
    [img],
  );

  // Refresh the 3D preview + suggested colours whenever the crop settles.
  const commitCrop = useCallback(
    (c: Crop, autoColor: boolean) => {
      const canvas = renderCrop(c);
      if (!canvas) return;
      setPreview(canvas.toDataURL("image/jpeg", 0.85));
      if (autoColor && img) {
        const color = averageColor(img, c.x, c.y, c.size, c.size);
        setSideColor(color);
        setLegendColor(legendColorFor(color));
      }
    },
    [img, renderCrop],
  );

  useEffect(() => {
    if (img && crop) commitCrop(crop, true);
    // only when a new image loads
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [img]);

  const scale = () => (boxRef.current && img ? img.naturalWidth / boxRef.current.clientWidth : 1);

  const onPointerDown = (kind: "move" | "resize") => (e: React.PointerEvent) => {
    if (!crop) return;
    e.preventDefault();
    e.stopPropagation();
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    gesture.current = { kind, sx: e.clientX, sy: e.clientY, start: crop };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || !img) return;
    const k = scale();
    const dx = (e.clientX - g.sx) * k;
    const dy = (e.clientY - g.sy) * k;
    const W = img.naturalWidth;
    const H = img.naturalHeight;
    if (g.kind === "move") {
      setCrop({
        size: g.start.size,
        x: Math.max(0, Math.min(W - g.start.size, g.start.x + dx)),
        y: Math.max(0, Math.min(H - g.start.size, g.start.y + dy)),
      });
    } else {
      const max = Math.min(W - g.start.x, H - g.start.y);
      const size = Math.max(32, Math.min(max, g.start.size + Math.max(dx, dy)));
      setCrop({ ...g.start, size });
    }
  };
  const onPointerUp = () => {
    if (gesture.current && crop) commitCrop(crop, true);
    gesture.current = null;
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!file || !crop) return setError("키캡 사진을 올려 주세요.");
    if (!name.trim()) return setError("키캡 이름을 입력해 주세요.");
    const canvas = renderCrop(crop);
    if (!canvas) return;
    setBusy(true);
    setError(null);
    try {
      const blob = await new Promise<Blob | null>((r) => canvas.toBlob(r, "image/webp", 0.9));
      if (!blob) throw new Error("이미지를 변환하지 못했어요.");
      const fd = new FormData();
      fd.set("name", name.trim());
      fd.set("description", description.trim());
      fd.set("profile", profile);
      fd.set("sideColor", sideColor);
      fd.set("legendColor", legendColor);
      fd.set("image", blob, "top.webp");
      fd.set("original", file);
      const res = await fetch("/api/keycaps", { method: "POST", body: fd });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error ?? "업로드에 실패했어요.");
      router.push(`/keycaps/${json.keycap.id}`);
      router.refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "업로드에 실패했어요.");
      setBusy(false);
    }
  };

  const pct = (v: number, total: number) => `${(v / total) * 100}%`;

  return (
    <form className="upload" onSubmit={submit}>
      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
        {!src || !img || !crop ? (
          <label
            className={`dropzone ${drag ? "drag" : ""}`}
            onDragOver={(e) => {
              e.preventDefault();
              setDrag(true);
            }}
            onDragLeave={() => setDrag(false)}
            onDrop={(e) => {
              e.preventDefault();
              setDrag(false);
              pick(e.dataTransfer.files[0]);
            }}
          >
            <div style={{ fontSize: 40 }}>📷</div>
            <strong>키캡 사진을 끌어다 놓거나 클릭해서 선택</strong>
            <span className="hint">PNG · JPG · WEBP, 10MB 이하 · 위에서 찍은 사진이 가장 잘 나와요</span>
            <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
          </label>
        ) : (
          <>
            <div className="cropper" ref={boxRef} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={src} alt="업로드한 키캡" />
              <div
                className="crop-box"
                onPointerDown={onPointerDown("move")}
                style={{
                  left: pct(crop.x, img.naturalWidth),
                  top: pct(crop.y, img.naturalHeight),
                  width: pct(crop.size, img.naturalWidth),
                  height: pct(crop.size, img.naturalHeight),
                }}
              >
                <div className="crop-handle" onPointerDown={onPointerDown("resize")} />
              </div>
            </div>
            <p className="hint">네모 상자를 드래그해 키캡 윗면에 맞추고, 오른쪽 아래 점으로 크기를 조절하세요.</p>
            <label className="btn btn-sm" style={{ alignSelf: "flex-start" }}>
              다른 사진 선택
              <input type="file" accept="image/png,image/jpeg,image/webp" hidden onChange={(e) => pick(e.target.files?.[0])} />
            </label>
          </>
        )}
      </div>

      <div className="panel" style={{ gap: 14 }}>
        <div className="preview">
          <Scene
            imageUrl={preview}
            sideColor={sideColor}
            legendColor={legendColor}
            profile={profile}
            view="single"
            mode="photo"
            caseColor="#2a2a30"
          />
        </div>
        <label className="field">
          키캡 이름 *
          <input type="text" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="예: GMK Olivia" />
        </label>
        <label className="field">
          설명
          <textarea value={description} maxLength={500} onChange={(e) => setDescription(e.target.value)} placeholder="재질, 각인 방식, 컬러 컨셉 등" />
        </label>
        <div className="field">
          프로파일
          <div className="seg">
            {PROFILE_NAMES.map((p) => (
              <button type="button" key={p} className={p === profile ? "on" : ""} onClick={() => setProfile(p)}>
                {PROFILES[p].label}
              </button>
            ))}
          </div>
        </div>
        <div className="row">
          <label className="field">
            옆면 색상 (자동 추출)
            <input type="color" value={sideColor} onChange={(e) => setSideColor(e.target.value)} />
          </label>
          <label className="field">
            각인 색상
            <input type="color" value={legendColor} onChange={(e) => setLegendColor(e.target.value)} />
          </label>
        </div>
        {error && <p className="error">{error}</p>}
        <button className="btn btn-primary btn-lg" type="submit" disabled={busy || !file}>
          {busy ? "올리는 중…" : "쇼케이스에 등록하기"}
        </button>
      </div>
    </form>
  );
}
