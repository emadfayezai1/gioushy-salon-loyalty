// Business logos, kept in the same database as everything else.
//
// There is no object store on this account, so a logo is a row: the mime type
// and the base64 bytes. Reads are public because Google and Apple fetch the
// logo for the pass; writes go through the owner-only upload action.
import {database} from "./db.mjs";

const TABLE = `CREATE TABLE IF NOT EXISTS program_images (
  program_id TEXT PRIMARY KEY,
  mime TEXT NOT NULL,
  data TEXT NOT NULL,
  updated INTEGER NOT NULL
)`;

let ready = false;
async function ensure(env) {
  if (ready) return;
  await database(env).exec(TABLE);
  ready = true;
}

export const MAX_IMAGE_BYTES = 300 * 1024;
export const IMAGE_TYPES = ["image/png", "image/jpeg", "image/webp"];

// A data URL from the browser: data:image/png;base64,AAAA...
export function parseImage(dataUrl) {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=\s]+)$/.exec(String(dataUrl || "").trim());
  if (!match) return {error: "details"};
  const base64 = match[2].replace(/\s+/g, "");
  const bytes = Math.floor((base64.length * 3) / 4);
  if (bytes > MAX_IMAGE_BYTES) return {error: "tooLarge"};
  return {mime: match[1], data: base64};
}

export async function saveImage(env, programId, mime, data) {
  await ensure(env);
  await database(env)
    .prepare("INSERT INTO program_images(program_id,mime,data,updated) VALUES(?,?,?,?) ON CONFLICT(program_id) DO UPDATE SET mime=excluded.mime,data=excluded.data,updated=excluded.updated")
    .bind(programId, mime, data, Date.now())
    .run();
  return "/api/loyalty?logo=" + encodeURIComponent(programId) + "&v=" + Date.now();
}

export async function readImage(env, programId) {
  await ensure(env);
  const row = await database(env)
    .prepare("SELECT mime,data FROM program_images WHERE program_id=?")
    .bind(programId)
    .first();
  return row || null;
}

export function imageResponse(row) {
  if (!row) return new Response(null, {status: 404});
  const binary = atob(row.data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Response(bytes, {
    headers: {
      "Content-Type": row.mime,
      "Cache-Control": "public, max-age=86400",
      "Content-Length": String(bytes.length),
    },
  });
}
