import {database} from "./db.mjs";

// Coupons: an owner publishes an offer, a customer claims it on their card and
// shows the code at the desk. Claims are per member, so the same coupon cannot
// be claimed twice by one customer, and a claim carries its own code and expiry.

const CREATE_COUPONS =
  "CREATE TABLE IF NOT EXISTS coupons (" +
  [
    "id TEXT PRIMARY KEY",
    "program_id TEXT NOT NULL",
    "name TEXT NOT NULL",
    "kind TEXT NOT NULL DEFAULT 'item'",
    "value INTEGER NOT NULL DEFAULT 0",
    "item_text TEXT NOT NULL DEFAULT ''",
    "terms TEXT NOT NULL DEFAULT ''",
    "days INTEGER NOT NULL DEFAULT 0",
    "max_claims INTEGER NOT NULL DEFAULT 0",
    "active INTEGER NOT NULL DEFAULT 1",
    "created INTEGER NOT NULL DEFAULT 0"
  ].join(", ") +
  ")";

const CREATE_CLAIMS =
  "CREATE TABLE IF NOT EXISTS coupon_claims (" +
  [
    "id TEXT PRIMARY KEY",
    "coupon_id TEXT NOT NULL",
    "program_id TEXT NOT NULL",
    "member TEXT NOT NULL",
    "code TEXT NOT NULL",
    "claimed INTEGER NOT NULL DEFAULT 0",
    "expires INTEGER NOT NULL DEFAULT 0",
    "redeemed INTEGER NOT NULL DEFAULT 0",
    "redeemed_at INTEGER NOT NULL DEFAULT 0",
    "redeemed_by TEXT NOT NULL DEFAULT ''"
  ].join(", ") +
  ")";

const KINDS = ["item", "percent", "amount"];
const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

let schemaReady;

export function ensureCouponSchema(env) {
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
  await db.exec(CREATE_COUPONS);
  await db.exec(CREATE_CLAIMS);
  await db.exec("CREATE UNIQUE INDEX IF NOT EXISTS coupon_claims_code ON coupon_claims (code)");
  await db.exec("CREATE UNIQUE INDEX IF NOT EXISTS coupon_claims_once ON coupon_claims (coupon_id, member)");
}

function randomCode(length) {
  let out = "";
  for (let i = 0; i < length; i += 1) out += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  return out;
}

export function cleanCoupon(input) {
  const name = String(input.name ?? "").trim().slice(0, 60);
  if (!name) return {error: "details"};
  const kind = KINDS.includes(input.kind) ? input.kind : "item";
  const raw = Number(input.value ?? 0);
  if (kind !== "item" && (!Number.isInteger(raw) || raw < 1 || raw > 1000)) return {error: "details"};
  const itemText = String(input.itemText ?? input.item_text ?? "").trim().slice(0, 80);
  if (kind === "item" && !itemText) return {error: "details"};
  const days = Number(input.days ?? 0);
  if (!Number.isInteger(days) || days < 0 || days > 365) return {error: "details"};
  const maxClaims = Number(input.maxClaims ?? 0);
  if (!Number.isInteger(maxClaims) || maxClaims < 0 || maxClaims > 10000) return {error: "details"};
  const terms = String(input.terms ?? "").trim().slice(0, 200);
  return {coupon: {name, kind, value: kind === "item" ? 0 : raw, itemText, terms, days, maxClaims}};
}

function shape(row, extra = {}) {
  return {
    id: row.id,
    name: row.name,
    kind: row.kind,
    value: Number(row.value) || 0,
    itemText: row.item_text,
    terms: row.terms,
    days: Number(row.days) || 0,
    maxClaims: Number(row.max_claims) || 0,
    active: !!row.active,
    claimed: Number(row.claimed) || 0,
    redeemed: Number(row.redeemed) || 0,
    ...extra
  };
}

export async function listCoupons(env, programId) {
  await ensureCouponSchema(env);
  const {results} = await database(env)
    .prepare(
      "SELECT c.*, " +
        "(SELECT COUNT(*) FROM coupon_claims k WHERE k.coupon_id=c.id) AS claimed, " +
        "(SELECT COUNT(*) FROM coupon_claims k WHERE k.coupon_id=c.id AND k.redeemed=1) AS redeemed " +
        "FROM coupons c WHERE c.program_id=? ORDER BY c.created DESC, c.id"
    )
    .bind(programId)
    .all();
  return (results || []).map(row => shape(row));
}

export async function saveCoupon(env, programId, input, now = Date.now()) {
  await ensureCouponSchema(env);
  const {coupon, error} = cleanCoupon(input);
  if (error) return {error};
  const db = database(env);
  const id = input.id
    ? String(input.id).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12)
    : "CP" + randomCode(8);
  const existing = await db
    .prepare("SELECT id FROM coupons WHERE id=? AND program_id=?")
    .bind(id, programId)
    .first();
  if (existing) {
    await db
      .prepare(
        "UPDATE coupons SET name=?,kind=?,value=?,item_text=?,terms=?,days=?,max_claims=?,active=? WHERE id=? AND program_id=?"
      )
      .bind(coupon.name, coupon.kind, coupon.value, coupon.itemText, coupon.terms, coupon.days, coupon.maxClaims, input.active === false ? 0 : 1, id, programId)
      .run();
  } else {
    if (input.id) return {error: "missing"};
    await db
      .prepare(
        "INSERT INTO coupons(id,program_id,name,kind,value,item_text,terms,days,max_claims,active,created) VALUES(?,?,?,?,?,?,?,?,?,?,?)"
      )
      .bind(id, programId, coupon.name, coupon.kind, coupon.value, coupon.itemText, coupon.terms, coupon.days, coupon.maxClaims, 1, now)
      .run();
  }
  return {coupon: (await listCoupons(env, programId)).find(item => item.id === id)};
}

// A coupon that has already been claimed cannot be deleted, only switched off:
// deleting it would erase a customer's coupon from their card.
export async function deleteCoupon(env, programId, couponId) {
  await ensureCouponSchema(env);
  const db = database(env);
  const id = String(couponId || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12);
  if (!id) return {error: "details"};
  const existing = await db.prepare("SELECT id FROM coupons WHERE id=? AND program_id=?").bind(id, programId).first();
  if (!existing) return {error: "missing"};
  const used = await db.prepare("SELECT COUNT(*) AS total FROM coupon_claims WHERE coupon_id=?").bind(id).first();
  if (Number(used?.total) > 0) return {error: "hasClaims", count: Number(used.total)};
  await db.prepare("DELETE FROM coupons WHERE id=? AND program_id=?").bind(id, programId).run();
  return {deleted: true};
}

// What the customer's card shows: every active coupon, with this member's claim
// if they have one.
export async function memberCoupons(env, programId, memberId) {
  await ensureCouponSchema(env);
  const {results} = await database(env)
    .prepare(
      "SELECT c.*, " +
        "(SELECT COUNT(*) FROM coupon_claims k WHERE k.coupon_id=c.id) AS claimed, " +
        "(SELECT COUNT(*) FROM coupon_claims k WHERE k.coupon_id=c.id AND k.redeemed=1) AS redeemed, " +
        "k.code AS my_code, k.expires AS my_expires, k.redeemed AS my_redeemed, k.redeemed_at AS my_redeemed_at " +
        "FROM coupons c LEFT JOIN coupon_claims k ON k.coupon_id=c.id AND k.member=? " +
        "WHERE c.program_id=? AND c.active=1 ORDER BY c.created DESC, c.id"
    )
    .bind(memberId, programId)
    .all();
  const now = Date.now();
  return (results || []).map(row => {
    const mine = row.my_code
      ? {
          code: row.my_code,
          expires: Number(row.my_expires) || 0,
          redeemed: !!row.my_redeemed,
          redeemedAt: Number(row.my_redeemed_at) || 0,
          expired: Number(row.my_expires) > 0 && Number(row.my_expires) < now
        }
      : null;
    return shape(row, {mine, full: Number(row.max_claims) > 0 && Number(row.claimed) >= Number(row.max_claims)});
  });
}

export async function claimCoupon(env, programId, memberId, couponId, now = Date.now()) {
  await ensureCouponSchema(env);
  const db = database(env);
  const coupon = await db
    .prepare("SELECT * FROM coupons WHERE id=? AND program_id=? AND active=1")
    .bind(couponId, programId)
    .first();
  if (!coupon) return {error: "missing"};
  const existing = await db
    .prepare("SELECT code FROM coupon_claims WHERE coupon_id=? AND member=?")
    .bind(couponId, memberId)
    .first();
  if (existing) return {error: "already", code: existing.code};
  const max = Number(coupon.max_claims) || 0;
  if (max > 0) {
    const used = await db.prepare("SELECT COUNT(*) AS total FROM coupon_claims WHERE coupon_id=?").bind(couponId).first();
    if (Number(used?.total) >= max) return {error: "full"};
  }
  const days = Number(coupon.days) || 0;
  const code = randomCode(4) + "-" + randomCode(4);
  const claimId = "CL" + randomCode(10);
  await db
    .prepare("INSERT INTO coupon_claims(id,coupon_id,program_id,member,code,claimed,expires) VALUES(?,?,?,?,?,?,?)")
    .bind(claimId, couponId, programId, memberId, code, now, days ? now + days * 86400000 : 0)
    .run();
  return {code, expires: days ? now + days * 86400000 : 0};
}

export async function lookupClaim(env, programId, rawCode) {
  await ensureCouponSchema(env);
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return {error: "details"};
  const row = await database(env)
    .prepare(
      "SELECT k.code,k.claimed,k.expires,k.redeemed,k.redeemed_at,c.name,c.kind,c.value,c.item_text,c.terms,m.id AS member_id,m.name AS member_name " +
        "FROM coupon_claims k JOIN coupons c ON c.id=k.coupon_id JOIN members m ON m.id=k.member " +
        "WHERE k.code=? AND k.program_id=?"
    )
    .bind(code, programId)
    .first();
  if (!row) return {error: "missing"};
  return {
    claim: {
      code: row.code,
      coupon: row.name,
      kind: row.kind,
      value: Number(row.value) || 0,
      itemText: row.item_text,
      terms: row.terms,
      memberId: row.member_id,
      memberName: row.member_name,
      claimed: Number(row.claimed) || 0,
      expires: Number(row.expires) || 0,
      expired: Number(row.expires) > 0 && Number(row.expires) < Date.now(),
      redeemed: !!row.redeemed,
      redeemedAt: Number(row.redeemed_at) || 0
    }
  };
}

export async function redeemClaim(env, programId, rawCode, byStaff, now = Date.now()) {
  await ensureCouponSchema(env);
  const code = String(rawCode || "").trim().toUpperCase();
  if (!code) return {error: "details"};
  const db = database(env);
  const row = await db
    .prepare("SELECT expires,redeemed FROM coupon_claims WHERE code=? AND program_id=?")
    .bind(code, programId)
    .first();
  if (!row) return {error: "missing"};
  if (Number(row.redeemed)) return {error: "redeemed"};
  if (Number(row.expires) > 0 && Number(row.expires) < now) return {error: "expired"};
  const result = await db
    .prepare("UPDATE coupon_claims SET redeemed=1,redeemed_at=?,redeemed_by=? WHERE code=? AND program_id=? AND redeemed=0")
    .bind(now, String(byStaff || ""), code, programId)
    .run();
  if (!result.meta?.changes) return {error: "redeemed"};
  return {redeemed: true, at: now};
}
