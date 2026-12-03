"use client";

import dynamic from "next/dynamic";

// three.js needs the browser — never render it on the server.
const Scene = dynamic(() => import("./Scene"), {
  ssr: false,
  loading: () => <div style={{ display: "grid", placeItems: "center", height: "100%", color: "#9a9aab" }}>3D 불러오는 중…</div>,
});

export default Scene;
