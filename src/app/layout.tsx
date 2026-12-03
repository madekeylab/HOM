import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "HOM — 키캡 쇼케이스", template: "%s · HOM" },
  description: "키캡 사진을 올리고 3D로 감상하고, 키보드에 바로 장착해 보세요.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body>
        <header className="topbar">
          <Link href="/" className="logo">
            HOM<span>keycap showcase</span>
          </Link>
          <nav>
            <Link href="/">갤러리</Link>
            <Link href="/upload" className="btn btn-primary btn-sm">
              + 키캡 올리기
            </Link>
          </nav>
        </header>
        <main>{children}</main>
      </body>
    </html>
  );
}
