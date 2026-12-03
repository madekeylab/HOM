"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree, type ThreeEvent } from "@react-three/fiber";
import { CameraControls, ContactShadows, Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { createKeycapGeometry, topAspect } from "@/lib/keycapGeometry";
import { BOARD_DEPTH, BOARD_WIDTH, KEYS } from "@/lib/layout";
import { makeTopTexture } from "@/lib/textures";
import type { DisplayMode, ProfileName } from "@/lib/types";

export type View = "single" | "board";

export interface SceneProps {
  imageUrl: string | null;
  sideColor: string;
  legendColor: string;
  profile: ProfileName;
  view: View;
  mode: DisplayMode;
  caseColor: string;
}

function useImage(url: string | null) {
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  useEffect(() => {
    if (!url) {
      setImg(null);
      return;
    }
    let cancelled = false;
    const el = new Image();
    el.decoding = "async";
    el.onload = () => !cancelled && setImg(el);
    el.src = url;
    return () => {
      cancelled = true;
    };
  }, [url]);
  return img;
}

interface CapProps {
  width: number;
  sculptRow: number;
  label: string;
  image: HTMLImageElement | null;
  sideColor: string;
  legendColor: string;
  profile: ProfileName;
  mode: DisplayMode;
}

function useCapResources({ width, sculptRow, label, image, sideColor, legendColor, profile, mode }: CapProps) {
  const geometry = useMemo(() => createKeycapGeometry(width, sculptRow, profile), [width, sculptRow, profile]);
  const texture = useMemo(
    () =>
      makeTopTexture({
        image,
        aspect: topAspect(width, sculptRow, profile),
        label,
        mode,
        topColor: sideColor,
        legendColor,
      }),
    [image, width, sculptRow, profile, label, mode, sideColor, legendColor],
  );
  useEffect(() => () => geometry.dispose(), [geometry]);
  useEffect(() => () => texture.dispose(), [texture]);
  return { geometry, texture };
}

function CapMaterials({ texture, sideColor }: { texture: THREE.Texture; sideColor: string }) {
  return (
    <>
      <meshPhysicalMaterial attach="material-0" color={sideColor} roughness={0.55} clearcoat={0.15} />
      <meshPhysicalMaterial attach="material-1" map={texture} roughness={0.5} clearcoat={0.15} />
    </>
  );
}

function SingleKeycap(props: Omit<CapProps, "width" | "sculptRow" | "label">) {
  const ref = useRef<THREE.Group>(null);
  const { geometry, texture } = useCapResources({ ...props, width: 1, sculptRow: 2, label: "" });
  useFrame((_, dt) => {
    if (ref.current) ref.current.rotation.y += dt * 0.35;
  });
  return (
    <group ref={ref} scale={2.4} position={[0, 0, 0]}>
      <mesh geometry={geometry} castShadow>
        <CapMaterials texture={texture} sideColor={props.sideColor} />
      </mesh>
    </group>
  );
}

const easeOutBack = (t: number) => {
  const c1 = 1.4;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
};

function BoardKey({ keyDef, index, ...rest }: Omit<CapProps, "width" | "sculptRow" | "label"> & {
  keyDef: (typeof KEYS)[number];
  index: number;
}) {
  const ref = useRef<THREE.Group>(null);
  const start = useRef<number | null>(null);
  const hovered = useRef(false);
  const press = useRef(0);
  const { geometry, texture } = useCapResources({
    ...rest,
    width: keyDef.width,
    sculptRow: keyDef.sculptRow,
    label: keyDef.label,
  });
  const x = keyDef.x + keyDef.width / 2 - BOARD_WIDTH / 2;
  const z = keyDef.row + 0.5 - BOARD_DEPTH / 2;
  const delay = (keyDef.x / BOARD_WIDTH) * 0.6 + keyDef.row * 0.08 + (index % 3) * 0.02;

  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    if (start.current === null) start.current = clock.elapsedTime;
    const t = THREE.MathUtils.clamp((clock.elapsedTime - start.current - delay) / 0.55, 0, 1);
    press.current = THREE.MathUtils.damp(press.current, hovered.current ? 1 : 0, 18, dt);
    g.position.y = (1 - easeOutBack(t)) * 2.5 - press.current * 0.12;
    g.visible = t > 0;
  });

  const over = (e: ThreeEvent<PointerEvent>) => {
    e.stopPropagation();
    hovered.current = true;
    document.body.style.cursor = "pointer";
  };
  const out = () => {
    hovered.current = false;
    document.body.style.cursor = "";
  };

  return (
    <group position={[x, 0.02, z]}>
      <group ref={ref} visible={false}>
        <mesh geometry={geometry} castShadow receiveShadow onPointerOver={over} onPointerOut={out}>
          <CapMaterials texture={texture} sideColor={rest.sideColor} />
        </mesh>
      </group>
    </group>
  );
}

function Keyboard({ caseColor, ...rest }: Omit<CapProps, "width" | "sculptRow" | "label"> & { caseColor: string }) {
  return (
    <group rotation={[THREE.MathUtils.degToRad(4), 0, 0]}>
      <RoundedBox args={[BOARD_WIDTH + 0.5, 0.6, BOARD_DEPTH + 0.5]} radius={0.18} smoothness={4} position={[0, -0.29, 0]} receiveShadow castShadow>
        <meshPhysicalMaterial color={caseColor} roughness={0.35} metalness={0.4} clearcoat={0.3} />
      </RoundedBox>
      <mesh position={[0, 0.015, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[BOARD_WIDTH + 0.05, BOARD_DEPTH + 0.05]} />
        <meshStandardMaterial color="#1b1b1f" roughness={0.8} />
      </mesh>
      {KEYS.map((k, i) => (
        <BoardKey key={`${k.row}-${i}`} keyDef={k} index={i} {...rest} />
      ))}
    </group>
  );
}

const BOARD_FOV = 35;

function CameraRig({ view }: { view: View }) {
  const ref = useRef<CameraControls>(null);
  const aspect = useThree((s) => s.size.width / Math.max(1, s.size.height));
  useEffect(() => {
    const c = ref.current;
    if (!c) return;
    if (view === "single") {
      void c.setLookAt(3.4, 3.6, 5.6, 0, 0.45, 0, true);
      return;
    }
    // Fit the whole board (plus margin) horizontally for the current viewport.
    const vfov = THREE.MathUtils.degToRad(BOARD_FOV);
    const hfov = 2 * Math.atan(Math.tan(vfov / 2) * aspect);
    const dist = Math.max((BOARD_WIDTH + 2.5) / 2 / Math.tan(hfov / 2), (BOARD_DEPTH + 5) / 2 / Math.tan(vfov / 2));
    const dir = new THREE.Vector3(0, 0.78, 0.62).normalize().multiplyScalar(dist);
    void c.setLookAt(dir.x, dir.y, dir.z, 0, -0.2, 0.4, true);
  }, [view, aspect]);
  return <CameraControls ref={ref} makeDefault minDistance={2} maxDistance={40} maxPolarAngle={Math.PI / 2.1} />;
}

export default function Scene({ imageUrl, view, caseColor, ...rest }: SceneProps) {
  const image = useImage(imageUrl);
  const capProps = { image, ...rest };
  return (
    <Canvas shadows dpr={[1, 2]} camera={{ position: [3.4, 3.6, 5.6], fov: BOARD_FOV }} gl={{ preserveDrawingBuffer: true }}>
      <color attach="background" args={["#0e0e12"]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[5, 10, 6]} intensity={1.6} castShadow shadow-mapSize={[2048, 2048]} shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} />
      <Environment resolution={256}>
        <Lightformer intensity={2} position={[0, 5, -5]} scale={[10, 5, 1]} />
        <Lightformer intensity={1.2} position={[-6, 2, 3]} rotation-y={Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={1.2} position={[6, 2, 3]} rotation-y={-Math.PI / 2} scale={[8, 3, 1]} />
        <Lightformer intensity={0.6} position={[0, -3, 0]} rotation-x={Math.PI / 2} scale={[10, 10, 1]} />
      </Environment>
      {view === "single" ? <SingleKeycap {...capProps} /> : <Keyboard {...capProps} caseColor={caseColor} />}
      <ContactShadows position={[0, view === "single" ? -0.01 : -0.62, 0]} opacity={0.55} scale={view === "single" ? 8 : 26} blur={2.4} far={4} />
      <CameraRig view={view} />
    </Canvas>
  );
}
