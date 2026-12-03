import Link from "next/link";
import { listKeycaps } from "@/lib/db";
import { PROFILES } from "@/lib/keycapGeometry";
import { imageUrl } from "@/lib/types";

export const dynamic = "force-dynamic";

export default function Gallery() {
  const keycaps = listKeycaps();
  return (
    <>
      <section className="hero">
        <h1>키캡 사진 한 장으로,<br />3D 쇼케이스부터 키보드 장착까지.</h1>
        <p>사진을 올리면 3D 키캡으로 돌려볼 수 있고, ‘키캡 적용하기’로 키보드 전체에 끼워볼 수 있어요.</p>
      </section>
      {keycaps.length === 0 ? (
        <div className="empty">
          <p>아직 등록된 키캡이 없어요. 첫 번째 키캡을 올려보세요!</p>
          <Link href="/upload" className="btn btn-primary">+ 키캡 올리기</Link>
        </div>
      ) : (
        <div className="grid">
          {keycaps.map((k) => (
            <Link key={k.id} href={`/keycaps/${k.id}`} className="card">
              <div className="card-cap" style={{ background: k.sideColor }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imageUrl(k.image)} alt={k.name} loading="lazy" />
              </div>
              <h3>{k.name}</h3>
              <div className="meta">
                <span className="tag">{PROFILES[k.profile].label}</span>{" "}
                {new Date(k.createdAt).toLocaleDateString("ko-KR")}
              </div>
            </Link>
          ))}
        </div>
      )}
    </>
  );
}
