import * as THREE from "three";
import type { DisplayMode } from "./types";

const PX_PER_UNIT = 256;

/** Draws the keycap top: the photo (cover-cropped to the top's aspect), a flat colour, and/or a legend. */
export function makeTopTexture(opts: {
  image: HTMLImageElement | null;
  aspect: number;
  label: string;
  mode: DisplayMode;
  topColor: string;
  legendColor: string;
}): THREE.CanvasTexture {
  const { image, aspect, label, mode, topColor, legendColor } = opts;
  const h = PX_PER_UNIT;
  const w = Math.min(2048, Math.round(h * aspect));
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d")!;

  ctx.fillStyle = topColor;
  ctx.fillRect(0, 0, w, h);

  if (mode !== "color-legend" && image && image.naturalWidth > 0) {
    const iw = image.naturalWidth;
    const ih = image.naturalHeight;
    const k = h / ih;
    if (w > iw * k * 1.6) {
      // Wide keys (shift, space…): keep the photo's left/right edges and stretch a clean
      // strip between them, so the cap keeps its shading without a giant zoomed-in legend.
      const edge = iw * 0.3;
      const strip = iw * 0.04;
      const dEdge = edge * k;
      ctx.drawImage(image, 0, 0, edge, ih, 0, 0, dEdge, h);
      ctx.drawImage(image, edge - strip, 0, strip, ih, dEdge - 1, 0, w - 2 * dEdge + 2, h);
      ctx.drawImage(image, iw - edge, 0, edge, ih, w - dEdge, 0, dEdge, h);
    } else {
      const scale = Math.max(w / iw, h / ih);
      const sw = w / scale;
      const sh = h / scale;
      ctx.drawImage(image, (iw - sw) / 2, (ih - sh) / 2, sw, sh, 0, 0, w, h);
    }
  }

  if (mode !== "photo" && label) {
    const isChar = label.length === 1;
    ctx.fillStyle = legendColor;
    ctx.textBaseline = "middle";
    ctx.font = `600 ${isChar ? h * 0.36 : h * 0.17}px "Pretendard", "Inter", system-ui, sans-serif`;
    if (isChar) {
      ctx.textAlign = "center";
      ctx.fillText(label, w / 2, h / 2);
    } else {
      ctx.textAlign = "left";
      ctx.fillText(label, h * 0.16, h * 0.3);
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

export function legendColorFor(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  });
  const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
  return lum > 0.35 ? "#1f1f1f" : "#f4f4f4";
}

/** Average colour of an image region, as #rrggbb. */
export function averageColor(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number) {
  const c = document.createElement("canvas");
  c.width = 32;
  c.height = 32;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.drawImage(source, sx, sy, sw, sh, 0, 0, 32, 32);
  const d = ctx.getImageData(0, 0, 32, 32).data;
  let r = 0, g = 0, b = 0;
  for (let i = 0; i < d.length; i += 4) {
    r += d[i];
    g += d[i + 1];
    b += d[i + 2];
  }
  const n = d.length / 4;
  return "#" + [r, g, b].map((v) => Math.round(v / n).toString(16).padStart(2, "0")).join("");
}
