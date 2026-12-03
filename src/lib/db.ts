import "server-only";
import { DatabaseSync } from "node:sqlite";
import fs from "node:fs";
import path from "node:path";
import type { Keycap, ProfileName } from "./types";

export const DATA_DIR = process.env.DATA_DIR ?? path.join(process.cwd(), "data");

let db: DatabaseSync | null = null;

function getDb() {
  if (db) return db;
  fs.mkdirSync(DATA_DIR, { recursive: true });
  db = new DatabaseSync(path.join(DATA_DIR, "keycaps.db"));
  db.exec(`
    CREATE TABLE IF NOT EXISTS keycaps (
      id           TEXT PRIMARY KEY,
      name         TEXT NOT NULL,
      description  TEXT NOT NULL DEFAULT '',
      profile      TEXT NOT NULL,
      side_color   TEXT NOT NULL,
      legend_color TEXT NOT NULL,
      image        TEXT NOT NULL,
      original     TEXT,
      created_at   TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS keycaps_created_at ON keycaps(created_at DESC);
  `);
  return db;
}

interface Row {
  id: string;
  name: string;
  description: string;
  profile: string;
  side_color: string;
  legend_color: string;
  image: string;
  original: string | null;
  created_at: string;
}

function toKeycap(r: Row): Keycap {
  return {
    id: r.id,
    name: r.name,
    description: r.description,
    profile: r.profile as ProfileName,
    sideColor: r.side_color,
    legendColor: r.legend_color,
    image: r.image,
    original: r.original,
    createdAt: r.created_at,
  };
}

export function listKeycaps(limit = 100): Keycap[] {
  const rows = getDb()
    .prepare("SELECT * FROM keycaps ORDER BY created_at DESC LIMIT ?")
    .all(limit) as unknown as Row[];
  return rows.map(toKeycap);
}

export function getKeycap(id: string): Keycap | null {
  const row = getDb().prepare("SELECT * FROM keycaps WHERE id = ?").get(id) as unknown as Row | undefined;
  return row ? toKeycap(row) : null;
}

export function insertKeycap(k: Keycap) {
  getDb()
    .prepare(
      `INSERT INTO keycaps (id, name, description, profile, side_color, legend_color, image, original, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .run(k.id, k.name, k.description, k.profile, k.sideColor, k.legendColor, k.image, k.original, k.createdAt);
}
