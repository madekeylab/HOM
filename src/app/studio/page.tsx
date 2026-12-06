import { Studio } from "./Studio";

export default function StudioPage() {
  return (
    <div>
      <h1 className="text-3xl font-extrabold tracking-tight mb-2">콘텐츠 만들기</h1>
      <p className="text-[var(--muted)] mb-8">
        반응 좋은 게시물 링크를 넣으면 형식을 템플릿으로 분석하고, 같은 형식으로 내 주제의 콘텐츠를 써 드려요.
      </p>
      <Studio />
    </div>
  );
}
