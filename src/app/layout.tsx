import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "HOM · 오늘의 꿀팁",
  description: "인스타그램·쓰레드 꿀팁을 매일 골라주고, 잘 된 게시물 템플릿으로 내 콘텐츠를 만들어요.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen">
        <header className="border-b border-[var(--line)] bg-white/70 backdrop-blur sticky top-0 z-10">
          <nav className="mx-auto max-w-3xl px-5 h-14 flex items-center gap-6 text-sm">
            <Link href="/" className="font-extrabold text-lg tracking-tight">
              HOM<span className="text-[var(--accent)]">.</span>
            </Link>
            <Link href="/" className="text-[var(--muted)] hover:text-[var(--fg)]">오늘의 꿀팁</Link>
            <Link href="/tips" className="text-[var(--muted)] hover:text-[var(--fg)]">꿀팁 모음</Link>
            <Link href="/studio" className="text-[var(--muted)] hover:text-[var(--fg)]">콘텐츠 만들기</Link>
          </nav>
        </header>
        <main className="mx-auto max-w-3xl px-5 py-10">{children}</main>
      </body>
    </html>
  );
}
