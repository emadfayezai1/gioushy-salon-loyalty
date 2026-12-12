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
    "last_login_at INTEGER NOT NULL DEFAULT 0",
    "email TEXT NOT NULL DEFAULT ''",
    "password_hash TEXT NOT NULL DEFAULT ''",
    "password_salt TEXT NOT NULL DEFAULT ''"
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

const LATER_COLUMNS = [
  ["email", "TEXT NOT NULL DEFAULT ''"],
  ["password_hash", "TEXT NOT NULL DEFAULT ''"],
  ["password_salt", "TEXT NOT NULL DEFAULT ''"]
];

async function migrate(env) {
  const db = database(env);
  await db.exec(CREATE_STAFF);
  await db.exec(CREATE_VISITS);
  const existing = await db.columns("staff");
  for (const [name, type] of LATER_COLUMNS) {
    if (existing.includes(name)) continue;
    await db.exec("ALTER TABLE staff ADD COLUMN " + name + " " + type).catch(error => {
      if (!/duplicate column/i.test(String(error))) throw error;
    });
  }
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
async function token(env, id, role) {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(String(env.STAFF_KEY || "")),
    {name: "HMAC", hash: "SHA-256"},
    false,
    ["sign"]
  );
  const signature = await crypto.subtle.sign("HMAC", key, new TextEncoder().encode((role || "staff") + ":" + id));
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
    return {staff: {id: row.id, name: row.name, role: row.role}, token: await token(env, row.id, row.role)};
  }
  return {error: "auth"};
}

// Which business a session cookie belongs to, ignoring the program in the
// address. A signed-in person must never be shown a second sign-in card just
// because the page they landed on named a different business.
export async function staffSessionProgram(env, cookieValue) {
  if (!cookieValue || !env.STAFF_KEY) return "";
  const raw = String(cookieValue).split(".")[0];
  if (!raw) return "";
  await ensureStaffSchema(env);
  const row = await database(env)
    .prepare("SELECT id,role,program_id,active FROM staff WHERE id=? COLLATE NOCASE")
    .bind(raw)
    .first();
  if (!row || !row.active) return "";
  if ((await token(env, row.id, row.role)) !== cookieValue) return "";
  return String(row.program_id || "");
}

export async function staffFromCookie(env, programId, cookieValue) {
  if (!cookieValue || !env.STAFF_KEY) return null;
  // Ids are stored exactly as issued: the desk cashier's id is lowercase, an
  // owner's may be uppercase, so the lookup must not reshape the id.
  const raw = String(cookieValue).split(".")[0];
  if (!raw) return null;
  await ensureStaffSchema(env);
  // The row is read first so the signature is checked against the role the
  // person actually holds: a staff token can never pass as an owner token.
  const row = await database(env)
    .prepare("SELECT id,name,role,program_id,active FROM staff WHERE id=? COLLATE NOCASE")
    .bind(raw)
    .first();
  if (!row || !row.active) return null;
  if (row.program_id !== programId) return null;
  if ((await token(env, row.id, row.role)) !== cookieValue) return null;
  return {id: row.id, name: row.name, role: row.role};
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


// ---------- owner accounts ----------
// An owner is a staff row with role "owner" plus an email and a password, so
// the account model is one table and every query already carries program_id.

export async function passwordHash(password, salt) {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    {name: "PBKDF2", salt: new TextEncoder().encode(salt), iterations: 100000, hash: "SHA-256"},
    key,
    256
  );
  return toHex(bits);
}

export function cleanEmail(value) {
  const email = String(value ?? "").trim().toLowerCase();
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 120 ? email : "";
}

export function cleanPassword(value) {
  const password = String(value ?? "");
  return password.length >= 8 && password.length <= 120 ? password : "";
}

export async function ownerAccount(env, programId) {
  await ensureStaffSchema(env);
  const row = await database(env)
    .prepare("SELECT id,name,email,password_hash,last_login_at FROM staff WHERE program_id=? AND role='owner' ORDER BY created_at LIMIT 1")
    .bind(programId)
    .first();
  return row ? {id: row.id, name: row.name, email: row.email, hasPassword: !!row.password_hash, lastLogin: row.last_login_at} : null;
}

export async function saveOwnerAccount(env, programId, input) {
  await ensureStaffSchema(env);
  const name = String(input.name ?? "").trim().slice(0, 40) || "المالك";
  const email = cleanEmail(input.email);
  if (!email) return {error: "details"};
  const password = input.password === undefined || input.password === "" ? "" : cleanPassword(input.password);
  if (input.password !== undefined && input.password !== "" && !password) return {error: "weakPassword"};
  const db = database(env);
  const taken = await db.prepare("SELECT id FROM staff WHERE email=? AND NOT (program_id=? AND role='owner')").bind(email, programId).first();
  if (taken) return {error: "emailTaken"};
  const existing = await db
    .prepare("SELECT id FROM staff WHERE program_id=? AND role='owner' ORDER BY created_at LIMIT 1")
    .bind(programId)
    .first();
  if (existing) {
    const sets = ["name=?", "email=?", "active=1"];
    const binds = [name, email];
    if (password) {
      const salt = newSalt();
      sets.push("password_hash=?", "password_salt=?");
      binds.push(await passwordHash(password, salt), salt);
    }
    binds.push(existing.id);
    await db.prepare("UPDATE staff SET " + sets.join(",") + " WHERE id=?").bind(...binds).run();
  } else {
    if (!password) return {error: "passwordRequired"};
    const salt = newSalt();
    await db
      .prepare("INSERT INTO staff(id,program_id,name,pin_hash,pin_salt,role,active,created_at,email,password_hash,password_salt) VALUES(?,?,?,'','','owner',1,?,?,?,?)")
      .bind(crypto.randomUUID().slice(0, 8).toUpperCase(), programId, name, Date.now(), email, await passwordHash(password, salt), salt)
      .run();
  }
  return {owner: await ownerAccount(env, programId)};
}

export async function loginOwner(env, emailValue, passwordValue) {
  await ensureStaffSchema(env);
  const email = cleanEmail(emailValue);
  const password = String(passwordValue ?? "");
  if (!email || !password) return {error: "details"};
  const row = await database(env)
    .prepare("SELECT id,name,role,program_id,password_hash,password_salt FROM staff WHERE email=? AND role='owner' AND active=1")
    .bind(email)
    .first();
  if (!row || !row.password_hash) return {error: "auth"};
  if ((await passwordHash(password, row.password_salt)) !== row.password_hash) return {error: "auth"};
  await database(env).prepare("UPDATE staff SET last_login_at=? WHERE id=?").bind(Date.now(), row.id).run();
  return {
    staff: {id: row.id, name: row.name, role: "owner", programId: row.program_id},
    token: await token(env, row.id, "owner")
  };
}

// One desk PIN per business, the way the reference does it: the owner sets it
// once, the cashier types it to open the scanner. It lives on a single cashier
// identity so every stamp still carries who was on the desk.
export const DESK_NAME = "الكاشير";

export async function deskCashier(env, programId) {
  await ensureStaffSchema(env);
  const db = database(env);
  const row = await db
    .prepare("SELECT id FROM staff WHERE program_id=? AND name=? ORDER BY created_at LIMIT 1")
    .bind(programId, DESK_NAME)
    .first();
  if (row) return row.id;
  const id = crypto.randomUUID().replaceAll("-", "").slice(0, 20);
  await db
    .prepare("INSERT INTO staff(id,program_id,name,role,pin_hash,pin_salt,active,created_at) VALUES(?,?,?,?,?,?,?,?)")
    .bind(id, programId, DESK_NAME, "staff", "", "", 1, Date.now())
    .run()
    .catch(() => {});
  return id;
}

export async function deskPinState(env, programId) {
  await ensureStaffSchema(env);
  const row = await database(env)
    .prepare("SELECT pin_hash FROM staff WHERE program_id=? AND name=? ORDER BY created_at LIMIT 1")
    .bind(programId, DESK_NAME)
    .first();
  return { set: Boolean(row && row.pin_hash) };
}

export async function saveDeskPin(env, programId, pinValue) {
  const pin = cleanPin(pinValue);
  if (!pin) return { error: "details" };
  const id = await deskCashier(env, programId);
  const salt = crypto.randomUUID().replaceAll("-", "").slice(0, 16);
  const hash = await hashPin(pin, salt);
  await database(env)
    .prepare("UPDATE staff SET pin_hash=?,pin_salt=?,active=1 WHERE id=?")
    .bind(hash, salt, id)
    .run();
  return { ok: true };
}
