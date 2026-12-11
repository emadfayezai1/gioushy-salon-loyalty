import {database} from "./db.mjs";

// Referrals: every customer has an invite code. A new customer who signs up
// with that code is linked to the inviter once, and the owner decides what the
// inviter gets (a stamp, points, or one of the program's coupons).

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

function randomCode(length) {
  let out = "";
  for (let i = 0; i < length; i += 1) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

let schemaReady;

export function ensureReferralSchema(env) {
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
  const columns = await db.columns("members");
  for (const [name, ddl] of [
    ["invite_code", "TEXT NOT NULL DEFAULT ''"],
    ["invited_by", "TEXT NOT NULL DEFAULT ''"]
  ]) {
    if (columns.includes(name)) continue;
    await db.exec("ALTER TABLE members ADD COLUMN " + name + " " + ddl).catch(error => {
      if (!/duplicate column/i.test(String(error))) throw error;
    });
  }
  await db.exec("CREATE UNIQUE INDEX IF NOT EXISTS members_invite_code ON members (invite_code) WHERE invite_code<>''").catch(() => {});
}

// The member's code, created the first time it is asked for.
export async function memberInviteCode(env, programId, memberId) {
  await ensureReferralSchema(env);
  const db = database(env);
  const row = await db
    .prepare("SELECT invite_code FROM members WHERE id=? AND program_id=?")
    .bind(memberId, programId)
    .first();
  if (!row) return {error: "missing"};
  if (row.invite_code) return {code: row.invite_code};
  for (let attempt = 0; attempt < 8; attempt += 1) {
    const code = randomCode(6);
    const taken = await db.prepare("SELECT id FROM members WHERE invite_code=?").bind(code).first();
    if (taken) continue;
    await db.prepare("UPDATE members SET invite_code=? WHERE id=? AND program_id=?").bind(code, memberId, programId).run();
    return {code};
  }
  return {error: "details"};
}

export async function findInviter(env, programId, rawCode) {
  await ensureReferralSchema(env);
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return null;
  return await database(env)
    .prepare("SELECT id,name FROM members WHERE invite_code=? AND program_id=?")
    .bind(code, programId)
    .first();
}

// A new customer can be linked once, and never to themselves.
export async function linkReferral(env, programId, newMemberId, inviterId) {
  await ensureReferralSchema(env);
  if (!inviterId || inviterId === newMemberId) return {linked: false};
  const result = await database(env)
    .prepare("UPDATE members SET invited_by=? WHERE id=? AND program_id=? AND (invited_by IS NULL OR invited_by='')")
    .bind(inviterId, newMemberId, programId)
    .run();
  return {linked: !!result.meta?.changes};
}

export async function invitedCount(env, programId, memberId) {
  await ensureReferralSchema(env);
  const row = await database(env)
    .prepare("SELECT COUNT(*) AS total FROM members WHERE program_id=? AND invited_by=?")
    .bind(programId, memberId)
    .first();
  return Number(row?.total) || 0;
}

// Who invited whom, for the customers screen.
export async function referralMap(env, programId) {
  await ensureReferralSchema(env);
  const {results} = await database(env)
    .prepare(
      "SELECT m.id,m.invited_by,(SELECT COUNT(*) FROM members x WHERE x.program_id=m.program_id AND x.invited_by=m.id) AS invited " +
        "FROM members m WHERE m.program_id=?"
    )
    .bind(programId)
    .all();
  const byId = {};
  const inviterIds = new Set();
  for (const row of results || []) {
    byId[row.id] = {invited: Number(row.invited) || 0, invitedBy: row.invited_by || ""};
    if (row.invited_by) inviterIds.add(row.invited_by);
  }
  const nameById = {};
  if (inviterIds.size) {
    const list = [...inviterIds];
    const placeholders = list.map(() => "?").join(",");
    const {results: people} = await database(env)
      .prepare("SELECT id,name FROM members WHERE id IN (" + placeholders + ")")
      .bind(...list)
      .all();
    for (const person of people || []) nameById[person.id] = person.name;
  }
  return {byId, nameById};
}
