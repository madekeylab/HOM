"use client";

export const inputCls =
  "w-full rounded-xl border border-[var(--line)] bg-white px-4 py-3 text-[15px] outline-none focus:border-[var(--fg)] placeholder:text-[#aaa79c]";

export function Button({
  loading,
  children,
  ...props
}: React.ButtonHTMLAttributes<HTMLButtonElement> & { loading?: boolean }) {
  return (
    <button
      {...props}
      disabled={loading || props.disabled}
      className="rounded-xl bg-[var(--fg)] px-5 py-3 text-sm font-bold text-white disabled:opacity-40 hover:opacity-90 transition"
    >
      {loading ? "AI가 분석 중…" : children}
    </button>
  );
}

export function ErrorBox({ message }: { message: string | null }) {
  if (!message) return null;
  return <p className="rounded-xl bg-[#fdecea] px-4 py-3 text-sm text-[#b3261e]">{message}</p>;
}

export async function postJSON<T>(url: string, body: unknown): Promise<T> {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error ?? "요청에 실패했어요.");
  return data as T;
}
