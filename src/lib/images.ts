import { z } from "zod";

export const MAX_IMAGES = 10;
const MAX_BASE64_BYTES = 5 * 1024 * 1024; // Claude API 이미지 1장당 한도 5MB

export const ImageInputSchema = z.object({
  mediaType: z.enum(["image/jpeg", "image/png", "image/webp", "image/gif"], "JPG, PNG, WEBP, GIF 이미지만 올릴 수 있어요."),
  data: z
    .string()
    .max(MAX_BASE64_BYTES, "이미지 한 장이 너무 커요 (최대 5MB).")
    .regex(/^[A-Za-z0-9+/]+=*$/, "이미지 데이터 형식이 올바르지 않아요."),
});
export type ImageInput = z.infer<typeof ImageInputSchema>;

/** 요청 본문의 images 필드를 검증한다. 없으면 빈 배열. */
export function parseImages(raw: unknown): ImageInput[] {
  if (raw === undefined || raw === null) return [];
  return z
    .array(ImageInputSchema)
    .max(MAX_IMAGES, `이미지는 최대 ${MAX_IMAGES}장까지 올릴 수 있어요.`)
    .parse(raw);
}
