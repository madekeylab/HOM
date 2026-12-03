import type { Metadata } from "next";
import UploadForm from "@/components/UploadForm";

export const metadata: Metadata = { title: "키캡 올리기" };

export default function UploadPage() {
  return (
    <>
      <section className="hero" style={{ paddingBottom: 20 }}>
        <h1>키캡 올리기</h1>
        <p>키캡 윗면이 잘 보이는 사진을 올리고, 윗면 영역만 네모로 잘라주세요.</p>
      </section>
      <UploadForm />
    </>
  );
}
