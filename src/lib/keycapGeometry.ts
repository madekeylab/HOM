import * as THREE from "three";
import type { ProfileName } from "./types";

/**
 * Procedural keycap model. 1 scene unit = 1u = 19.05mm key pitch.
 * The cap is lofted from a rounded-rect base to a smaller, sculpted top face with a dish.
 * Geometry group 0 = sides (solid colour), group 1 = top face (UV-mapped to the photo).
 */
interface Profile {
  label: string;
  heights: number[]; // per sculpt row R1..R4
  tilts: number[]; // top-face tilt in degrees per row (positive = faces the typist)
  dish: number; // dish depth
  topInset: number; // how much smaller the top is per side
  topShiftBack: number; // top face offset towards the back
  bottomRadius: number;
  topRadius: number;
}

export const PROFILES: Record<ProfileName, Profile> = {
  cherry: {
    label: "Cherry",
    heights: [0.49, 0.42, 0.39, 0.42],
    tilts: [9, 4, 0, -6],
    dish: 0.03,
    topInset: 0.13,
    topShiftBack: 0.05,
    bottomRadius: 0.05,
    topRadius: 0.07,
  },
  oem: {
    label: "OEM",
    heights: [0.6, 0.5, 0.46, 0.5],
    tilts: [10, 5, 1, -6],
    dish: 0.025,
    topInset: 0.14,
    topShiftBack: 0.07,
    bottomRadius: 0.05,
    topRadius: 0.06,
  },
  sa: {
    label: "SA",
    heights: [0.72, 0.64, 0.64, 0.72],
    tilts: [12, 4, -3, -10],
    dish: 0.045,
    topInset: 0.16,
    topShiftBack: 0.03,
    bottomRadius: 0.08,
    topRadius: 0.14,
  },
  xda: {
    label: "XDA",
    heights: [0.48, 0.48, 0.48, 0.48],
    tilts: [0, 0, 0, 0],
    dish: 0.03,
    topInset: 0.1,
    topShiftBack: 0,
    bottomRadius: 0.07,
    topRadius: 0.12,
  },
};

const KEY_GAP = 0.05;
const CORNER_SEGMENTS = 6;
const SIDE_RINGS = 8;
const TOP_RINGS = 6;

function roundedRect(hx: number, hz: number, r: number): [number, number][] {
  r = Math.max(0.001, Math.min(r, hx, hz));
  const cx = hx - r;
  const cz = hz - r;
  const corners: [number, number, number][] = [
    [cx, cz, 0],
    [-cx, cz, Math.PI / 2],
    [-cx, -cz, Math.PI],
    [cx, -cz, (3 * Math.PI) / 2],
  ];
  const pts: [number, number][] = [];
  for (const [x, z, start] of corners) {
    for (let k = 0; k < CORNER_SEGMENTS; k++) {
      const a = start + (k / (CORNER_SEGMENTS - 1)) * (Math.PI / 2);
      pts.push([x + r * Math.cos(a), z + r * Math.sin(a)]);
    }
  }
  return pts;
}

export function capDimensions(widthU: number, row: number, profileName: ProfileName, depthU = 1) {
  const p = PROFILES[profileName];
  const r = Math.max(0, Math.min(3, row));
  const bhx = (widthU - KEY_GAP) / 2;
  const bhz = (depthU - KEY_GAP) / 2;
  return {
    profile: p,
    height: p.heights[r],
    tilt: THREE.MathUtils.degToRad(p.tilts[r]),
    bhx,
    bhz,
    thx: bhx - p.topInset,
    thz: bhz - p.topInset,
  };
}

/** Aspect ratio (width / depth) of the printable top face. */
export function topAspect(widthU: number, row: number, profileName: ProfileName) {
  const d = capDimensions(widthU, row, profileName);
  return d.thx / d.thz;
}

export function createKeycapGeometry(widthU: number, row: number, profileName: ProfileName): THREE.BufferGeometry {
  const { profile: p, height, tilt, bhx, bhz, thx, thz } = capDimensions(widthU, row, profileName);
  const tanT = Math.tan(tilt);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  // --- sides: loft from base ring to top ring -------------------------------------------
  const ringSize = 4 * CORNER_SEGMENTS;
  for (let i = 0; i <= SIDE_RINGS; i++) {
    const t = i / SIDE_RINGS;
    const e = Math.pow(t, 1.35); // slightly convex walls
    const hx = THREE.MathUtils.lerp(bhx, thx, e);
    const hz = THREE.MathUtils.lerp(bhz, thz, e);
    const r = THREE.MathUtils.lerp(p.bottomRadius, p.topRadius, e);
    const cz = -p.topShiftBack * e;
    for (const [x, z] of roundedRect(hx, hz, r)) {
      positions.push(x, height * t - z * tanT * t, z + cz);
      uvs.push(0, 0);
    }
  }
  for (let i = 0; i < SIDE_RINGS; i++) {
    for (let j = 0; j < ringSize; j++) {
      const a = i * ringSize + j;
      const b = i * ringSize + ((j + 1) % ringSize);
      const c = a + ringSize;
      const d = b + ringSize;
      indices.push(a, c, b, b, c, d);
    }
  }
  const sideIndexCount = indices.length;

  // --- top face: concentric rings with a spherical dish ----------------------------------
  const topStart = positions.length / 3;
  const cz = -p.topShiftBack;
  for (let k = 0; k < TOP_RINGS; k++) {
    const s = 1 - k / TOP_RINGS;
    const dishY = -p.dish * (1 - s * s);
    for (const [x, z] of roundedRect(thx * s, thz * s, p.topRadius * s)) {
      positions.push(x, height - z * tanT + dishY, z + cz);
      uvs.push((x + thx) / (2 * thx), 1 - (z + thz) / (2 * thz));
    }
  }
  const center = positions.length / 3;
  positions.push(0, height - p.dish, cz);
  uvs.push(0.5, 0.5);

  for (let k = 0; k < TOP_RINGS; k++) {
    const outer = topStart + k * ringSize;
    const inner = topStart + (k + 1) * ringSize;
    for (let j = 0; j < ringSize; j++) {
      const j1 = (j + 1) % ringSize;
      if (k === TOP_RINGS - 1) {
        indices.push(outer + j, center, outer + j1);
      } else {
        indices.push(outer + j, inner + j, outer + j1, outer + j1, inner + j, inner + j1);
      }
    }
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("uv", new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.addGroup(0, sideIndexCount, 0);
  geo.addGroup(sideIndexCount, indices.length - sideIndexCount, 1);
  geo.computeVertexNormals();
  return geo;
}
