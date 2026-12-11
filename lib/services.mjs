import {database} from "./db.mjs";

// Multi-service cards: one counter per service per customer. A service belongs
// to a program, and a customer's counter is keyed by both, so a business only
// ever sees its own services and its own customers' counters.
const CREATE_SERVICES =
  "CREATE TABLE IF NOT EXISTS program_services (" +
  [
    "id TEXT PRIMARY KEY",
    "program_id TEXT NOT NULL",
    "name TEXT NOT NULL",
    "emoji TEXT NOT NULL DEFAULT ''",
    "image_url TEXT NOT NULL DEFAULT ''",
    "goal INTEGER NOT NULL DEFAULT 0",
    "reward_text TEXT NOT NULL DEFAULT ''",
    "sort INTEGER NOT NULL DEFAULT 0",
    "active INTEGER NOT NULL DEFAULT 1"
  ].join(", ") +
  ")";

const CREATE_COUNTERS =
  "CREATE TABLE IF NOT EXISTS member_services (" +
  [
    "member TEXT NOT NULL",
    "service_id TEXT NOT NULL",
    "program_id TEXT NOT NULL",
    "stamps INTEGER NOT NULL DEFAULT 0",
    "last INTEGER NOT NULL DEFAULT 0",
    "PRIMARY KEY (member, service_id)"
  ].join(", ") +
  ")";

let schemaReady;

export function ensureServiceSchema(env) {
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
  await db.exec(CREATE_SERVICES);
  await db.exec(CREATE_COUNTERS);
}

export function cleanService(input, programGoal) {
  const name = String(input.name ?? "").trim().slice(0, 40);
  if (!name) return {error: "details"};
  const emoji = String(input.emoji ?? "").trim().slice(0, 8);
  const imageUrl = String(input.image_url ?? input.imageUrl ?? "").trim();
  if (imageUrl && (imageUrl.length > 400 || !/^https:\/\/[^\s]+$/i.test(imageUrl))) return {error: "details"};
  const goal = Number(input.goal ?? 0);
  if (!Number.isInteger(goal) || goal < 0 || goal > 20) return {error: "details"};
  const sort = Number(input.sort ?? 0);
  const active = input.active === false || input.active === 0 || input.active === "0" ? 0 : 1;
  return {
    service: {
      name,
      emoji,
      imageUrl,
      // 0 means "use the program's goal", so a service never silently invents one.
      goal: goal || (Number(programGoal) || 0),
      rewardText: String(input.reward_text ?? input.rewardText ?? "").trim().slice(0, 80),
      sort: Number.isInteger(sort) ? Math.max(0, Math.min(99, sort)) : 0,
      active
    }
  };
}

export async function listServices(env, programId, options = {}) {
  await ensureServiceSchema(env);
  const sql =
    "SELECT id,name,emoji,image_url,goal,reward_text,sort,active FROM program_services WHERE program_id=?" +
    (options.activeOnly ? " AND active=1" : "") +
    " ORDER BY sort,rowid";
  const {results} = await database(env).prepare(sql).bind(programId).all();
  return (results || []).map(row => ({
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    imageUrl: row.image_url,
    goal: Number(row.goal) || 0,
    rewardText: row.reward_text,
    sort: Number(row.sort) || 0,
    active: !!row.active
  }));
}

export async function saveService(env, programId, input, programGoal) {
  await ensureServiceSchema(env);
  const {service, error} = cleanService(input, programGoal);
  if (error) return {error};
  const db = database(env);
  const id = input.id
    ? String(input.id).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
    : crypto.randomUUID().replaceAll("-", "").slice(0, 10).toUpperCase();
  if (!id) return {error: "details"};
  const existing = await db
    .prepare("SELECT id FROM program_services WHERE id=? AND program_id=?")
    .bind(id, programId)
    .first();
  if (existing) {
    await db
      .prepare(
        "UPDATE program_services SET name=?,emoji=?,image_url=?,goal=?,reward_text=?,sort=?,active=? WHERE id=? AND program_id=?"
      )
      .bind(service.name, service.emoji, service.imageUrl, service.goal, service.rewardText, service.sort, service.active, id, programId)
      .run();
  } else {
    if (input.id) return {error: "missing"};
    await db
      .prepare(
        "INSERT INTO program_services(id,program_id,name,emoji,image_url,goal,reward_text,sort,active) VALUES(?,?,?,?,?,?,?,?,?)"
      )
      .bind(id, programId, service.name, service.emoji, service.imageUrl, service.goal, service.rewardText, service.sort, service.active)
      .run();
  }
  return {service: (await listServices(env, programId)).find(item => item.id === id)};
}

// The card's per-service counters for one customer, joined to the service so the
// card, the desk and the wallet all read the same numbers.
export async function memberServiceState(env, programId, memberId) {
  await ensureServiceSchema(env);
  const {results} = await database(env)
    .prepare(
      "SELECT s.id,s.name,s.emoji,s.image_url,s.goal,s.reward_text,s.sort,COALESCE(c.stamps,0) AS stamps,COALESCE(c.last,0) AS last " +
        "FROM program_services s LEFT JOIN member_services c ON c.service_id=s.id AND c.member=? " +
        "WHERE s.program_id=? AND s.active=1 ORDER BY s.sort,s.rowid"
    )
    .bind(memberId, programId)
    .all();
  return (results || []).map(row => ({
    id: row.id,
    name: row.name,
    emoji: row.emoji,
    imageUrl: row.image_url,
    goal: Number(row.goal) || 0,
    rewardText: row.reward_text,
    stamps: Number(row.stamps) || 0,
    last: Number(row.last) || 0
  }));
}

// One stamp on one service, honouring that service's cooldown and goal.
export async function addServiceStamp(env, programId, memberId, serviceId, cooldownMs = 0, now = Date.now(), step = 1) {
  await ensureServiceSchema(env);
  const db = database(env);
  const service = await db
    .prepare("SELECT id,name,goal FROM program_services WHERE id=? AND program_id=? AND active=1")
    .bind(serviceId, programId)
    .first();
  if (!service) return {error: "missing"};
  const goal = Number(service.goal) || 0;
  const current = await db
    .prepare("SELECT stamps,last FROM member_services WHERE member=? AND service_id=? AND program_id=?")
    .bind(memberId, serviceId, programId)
    .first();
  const stamps = Number(current?.stamps) || 0;
  const last = Number(current?.last) || 0;
  if (goal && stamps >= goal) return {error: "reward", stamps, last};
  if (last && Number(cooldownMs) > 0 && now - last < Number(cooldownMs)) return {error: "cooldown", stamps, last};
  const credited = Math.min(goal || stamps + step, stamps + Math.max(1, Number(step) || 1));
  if (current) {
    await db
      .prepare("UPDATE member_services SET stamps=?,last=? WHERE member=? AND service_id=? AND program_id=?")
      .bind(credited, now, memberId, serviceId, programId)
      .run();
  } else {
    await db
      .prepare("INSERT INTO member_services(member,service_id,program_id,stamps,last) VALUES(?,?,?,?,?)")
      .bind(memberId, serviceId, programId, credited, now)
      .run();
  }
  return {service: service.name, stamps: credited, goal, last: now, unlocked: !!goal && credited >= goal};
}

// The card's overall balance is the sum of its service counters, so the old
// single-counter screens and exports keep showing one honest number.
export function serviceTotal(services) {
  return (services || []).reduce((sum, item) => sum + (Number(item.stamps) || 0), 0);
}

// Deleting a service that already has stamps would throw away customers'
// progress, so it is refused. The caller offers hiding it instead.
export async function deleteService(env, programId, serviceId) {
  await ensureServiceSchema(env);
  const db = database(env);
  const id = String(serviceId || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!id) return {error: "details"};
  const existing = await db
    .prepare("SELECT id FROM program_services WHERE id=? AND program_id=?")
    .bind(id, programId)
    .first();
  if (!existing) return {error: "missing"};
  const used = await db
    .prepare("SELECT COUNT(*) AS total FROM member_services WHERE service_id=? AND program_id=? AND stamps>0")
    .bind(id, programId)
    .first();
  if (Number(used?.total) > 0) return {error: "hasStamps", count: Number(used.total)};
  await db.batch([
    db.prepare("DELETE FROM member_services WHERE service_id=? AND program_id=?").bind(id, programId),
    db.prepare("DELETE FROM program_services WHERE id=? AND program_id=?").bind(id, programId)
  ]);
  return {deleted: true};
}

// Resetting one service's counter when its reward is handed over. The other
// services are untouched, which is the whole point of the multi-service card.
export async function resetService(env, programId, memberId, serviceId, now = Date.now()) {
  await ensureServiceSchema(env);
  const result = await database(env)
    .prepare("UPDATE member_services SET stamps=0,last=? WHERE member=? AND service_id=? AND program_id=?")
    .bind(now, memberId, serviceId, programId)
    .run();
  return {reset: !!result.meta?.changes};
}
