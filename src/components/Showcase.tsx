"use client";

import { useState } from "react";
import Scene from "./SceneLoader";
import type { View } from "./Scene";
import { PROFILES } from "@/lib/keycapGeometry";
import { imageUrl, PROFILE_NAMES, type DisplayMode, type Keycap, type ProfileName } from "@/lib/types";

const CASE_COLORS = ["#2a2a30", "#c9c9cf", "#1d2a44", "#7a1e2b", "#d8c3a5", "#3e5641"];
const MODE_LABEL: Record<DisplayMode, string> = {
  photo: "사진 그대로",
  "photo-legend": "사진+각인",
  "color-legend": "색상+각인",
};

export default function Showcase({
  keycap,
  initial,
}: {
  keycap: Keycap;
  initial: { view: View; mode?: DisplayMode; profile?: ProfileName; caseColor?: string };
}) {
  const [view, setView] = useState<View>(initial.view);
  const [mode, setMode] = useState<DisplayMode>(initial.mode ?? "photo");
  const [profile, setProfile] = useState<ProfileName>(initial.profile ?? keycap.profile);
  const [caseColor, setCaseColor] = useState(initial.caseColor ?? CASE_COLORS[0]);
  const [copied, setCopied] = useState(false);

  const share = async () => {
    const url = new URL(window.location.href);
    url.search = "";
    if (view === "board") {
      url.searchParams.set("view", "board");
      url.searchParams.set("mode", mode);
      url.searchParams.set("case", caseColor.slice(1));
    }
    if (profile !== keycap.profile) url.searchParams.set("profile", profile);
    await navigator.clipboard.writeText(url.toString());
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="showcase">
      <div className="stage">
        <Scene
          imageUrl={imageUrl(keycap.image)}
          sideColor={keycap.sideColor}
          legendColor={keycap.legendColor}
          profile={profile}
          view={view}
          mode={mode}
          caseColor={caseColor}
        />
        <div className="stage-hint">드래그로 회전 · 스크롤로 확대</div>
        <div className="stage-cta">
          {view === "single" ? (
            <button className="btn btn-primary btn-lg" onClick={() => setView("board")}>
              ⌨️ 키캡 적용하기
            </button>
          ) : (
            <button className="btn btn-lg" onClick={() => setView("single")}>
              ← 키캡만 보기
            </button>
          )}
        </div>
      </div>

      <aside className="panel">
        <div>
          <h1>{keycap.name}</h1>
          <div className="meta" style={{ marginTop: 6 }}>
            {new Date(keycap.createdAt).toLocaleDateString("ko-KR")} 등록
          </div>
        </div>
        {keycap.description && <p className="desc">{keycap.description}</p>}

        <div className="field">
          프로파일
          <div className="seg">
            {PROFILE_NAMES.map((p) => (
              <button key={p} className={p === profile ? "on" : ""} onClick={() => setProfile(p)}>
                {PROFILES[p].label}
              </button>
            ))}
          </div>
        </div>

        {view === "board" && (
          <>
            <div className="field">
              키보드 표시 방식
              <div className="seg">
                {(Object.keys(MODE_LABEL) as DisplayMode[]).map((m) => (
                  <button key={m} className={m === mode ? "on" : ""} onClick={() => setMode(m)}>
                    {MODE_LABEL[m]}
                  </button>
                ))}
              </div>
            </div>
            <div className="field">
              하우징 색상
              <div className="swatches">
                {CASE_COLORS.map((c) => (
                  <button
                    key={c}
                    className={`swatch ${c === caseColor ? "on" : ""}`}
                    style={{ background: c }}
                    onClick={() => setCaseColor(c)}
                    aria-label={`하우징 색상 ${c}`}
                  />
                ))}
                <input type="color" value={caseColor} onChange={(e) => setCaseColor(e.target.value)} style={{ width: 34, height: 28, padding: 0, border: "none", background: "none" }} />
              </div>
            </div>
          </>
        )}

        <button className="btn" onClick={share}>
          🔗 {view === "board" ? "장착 화면 링크 복사" : "링크 복사"}
        </button>
        {copied && <span className="toast">링크를 복사했어요!</span>}
      </aside>
    </div>
  );
}
