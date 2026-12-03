export const PROFILE_NAMES = ["cherry", "oem", "sa", "xda"] as const;
export type ProfileName = (typeof PROFILE_NAMES)[number];

export const DISPLAY_MODES = ["photo", "photo-legend", "color-legend"] as const;
export type DisplayMode = (typeof DISPLAY_MODES)[number];

export interface Keycap {
  id: string;
  name: string;
  description: string;
  profile: ProfileName;
  sideColor: string;
  legendColor: string;
  image: string; // stored filename of the cropped top image
  original: string | null; // stored filename of the original upload
  createdAt: string;
}

export function isProfile(v: unknown): v is ProfileName {
  return typeof v === "string" && (PROFILE_NAMES as readonly string[]).includes(v);
}

export function isDisplayMode(v: unknown): v is DisplayMode {
  return typeof v === "string" && (DISPLAY_MODES as readonly string[]).includes(v);
}

export function isHexColor(v: unknown): v is string {
  return typeof v === "string" && /^#[0-9a-fA-F]{6}$/.test(v);
}

export function imageUrl(file: string) {
  return `/api/uploads/${file}`;
}
