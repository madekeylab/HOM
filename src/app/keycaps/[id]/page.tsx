import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getKeycap } from "@/lib/db";
import { imageUrl, isDisplayMode, isHexColor, isProfile } from "@/lib/types";
import Showcase from "@/components/Showcase";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const k = getKeycap(id);
  if (!k) return {};
  return {
    title: k.name,
    description: k.description || `${k.name} 키캡을 3D로 감상하고 키보드에 장착해 보세요.`,
    openGraph: { images: [imageUrl(k.image)] },
  };
}

export default async function KeycapPage({ params, searchParams }: Params) {
  const { id } = await params;
  const keycap = getKeycap(id);
  if (!keycap) notFound();
  const sp = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const caseHex = one(sp.case) ? `#${one(sp.case)}` : undefined;

  return (
    <Showcase
      keycap={keycap}
      initial={{
        view: one(sp.view) === "board" ? "board" : "single",
        mode: isDisplayMode(one(sp.mode)) ? (one(sp.mode) as never) : undefined,
        profile: isProfile(one(sp.profile)) ? (one(sp.profile) as never) : undefined,
        caseColor: isHexColor(caseHex) ? caseHex : undefined,
      }}
    />
  );
}
