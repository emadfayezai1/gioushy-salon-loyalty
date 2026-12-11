import {database} from "./db.mjs";

// Customer tiers: the owner names a few levels and the visit count that reaches
// each one. A customer's tier is the highest level their lifetime visits clear.
// Spend-based tiers are not possible yet: nothing in the app records what a
// customer spends, so a spend threshold would be a number with no source.

const CREATE_TIERS =
  "CREATE TABLE IF NOT EXISTS program_tiers (" +
  [
    "id TEXT PRIMARY KEY",
    "program_id TEXT NOT NULL",
    "name TEXT NOT NULL",
    "threshold INTEGER NOT NULL DEFAULT 0",
    "perk TEXT NOT NULL DEFAULT ''",
    "sort INTEGER NOT NULL DEFAULT 0"
  ].join(", ") +
  ")";

let schemaReady;

export function ensureTierSchema(env) {
  if (!schemaReady) {
    schemaReady = migrate(env).catch(error => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

async function migrate(env) {
  await database(env).exec(CREATE_TIERS);
}

function shape(row) {
  return {
    id: row.id,
    name: row.name,
    threshold: Number(row.threshold) || 0,
    perk: row.perk,
    sort: Number(row.sort) || 0
  };
}

export async function listTiers(env, programId) {
  await ensureTierSchema(env);
  const {results} = await database(env)
    .prepare("SELECT id,name,threshold,perk,sort FROM program_tiers WHERE program_id=? ORDER BY threshold,sort,rowid")
    .bind(programId)
    .all();
  return (results || []).map(shape);
}

export async function saveTier(env, programId, input) {
  await ensureTierSchema(env);
  const name = String(input.name ?? "").trim().slice(0, 40);
  if (!name) return {error: "details"};
  const threshold = Number(input.threshold ?? 0);
  if (!Number.isInteger(threshold) || threshold < 0 || threshold > 10000) return {error: "details"};
  const perk = String(input.perk ?? "").trim().slice(0, 80);
  const sort = Number(input.sort ?? 0);
  const db = database(env);
  const clash = await db
    .prepare("SELECT id FROM program_tiers WHERE program_id=? AND lower(trim(name))=lower(?) AND id<>?")
    .bind(programId, name, String(input.id || "").toUpperCase())
    .first();
  if (clash) return {error: "duplicate"};
  const id = input.id
    ? String(input.id).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
    : "TR" + crypto.randomUUID().replaceAll("-", "").slice(0, 8).toUpperCase();
  const existing = await db
    .prepare("SELECT id FROM program_tiers WHERE id=? AND program_id=?")
    .bind(id, programId)
    .first();
  if (existing) {
    await db
      .prepare("UPDATE program_tiers SET name=?,threshold=?,perk=?,sort=? WHERE id=? AND program_id=?")
      .bind(name, threshold, perk, Number.isInteger(sort) ? sort : 0, id, programId)
      .run();
  } else {
    if (input.id) return {error: "missing"};
    await db
      .prepare("INSERT INTO program_tiers(id,program_id,name,threshold,perk,sort) VALUES(?,?,?,?,?,?)")
      .bind(id, programId, name, threshold, perk, Number.isInteger(sort) ? sort : 0)
      .run();
  }
  return {tier: (await listTiers(env, programId)).find(item => item.id === id)};
}

export async function deleteTier(env, programId, tierId) {
  await ensureTierSchema(env);
  const id = String(tierId || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!id) return {error: "details"};
  const result = await database(env)
    .prepare("DELETE FROM program_tiers WHERE id=? AND program_id=?")
    .bind(id, programId)
    .run();
  return result.meta?.changes ? {deleted: true} : {error: "missing"};
}

// The tier a customer is in, and what the next one costs them.
export function tierFor(tiers, visits) {
  const sorted = [...(tiers || [])].sort((a, b) => a.threshold - b.threshold);
  let current = null;
  for (const tier of sorted) if (visits >= tier.threshold) current = tier;
  const next = sorted.find(tier => tier.threshold > visits) || null;
  return {
    current: current ? {id: current.id, name: current.name, perk: current.perk, threshold: current.threshold} : null,
    next: next ? {id: next.id, name: next.name, perk: next.perk, threshold: next.threshold, remaining: next.threshold - visits} : null,
    visits
  };
}

export async function memberVisits(env, programId, memberId) {
  const row = await database(env)
    .prepare("SELECT COUNT(*) AS total FROM visits WHERE program_id=? AND member=? AND kind='visit'")
    .bind(programId, memberId)
    .first();
  return Number(row?.total) || 0;
}

// Lifetime visits for a list of members, for the customers screen.
export async function visitMap(env, programId) {
  const {results} = await database(env)
    .prepare("SELECT member, COUNT(*) AS total FROM visits WHERE program_id=? AND kind='visit' GROUP BY member")
    .bind(programId)
    .all();
  const map = {};
  for (const row of results || []) map[row.member] = Number(row.total) || 0;
  return map;
}
