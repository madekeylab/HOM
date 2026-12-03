import "server-only";
import fs from "node:fs/promises";
import path from "node:path";
import { nanoid } from "nanoid";
import { DATA_DIR } from "./db";

export const UPLOAD_DIR = path.join(DATA_DIR, "uploads");
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
export const FILE_NAME_RE = /^[A-Za-z0-9_-]+\.(png|jpg|webp)$/;

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", webp: "image/webp" };

/** Detect the real image type from magic bytes (never trust the client's MIME type). */
export function sniffImage(buf: Buffer): "png" | "jpg" | "webp" | null {
  if (buf.length > 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length > 12 && buf.toString("ascii", 0, 4) === "RIFF" && buf.toString("ascii", 8, 12) === "WEBP") return "webp";
  return null;
}

export async function saveImage(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new UploadError("이미지는 10MB 이하만 업로드할 수 있어요.");
  const buf = Buffer.from(await file.arrayBuffer());
  const ext = sniffImage(buf);
  if (!ext) throw new UploadError("PNG, JPG, WEBP 이미지만 지원해요.");
  await fs.mkdir(UPLOAD_DIR, { recursive: true });
  const name = `${nanoid(16)}.${ext}`;
  await fs.writeFile(path.join(UPLOAD_DIR, name), buf);
  return name;
}

export async function readImage(name: string): Promise<{ data: Buffer; mime: string } | null> {
  if (!FILE_NAME_RE.test(name)) return null;
  try {
    const data = await fs.readFile(path.join(UPLOAD_DIR, name));
    return { data, mime: MIME[name.split(".").pop()!] };
  } catch {
    return null;
  }
}

export async function deleteImage(name: string) {
  if (!FILE_NAME_RE.test(name)) return;
  await fs.rm(path.join(UPLOAD_DIR, name), { force: true });
}

export class UploadError extends Error {}
