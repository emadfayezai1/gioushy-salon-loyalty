import {database} from "./db.mjs";

// Staff rows are scoped to a program. A PIN only ever signs a person into the
// program it was created in, so adding per-business accounts later means adding
// credentials to this same row, not reworking the model.
const CREATE_STAFF =
  "CREATE TABLE IF NOT EXISTS staff (" +
  [
    "id TEXT PRIMARY KEY",
    "program_id TEXT NOT NULL DEFAULT 'gioushy'",
    "name TEXT NOT NULL",
    "pin_hash TEXT NOT NULL",
    "pin_salt TEXT NOT NULL",
    "role TEXT NOT NULL DEFAULT 'staff'",
    "active INTEGER NOT NULL DEFAULT 1",
    "created_at INTEGER NOT NULL DEFAULT 0",
    "last_login_at INTEGER NOT NULL DEFAULT 0"
  ].join(", ") +
  ")";

// One row per credited visit, so the owner can see who was on the desk.
const CREATE_VISITS =
  "CREATE TABLE IF NOT EXISTS visits (" +
  [
    "id TEXT PRIMARY KEY",
    "program_id TEXT NOT NULL DEFAULT 'gioushy'",
    "member TEXT NOT NULL",
    "staff_id TEXT NOT NULL DEFAULT ''",
    "kind TEXT NOT NULL DEFAULT 'visit'",
    "time INTEGER NOT NULL DEFAULT 0"
  ].join(", ") +
  ")";

export const PIN_COOKIE = "salon_pin";

let schemaReady;

export function ensureStaffSchema(env) {
  if (!schemaReady) {
    schemaReady = migrate(env).catch(error => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

async function migrate(env) {
  const db = database(env);
  await db.exec(CREATE_STAFF);
  await db.exec(CREATE_VISITS);
}

const toHex = buffer =>
  [...new Uint8Array(buffer)].map(byte => byte.toString(16).padStart(2, "0")).join("");

async function digest(text) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

function newSalt() {
  return toHex(crypto.getRandomValues(new Uint8Array(8)));
}

export function cleanPin(value) {
  const pin = String(value ?? "").trim();
  return /^\d{4,6}$/.test(pin) ? pin : "";
}

export async function hashPin(pin, salt) {
  return digest(salt + ":" + pin);
}

// The cookie carries the staff id plus a signature keyed by the deployment's
// own STAFF_KEY, so a forged id cannot pass and no session table is needed.
async function token(env, id) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(env.STAFF_KEY || "")),
    {name: "HMAC", hash: "SHA-256"},
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode("staff:" + id));
  return id + "." + toHex(signature).slice(0, 32);
}

const PUBLIC_FIELDS = "id,name,role,active,created_at,last_login_at";

export async function listStaff(env, programId) {
  await ensureStaffSchema(env);
  const {results} = await database(env)
    .prepare("SELECT " + PUBLIC_FIELDS + " FROM staff WHERE program_id=? ORDER BY active DESC,created_at,name")
    .bind(programId)
    .all();
  return results || [];
}

export async function saveStaff(env, programId, input) {
  await ensureStaffSchema(env);
  const name = String(input.name ?? "").trim().slice(0, 40);
  if (!name) return {error: "details"};
  const role = input.role === "owner" ? "owner" : "staff";
  const active = input.active === false || input.active === 0 || input.active === "0" ? 0 : 1;
  const pin = input.pin === undefined || input.pin === "" ? "" : cleanPin(input.pin);
  if (input.pin !== undefined && input.pin !== "" && !pin) return {error: "details"};
  const db = database(env);
  const id = input.id
    ? String(input.id).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)
    : crypto.randomUUID().slice(0, 8).toUpperCase();
  if (!id) return {error: "details"};

  if (input.id) {
    const existing = await db.prepare("SELECT id FROM staff WHERE id=? AND program_id=?").bind(id, programId).first();
    if (!existing) return {error: "missing"};
  }

  // Two people on one desk with the same PIN would make the visit log a guess.
  if (pin) {
    const {results} = await db
      .prepare("SELECT id,pin_hash,pin_salt FROM staff WHERE program_id=? AND active=1")
      .bind(programId)
      .all();
    for (const row of results || []) {
      if (row.id === id) continue;
      if ((await hashPin(pin, row.pin_salt)) === row.pin_hash) return {error: "pinTaken"};
    }
  }

  if (input.id) {
    const sets = ["name=?", "role=?", "active=?"];
    const binds = [name, role, active];
    if (pin) {
      const salt = newSalt();
      sets.push("pin_hash=?", "pin_salt=?");
      binds.push(await hashPin(pin, salt), salt);
    }
    binds.push(id, programId);
    await db.prepare("UPDATE staff SET " + sets.join(",") + " WHERE id=? AND program_id=?").bind(...binds).run();
  } else {
    if (!pin) return {error: "pinRequired"};
    const salt = newSalt();
    await db
      .prepare(
        "INSERT INTO staff(id,program_id,name,pin_hash,pin_salt,role,active,created_at) VALUES(?,?,?,?,?,?,?,?)"
      )
      .bind(id, programId, name, await hashPin(pin, salt), salt, role, active, Date.now())
      .run();
  }
  const row = await db.prepare("SELECT " + PUBLIC_FIELDS + " FROM staff WHERE id=?").bind(id).first();
  return {staff: row};
}

export async function loginPin(env, programId, pinValue) {
  await ensureStaffSchema(env);
  const pin = cleanPin(pinValue);
  if (!pin) return {error: "details"};
  const db = database(env);
  const {results} = await db
    .prepare("SELECT id,name,role,pin_hash,pin_salt FROM staff WHERE program_id=? AND active=1")
    .bind(programId)
    .all();
  for (const row of results || []) {
    if ((await hashPin(pin, row.pin_salt)) !== row.pin_hash) continue;
    await db.prepare("UPDATE staff SET last_login_at=? WHERE id=?").bind(Date.now(), row.id).run();
    return {staff: {id: row.id, name: row.name, role: row.role}, token: await token(env, row.id)};
  }
  return {error: "auth"};
}

export async function staffFromCookie(env, programId, cookieValue) {
  if (!cookieValue || !env.STAFF_KEY) return null;
  const id = String(cookieValue).split(".")[0].toUpperCase();
  if (!id) return null;
  if ((await token(env, id)) !== cookieValue) return null;
  await ensureStaffSchema(env);
  const row = await database(env)
    .prepare("SELECT id,name,role FROM staff WHERE id=? AND program_id=? AND active=1")
    .bind(id, programId)
    .first();
  return row || null;
}

export async function recordVisit(env, programId, memberId, staffId, kind) {
  try {
    await ensureStaffSchema(env);
    await database(env)
      .prepare("INSERT INTO visits(id,program_id,member,staff_id,kind,time) VALUES(?,?,?,?,?,?)")
      .bind(crypto.randomUUID().replaceAll("-", "").slice(0, 20), programId, memberId, staffId || "", kind || "visit", Date.now())
      .run();
  } catch {
    // A visit that was credited must never fail because the log row could not be written.
  }
}

export async function staffStats(env, programId) {
  await ensureStaffSchema(env);
  const {results} = await database(env)
    .prepare(
      "SELECT staff_id,COUNT(*) AS total,MAX(time) AS last FROM visits WHERE program_id=? AND time>? GROUP BY staff_id"
    )
    .bind(programId, Date.now() - 30 * 86400000)
    .all();
  return results || [];
}
