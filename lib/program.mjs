// Multi-program foundation.
//
// Before this file every loyalty program lived in the environment: one
// GOOGLE_WALLET_CLASS_ID, one TABLE_KEY, one settings row (id=1) and object ids
// built as issuerId + ".gioushy_" + member.id. Now each shop is a row in
// `programs` and the environment only supplies secrets.
//
// Compatibility rule: the gioushy program keeps class_suffix "gioushy", so its
// object ids stay byte-identical to the ones already in customers' phones.

import { database } from "./db.mjs";

export const DEFAULT_PROGRAM_ID = "default";

// What a stamp means. "stamps" is the classic card; "points" collects a number
// per visit; "discount" is a flat member discount with nothing to collect.
export const MODES = ["stamps", "points", "discount"];

// What the inviter gets when a friend joins with their code.
export const REFERRAL_REWARDS = ["none", "stamp", "points", "coupon"];

export const BRAND_LOGO_SQUARE =
  "https://raw.githubusercontent.com/emadfayezai1/gioushy-brand/main/2-logo-square.png";
export const BRAND_LOGO_WIDE =
  "https://raw.githubusercontent.com/emadfayezai1/gioushy-brand/main/1-logo-wide.png";

const DEFAULTS = {
  id: DEFAULT_PROGRAM_ID,
  name: "",
  active: 1,
  shopName: "",
  whatsapp: "",
  color: "#2A2823",
  textColor: "#FFF5E2",
  logoUrl: "",
  wideLogoUrl: "",
  goal: 5,
  discount: 100,
  rewardText: "خدمة مجانية",
  offerText: "",
  cooldownHours: 24,
  validityDays: 0,
  stampFilled: "●",
  stampEmpty: "○",
  stampsLabel: "الأختام",
  pointsLabel: "Visits · الزيارات",
  rewardLabel: "المكافأة",
  offerLabel: "Current offer · العرض الحالي",
  scanCaption: "امسح للختم",
  cardLayout: "row",
  stampsPerRow: 0,
  mode: "stamps",
  pointsPerVisit: 1,
  referralReward: "none",
  referralValue: 1,
  referralCoupon: "",
  classSuffix: DEFAULT_PROGRAM_ID,
};

// Column order matters: the seed INSERT below lists every column explicitly.
const PROGRAM_COLUMNS = [
  ["id", "TEXT PRIMARY KEY NOT NULL"],
  ["name", "TEXT NOT NULL DEFAULT ''"],
  ["active", "INTEGER NOT NULL DEFAULT 1"],
  ["created", "INTEGER NOT NULL DEFAULT 0"],
  ["shop_name", "TEXT NOT NULL DEFAULT ''"],
  ["color", "TEXT NOT NULL DEFAULT ''"],
  ["text_color", "TEXT NOT NULL DEFAULT ''"],
  ["logo_url", "TEXT NOT NULL DEFAULT ''"],
  ["wide_logo_url", "TEXT NOT NULL DEFAULT ''"],
  ["goal", "INTEGER NOT NULL DEFAULT 5"],
  ["discount", "INTEGER NOT NULL DEFAULT 100"],
  ["reward_text", "TEXT NOT NULL DEFAULT ''"],
  ["offer_text", "TEXT NOT NULL DEFAULT ''"],
  ["cooldown_hours", "INTEGER NOT NULL DEFAULT 24"],
  ["validity_days", "INTEGER NOT NULL DEFAULT 0"],
  ["stamp_filled", "TEXT NOT NULL DEFAULT '●'"],
  ["stamp_empty", "TEXT NOT NULL DEFAULT '○'"],
  ["stamps_label", "TEXT NOT NULL DEFAULT 'الأختام'"],
  ["points_label", "TEXT NOT NULL DEFAULT 'Visits · الزيارات'"],
  ["reward_label", "TEXT NOT NULL DEFAULT 'المكافأة'"],
  ["offer_label", "TEXT NOT NULL DEFAULT 'Current offer · العرض الحالي'"],
  ["scan_caption", "TEXT NOT NULL DEFAULT 'امسح للختم'"],
  ["card_layout", "TEXT NOT NULL DEFAULT 'row'"],
  ["stamps_per_row", "INTEGER NOT NULL DEFAULT 0"],
  ["mode", "TEXT NOT NULL DEFAULT 'stamps'"],
  ["points_per_visit", "INTEGER NOT NULL DEFAULT 1"],
  ["referral_reward", "TEXT NOT NULL DEFAULT 'none'"],
  ["referral_value", "INTEGER NOT NULL DEFAULT 1"],
  ["referral_coupon", "TEXT NOT NULL DEFAULT ''"],
  ["google_class_id", "TEXT NOT NULL DEFAULT ''"],
  ["class_suffix", "TEXT NOT NULL DEFAULT 'gioushy'"],
  ["table_key", "TEXT NOT NULL DEFAULT ''"],
  ["slug", "TEXT NOT NULL DEFAULT ''"],
  ["plan", "TEXT NOT NULL DEFAULT 'solo'"],
  ["trial_ends", "INTEGER NOT NULL DEFAULT 0"],
  ["subscription_state", "TEXT NOT NULL DEFAULT 'trial'"],
  ["subscription_until", "INTEGER NOT NULL DEFAULT 0"],
  ["industry", "TEXT NOT NULL DEFAULT ''"],
  ["whatsapp", "TEXT NOT NULL DEFAULT ''"],
  ["place_label", "TEXT NOT NULL DEFAULT ''"],
  ["place_lat", "REAL NOT NULL DEFAULT 0"],
  ["place_lng", "REAL NOT NULL DEFAULT 0"],
  ["place_message", "TEXT NOT NULL DEFAULT ''"],
];

const CREATE_PROGRAMS =
  "CREATE TABLE IF NOT EXISTS programs (" +
  PROGRAM_COLUMNS.map(([name, type]) => name + " " + type).join(", ") +
  ")";

const COLUMN_BY_FIELD = {
  shopName: "shop_name",
  color: "color",
  textColor: "text_color",
  logoUrl: "logo_url",
  wideLogoUrl: "wide_logo_url",
  goal: "goal",
  discount: "discount",
  rewardText: "reward_text",
  whatsapp: "whatsapp",
  offerText: "offer_text",
  cooldownHours: "cooldown_hours",
  validityDays: "validity_days",
  stampFilled: "stamp_filled",
  stampEmpty: "stamp_empty",
  stampsLabel: "stamps_label",
  pointsLabel: "points_label",
  rewardLabel: "reward_label",
  offerLabel: "offer_label",
  scanCaption: "scan_caption",
  cardLayout: "card_layout",
  stampsPerRow: "stamps_per_row",
  mode: "mode",
  pointsPerVisit: "points_per_visit",
  referralReward: "referral_reward",
  referralValue: "referral_value",
  referralCoupon: "referral_coupon",
  name: "name",
  active: "active",
  slug: "slug",
  industry: "industry",
  placeLabel: "place_label",
  placeLat: "place_lat",
  placeLng: "place_lng",
  placeMessage: "place_message",
};

// One migration per isolate: D1 has no migration runner at runtime, and the
// owner-only `migrate` action calls the same code so a deploy never depends on
// a human remembering to run it.
let schemaReady;

export function ensureProgramSchema(env) {
  if (!schemaReady) {
    schemaReady = migrate(env).catch(error => {
      schemaReady = undefined;
      throw error;
    });
  }
  return schemaReady;
}

async function tableColumns(db, table) {
  return db.columns(table);
}

async function migrate(env) {
  const db = database(env);
  const existing = await tableColumns(db, "programs");
  if (!existing.length) {
    await db.exec(CREATE_PROGRAMS);
  } else {
    for (const [name, type] of PROGRAM_COLUMNS) {
      if (existing.includes(name)) continue;
      await db
        .exec("ALTER TABLE programs ADD COLUMN " + name + " " + type)
        .catch(error => {
          if (!/duplicate column/i.test(String(error))) throw error;
        });
    }
  }
  const memberColumns = await tableColumns(db, "members");
  if (memberColumns.length && !memberColumns.includes("program_id")) {
    await db
      .exec(
        "ALTER TABLE members ADD COLUMN program_id TEXT NOT NULL DEFAULT '" +
          DEFAULT_PROGRAM_ID +
          "'"
      )
      .catch(error => {
        if (!/duplicate column/i.test(String(error))) throw error;
      });
  }
  // Members carry a real registration date so the dashboard can count new
  // customers honestly. Rows that predate the column are backfilled from their
  // first recorded visit, and failing that from their last stamp, so no row is
  // left at zero.
  if (memberColumns.length && !memberColumns.includes("created_at")) {
    await db
      .exec("ALTER TABLE members ADD COLUMN created_at INTEGER NOT NULL DEFAULT 0")
      .catch(error => {
        if (!/duplicate column/i.test(String(error))) throw error;
      });
    let backfilled = false;
    try {
      await db.exec(
        "UPDATE members SET created_at=COALESCE((SELECT MIN(v.time) FROM visits v WHERE v.member=members.id AND v.time>0), last, 0) WHERE created_at=0"
      );
      backfilled = true;
    } catch (error) {
      backfilled = false;
    }
    if (!backfilled) {
      await db.exec("UPDATE members SET created_at=last WHERE created_at=0").catch(() => {});
    }
  }
  // The first program was seeded with an English placeholder reward, which is
  // what customers then saw on the card. Arabic is the interface language, so
  // the untouched placeholder becomes the Arabic default. Anything the owner
  // actually wrote is left alone.
  await db
    .exec("UPDATE programs SET reward_text='خدمة مجانية' WHERE reward_text='Free pedicure or brushing'")
    .catch(() => {});
  // Every business needs its own public address. Existing rows are backfilled
  // from their id, so gioushy keeps /c/gioushy without anyone editing anything.
  await db
    .exec("UPDATE programs SET slug=lower(id) WHERE slug IS NULL OR slug=''")
    .catch(() => {});
  await db
    .exec("CREATE UNIQUE INDEX IF NOT EXISTS programs_slug_unique ON programs(slug) WHERE slug<>''")
    .catch(() => {});
  await ensureAccountsTable(db);
  await ensurePlatformTable(db);
  await scopeMembersPhone(db);
  // Every business that predates subscriptions keeps working: gioushy is the
  // platform's own salon and is never on a clock, and any other existing
  // business starts a fresh trial from the moment this ships.
  // One real year, set once. Later extensions he makes from the console are
  // never overwritten, because this only touches a row that has no date yet.
  await db
    .prepare("UPDATE programs SET subscription_state='active', subscription_until=? WHERE id=? AND subscription_until=0")
    .bind(Date.now() + 365 * 86400000, DEFAULT_PROGRAM_ID)
    .run()
    .catch(() => {});
  await db
    .prepare("UPDATE programs SET trial_ends=? WHERE trial_ends=0 AND id<>'" + DEFAULT_PROGRAM_ID + "'")
    .bind(Date.now() + 7 * 86400000)
    .run()
    .catch(() => {});
  await seedDefaultProgram(env);
  return true;
}

// Business accounts live apart from staff PINs: an account is the business
// owner's email login, a staff row is a person at the desk. The verified flag
// and the token columns exist from day one with defaults, so turning on email
// confirmation later writes rows, it never has to alter this table.
const CREATE_ACCOUNTS =
  "CREATE TABLE IF NOT EXISTS accounts (" +
  [
    "id TEXT PRIMARY KEY NOT NULL",
    "email TEXT NOT NULL",
    "password_hash TEXT NOT NULL",
    "password_salt TEXT NOT NULL",
    "program_id TEXT NOT NULL",
    "role TEXT NOT NULL DEFAULT 'owner'",
    "verified INTEGER NOT NULL DEFAULT 0",
    "verify_token TEXT NOT NULL DEFAULT ''",
    "verify_sent INTEGER NOT NULL DEFAULT 0",
    "created INTEGER NOT NULL DEFAULT 0",
    "last_login INTEGER NOT NULL DEFAULT 0",
    "is_platform_owner INTEGER NOT NULL DEFAULT 0",
  ].join(", ") +
  ")";

// Platform-level settings the owner edits himself: the plan prices. Kept in a
// single row so a price change is a write, never a deploy.
async function ensurePlatformTable(db) {
  await db
    .exec(
      "CREATE TABLE IF NOT EXISTS platform_settings (" +
        [
          "id INTEGER PRIMARY KEY NOT NULL",
          "monthly_price INTEGER NOT NULL DEFAULT 0",
          "yearly_price INTEGER NOT NULL DEFAULT 0",
          "multi_monthly_price INTEGER NOT NULL DEFAULT 0",
          "multi_yearly_price INTEGER NOT NULL DEFAULT 0",
          "currency TEXT NOT NULL DEFAULT 'EGP'",
          "updated INTEGER NOT NULL DEFAULT 0",
          "notifications_included INTEGER NOT NULL DEFAULT 0",
          "notifications_multi INTEGER NOT NULL DEFAULT 0",
          "trial_days INTEGER NOT NULL DEFAULT 7",
        ].join(", ") +
        ")"
    )
    .catch(() => {});
  await db.exec("INSERT INTO platform_settings (id) VALUES (1) ON CONFLICT(id) DO NOTHING").catch(() => {});
  await db
    .exec("ALTER TABLE platform_settings ADD COLUMN notifications_included INTEGER NOT NULL DEFAULT 0")
    .catch(() => {});
  await db
    .exec("ALTER TABLE platform_settings ADD COLUMN notifications_multi INTEGER NOT NULL DEFAULT 0")
    .catch(() => {});
  await db
    .exec("ALTER TABLE platform_settings ADD COLUMN trial_days INTEGER NOT NULL DEFAULT 7")
    .catch(() => {});
  // His own plan spec, seeded once and editable in his console afterwards:
  // ten notifications on the one-card plan, fifty on the five-card plan.
  await db
    .exec("UPDATE platform_settings SET notifications_included=10 WHERE notifications_included=0")
    .catch(() => {});
  await db
    .exec("UPDATE platform_settings SET notifications_multi=50 WHERE notifications_multi=0")
    .catch(() => {});
}

async function ensureAccountsTable(db) {
  await db.exec(CREATE_ACCOUNTS).catch(() => {});
  await db
    .exec("CREATE UNIQUE INDEX IF NOT EXISTS accounts_email_unique ON accounts(email)")
    .catch(() => {});
  await db
    .exec("CREATE INDEX IF NOT EXISTS accounts_program ON accounts(program_id)")
    .catch(() => {});
}

// A customer is one person per business, not one person on the platform: the
// same phone may hold a card at two different businesses. The old index made
// the phone unique everywhere, so it is replaced by (program_id, phone). The
// old index is only dropped once the new one exists, so uniqueness never
// disappears in between.
async function scopeMembersPhone(db) {
  const created = await db
    .exec("CREATE UNIQUE INDEX IF NOT EXISTS members_program_phone_unique ON members(program_id, phone)")
    .then(() => true)
    .catch(() => false);
  if (!created) return false;
  const indexes = await db
    .prepare("PRAGMA index_list(members)")
    .all()
    .catch(() => null);
  const names = (indexes?.results || []).map(row => row.name || row[1]);
  if (!names.includes("members_program_phone_unique")) return false;
  await db.exec("DROP INDEX IF EXISTS members_phone_unique").catch(() => {});
  return true;
}

async function seedDefaultProgram(env) {
  const db = database(env);
  const found = await db
    .prepare("SELECT id FROM programs WHERE id=?")
    .bind(DEFAULT_PROGRAM_ID)
    .first();
  if (found) return;
  let settings = null;
  try {
    settings = await db
      .prepare(
        "SELECT goal,discount,COALESCE(offer_text,'') AS offer_text FROM settings WHERE id=1"
      )
      .first();
  } catch {
    settings = null;
  }
  const values = {
    id: DEFAULT_PROGRAM_ID,
    name: DEFAULTS.name,
    active: 1,
    created: Date.now(),
    shopName: DEFAULTS.shopName,
    color: DEFAULTS.color,
    textColor: DEFAULTS.textColor,
    logoUrl: DEFAULTS.logoUrl,
    wideLogoUrl: DEFAULTS.wideLogoUrl,
    goal: Number(settings?.goal) || DEFAULTS.goal,
    discount: Number(settings?.discount) || DEFAULTS.discount,
    rewardText: DEFAULTS.rewardText,
    offerText: settings?.offer_text || "",
    cooldownHours: DEFAULTS.cooldownHours,
    validityDays: DEFAULTS.validityDays,
    stampFilled: DEFAULTS.stampFilled,
    stampEmpty: DEFAULTS.stampEmpty,
    stampsLabel: DEFAULTS.stampsLabel,
    pointsLabel: DEFAULTS.pointsLabel,
    rewardLabel: DEFAULTS.rewardLabel,
    offerLabel: DEFAULTS.offerLabel,
    scanCaption: DEFAULTS.scanCaption,
    cardLayout: DEFAULTS.cardLayout,
    stampsPerRow: DEFAULTS.stampsPerRow,
    googleClassId: env.GOOGLE_WALLET_CLASS_ID || "3388000000023243124.gioushy",
    classSuffix: DEFAULT_PROGRAM_ID,
    tableKey: env.TABLE_KEY || "",
    slug: DEFAULT_PROGRAM_ID,
  };
  const columns = PROGRAM_COLUMNS.map(([name]) => name);
  const placeholders = columns.map(() => "?").join(",");
  const binds = columns.map(name => {
    const field = Object.keys(COLUMN_BY_FIELD).find(key => COLUMN_BY_FIELD[key] === name);
    if (field) return values[field] ?? "";
    if (name === "google_class_id") return values.googleClassId;
    if (name === "class_suffix") return values.classSuffix;
    if (name === "table_key") return values.tableKey;
    if (name === "slug") return values.slug;
    return values[name] ?? "";
  });
  await db
    .prepare(
      "INSERT INTO programs (" +
        columns.join(",") +
        ") VALUES (" +
        placeholders +
        ") ON CONFLICT(id) DO NOTHING"
    )
    .bind(...binds)
    .run();
}

// A new business: its own program row, its own public slug, and a card suffix
// that never changes, so a Wallet class built from it can never collide with
// another tenant even if the business renames its public address later.
// A printed table QR carries a business's table key in the address hash, so the
// platform page can hand the visitor to the business that printed it. The key
// is not an id, so it needs its own lookup.
export async function resolveProgramByTableKey(env, key) {
  const wanted = String(key || "").trim();
  if (!wanted) return null;
  await ensureProgramSchema(env);
  const row = await database(env)
    .prepare("SELECT * FROM programs WHERE table_key=? AND active=1")
    .bind(wanted)
    .first()
    .catch(() => null);
  return row ? toProgram(row, env) : null;
}

export async function createProgram(env, input) {
  await ensureProgramSchema(env);
  const db = database(env);
  const name = String(input?.name || "").trim().slice(0, 60);
  if (!name) return { error: "details" };
  const slug = cleanSlug(input?.slug || name) || ("shop-" + crypto.randomUUID().replaceAll("-", "").slice(0, 6));
  const taken = await db
    .prepare("SELECT id FROM programs WHERE slug=?")
    .bind(slug)
    .first()
    .catch(() => null);
  if (taken) return { error: "slugTaken" };
  const id = "b" + crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  const suffix = id;
  const tableKey = crypto.randomUUID().replaceAll("-", "").slice(0, 10);
  const row = {
    id,
    name,
    active: 1,
    created: Date.now(),
    shop_name: String(input?.shopName || name).trim().slice(0, 60),
    discount: DEFAULTS.discount,
    cooldown_hours: DEFAULTS.cooldownHours,
    stamp_filled: DEFAULTS.stampFilled,
    stamp_empty: DEFAULTS.stampEmpty,
    stamps_label: DEFAULTS.stampsLabel,
    points_label: DEFAULTS.pointsLabel,
    reward_label: DEFAULTS.rewardLabel,
    offer_label: DEFAULTS.offerLabel,
    scan_caption: DEFAULTS.scanCaption,
    card_layout: DEFAULTS.cardLayout,
    class_suffix: suffix,
    table_key: tableKey,
    slug,
    whatsapp: String(input?.whatsapp || "").trim().slice(0, 20),
    mode: String(input?.mode || "stamps"),
    goal: Number(input?.goal) > 0 ? Number(input.goal) : DEFAULTS.goal,
    reward_text: String(input?.rewardText || DEFAULTS.rewardText).trim().slice(0, 40),
    plan: "solo",
    trial_ends: Date.now() + 7 * 86400000,
    subscription_state: "trial",
    subscription_until: 0,
  };
  const columns = Object.keys(row);
  await db
    .prepare(
      "INSERT INTO programs (" + columns.join(",") + ") VALUES (" + columns.map(() => "?").join(",") + ")"
    )
    .bind(...columns.map(column => row[column]))
    .run();
  return { program: await resolveProgram(env, id), slug, tableKey };
}

export function toProgram(row, env) {
  const source = row || {};
  const pick = (field, column) => {
    const value = source[column];
    return value === undefined || value === null || value === "" ? DEFAULTS[field] : value;
  };
  return {
    id: source.id || DEFAULT_PROGRAM_ID,
    slug: source.slug || source.id || DEFAULT_PROGRAM_ID,
    name: source.name || DEFAULTS.name,
    active: Number(source.active ?? 1),
    shopName: pick("shopName", "shop_name"),
    color: pick("color", "color"),
    textColor: pick("textColor", "text_color"),
    // Brand assets belong to the business that owns them: only the default
    // business inherits the bundled logo, everyone else starts with none.
    logoUrl:
      source.logo_url ||
      ((source.id || DEFAULT_PROGRAM_ID) === DEFAULT_PROGRAM_ID ? DEFAULTS.logoUrl : ""),
    wideLogoUrl:
      source.wide_logo_url ||
      ((source.id || DEFAULT_PROGRAM_ID) === DEFAULT_PROGRAM_ID ? DEFAULTS.wideLogoUrl : ""),
    goal: Number(source.goal) || DEFAULTS.goal,
    discount: Number(source.discount) || DEFAULTS.discount,
    rewardText: source.reward_text ?? DEFAULTS.rewardText,
    offerText: source.offer_text ?? "",
    cooldownHours: Number(source.cooldown_hours) || DEFAULTS.cooldownHours,
    validityDays: Number(source.validity_days) || 0,
    stampFilled: pick("stampFilled", "stamp_filled"),
    stampEmpty: pick("stampEmpty", "stamp_empty"),
    stampsLabel: pick("stampsLabel", "stamps_label"),
    pointsLabel: pick("pointsLabel", "points_label"),
    rewardLabel: pick("rewardLabel", "reward_label"),
    offerLabel: pick("offerLabel", "offer_label"),
    scanCaption: pick("scanCaption", "scan_caption"),
    cardLayout: pick("cardLayout", "card_layout"),
    stampsPerRow: Number(source.stamps_per_row) || 0,
    mode: MODES.includes(source.mode) ? source.mode : DEFAULTS.mode,
    pointsPerVisit: Number(source.points_per_visit) || DEFAULTS.pointsPerVisit,
    referralReward: REFERRAL_REWARDS.includes(source.referral_reward) ? source.referral_reward : DEFAULTS.referralReward,
    referralValue: Number(source.referral_value) || DEFAULTS.referralValue,
    referralCoupon: source.referral_coupon || "",
    industry: source.industry || "",
    placeLabel: source.place_label || "",
    placeLat: Number(source.place_lat) || 0,
    placeLng: Number(source.place_lng) || 0,
    placeMessage: source.place_message || "",
    plan: source.plan || "solo",
    trialEnds: Number(source.trial_ends) || 0,
    subscriptionState: source.subscription_state || "trial",
    subscriptionUntil: Number(source.subscription_until) || 0,
    // Only the default business may inherit the class id from the environment.
    // Any other business with no class of its own must not point at gioushy's.
    googleClassId:
      source.google_class_id ||
      ((source.id || DEFAULT_PROGRAM_ID) === DEFAULT_PROGRAM_ID ? env.GOOGLE_WALLET_CLASS_ID || "" : ""),
    classSuffix: source.class_suffix || DEFAULTS.classSuffix,
    tableKey: source.table_key || env.TABLE_KEY || "",
  };
}

export async function resolveProgram(env, id) {
  await ensureProgramSchema(env);
  const db = database(env);
  const wanted = String(id || "").trim() || DEFAULT_PROGRAM_ID;
  const row = await db.prepare(
    "SELECT * FROM programs WHERE id=? AND active=1"
  )
    .bind(wanted)
    .first()
    .catch(() => null);
  if (row) {
    if (!row.slug) {
      await db
        .prepare("UPDATE programs SET slug=lower(id) WHERE id=? AND (slug IS NULL OR slug='')")
        .bind(row.id)
        .run()
        .catch(() => {});
    }
    return toProgram(row, env);
  }
  if (wanted !== DEFAULT_PROGRAM_ID) {
    // A public address (/c/<slug>) names the business by its slug, so a slug
    // resolves exactly like an id. Slugs are unique, so this can never pick a
    // different business than the one asked for.
    const bySlug = await db
      .prepare("SELECT * FROM programs WHERE slug=? AND active=1")
      .bind(wanted)
      .first()
      .catch(() => null);
    if (bySlug) return toProgram(bySlug, env);
    // A request that names a business which does not exist must never be
    // answered with another business's data. On the platform that would be a
    // cross-tenant read, so an unknown id resolves to nothing.
    return null;
  }
  // The default program always resolves, even before the row exists, so the
  // live card never depends on a migration having run.
  return toProgram({ id: DEFAULT_PROGRAM_ID }, env);
}

export async function listPrograms(env) {
  await ensureProgramSchema(env);
  const { results } = await database(env).prepare(
    "SELECT * FROM programs ORDER BY created,id"
  ).all();
  return (results || []).map(row => toProgram(row, env));
}

// Only these fields can be written from the dashboard; anything else in the
// body is ignored so a stray key cannot touch ids or secrets.
// A shop's place: the latitude and longitude the pass carries so the card can
// appear on a customer's lock screen when they are nearby.
const FLOAT_RANGES = {
  placeLat: [-90, 90],
  placeLng: [-180, 180],
};

const NUMERIC_RANGES = {
  goal: [1, 20],
  discount: [1, 100],
  cooldownHours: [1, 720],
  validityDays: [0, 3650],
  stampsPerRow: [0, 6],
  pointsPerVisit: [1, 100],
  referralValue: [1, 20],
  active: [0, 1],
};

export function cleanPatch(patch) {
  const clean = {};
  for (const [field, column] of Object.entries(COLUMN_BY_FIELD)) {
    if (!(field in patch)) continue;
    const value = patch[field];
    if (FLOAT_RANGES[field]) {
      const [min, max] = FLOAT_RANGES[field];
      const number = Number(value);
      if (!Number.isFinite(number) || number < min || number > max) continue;
      clean[column] = Math.round(number * 1e6) / 1e6;
      continue;
    }
    if (NUMERIC_RANGES[field]) {
      const [min, max] = NUMERIC_RANGES[field];
      const number = Number(value);
      if (!Number.isInteger(number) || number < min || number > max) continue;
      clean[column] = number;
      continue;
    }
    if (typeof value !== "string") continue;
    const text = value.trim();
    if (column === "mode") {
      if (MODES.includes(text)) clean[column] = text;
      continue;
    }
    if (column === "slug") {
      const slug = cleanSlug(text);
      if (slug.length >= 2) clean[column] = slug;
      continue;
    }
    if (column === "referral_reward") {
      if (REFERRAL_REWARDS.includes(text)) clean[column] = text;
      continue;
    }
    if ((column === "color" || column === "text_color") && !/^#[0-9a-fA-F]{6}$/.test(text)) continue;
    clean[column] = column === "color" || column === "text_color" ? text.toUpperCase() : text;
  }
  return clean;
}

export async function saveProgram(env, id, patch) {
  await ensureProgramSchema(env);
  const programId = String(id || "").trim() || DEFAULT_PROGRAM_ID;
  const clean = cleanPatch(patch);
  const columns = Object.keys(clean);
  if (!columns.length) return resolveProgram(env, programId);
  await database(env).prepare(
    "UPDATE programs SET " + columns.map(column => column + "=?").join(",") + " WHERE id=?"
  )
    .bind(...columns.map(column => clean[column]), programId)
    .run();
  return resolveProgram(env, programId);
}

// What the dashboard may see. table_key is the printed table QR secret, so it
// only ever leaves the worker for staff.
export function programForStaff(program) {
  return {
    id: program.id,
    slug: program.slug || program.id,
    industry: program.industry,
    plan: program.plan,
    trialEnds: program.trialEnds,
    subscriptionState: program.subscriptionState,
    subscriptionUntil: program.subscriptionUntil,
    name: program.name,
    active: program.active,
    shopName: program.shopName,
    color: program.color,
    textColor: program.textColor,
    logoUrl: program.logoUrl,
    wideLogoUrl: program.wideLogoUrl,
    goal: program.goal,
    discount: program.discount,
    rewardText: program.rewardText,
    offerText: program.offerText,
    cooldownHours: program.cooldownHours,
    validityDays: program.validityDays,
    stampFilled: program.stampFilled,
    stampEmpty: program.stampEmpty,
    stampsLabel: program.stampsLabel,
    pointsLabel: program.pointsLabel,
    rewardLabel: program.rewardLabel,
    offerLabel: program.offerLabel,
    scanCaption: program.scanCaption,
    cardLayout: program.cardLayout,
    stampsPerRow: program.stampsPerRow,
    mode: program.mode,
    pointsPerVisit: program.pointsPerVisit,
    referralReward: program.referralReward,
    referralValue: program.referralValue,
    referralCoupon: program.referralCoupon,
    googleClassId: program.googleClassId,
    classSuffix: program.classSuffix,
    tableKey: program.tableKey,
    placeLabel: program.placeLabel || "",
    placeLat: program.placeLat || 0,
    placeLng: program.placeLng || 0,
    placeMessage: program.placeMessage || "",
  };
}

// Platform identity.
//
// The site is EF Stamp; the cards belong to the businesses that sign up, and
// Gioushy is just the first of them. The name lives here and in the Worker
// variable PLATFORM_NAME so nothing in the UI hardcodes a brand.
export const PLATFORM_NAME_FALLBACK = "EF Stamp";

export function platformName(env) {
  const name = String(env?.PLATFORM_NAME || "").trim();
  return name || PLATFORM_NAME_FALLBACK;
}

// A public address for a business: /c/<slug>. Kept lowercase, digits and
// single dashes so it is safe in a URL and stable in a Wallet class suffix.
export function cleanSlug(value) {
  return String(value || "")
    .toLowerCase()
    .replace(/[^a-z0-9-]+/g, "-")
    .replace(/-{2,}/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 40);
}

// What a business is entitled to right now. One function so the dashboard, the
// editor and the Wallet sync can never disagree about it.
export function accessFor(program, now = Date.now()) {
  const id = program?.id || DEFAULT_PROGRAM_ID;
  if (id === DEFAULT_PROGRAM_ID) return { state: "active", locked: false, until: 0, trialEnds: 0 };
  const state = program?.subscriptionState || "trial";
  const until = Number(program?.subscriptionUntil) || 0;
  const trialEnds = Number(program?.trialEnds) || 0;
  if (state === "active") return { state: "active", locked: until > 0 ? until < now : false, until, trialEnds };
  if (state === "stopped") return { state: "stopped", locked: true, until, trialEnds };
  const locked = trialEnds > 0 && trialEnds < now;
  return { state: locked ? "expired" : "trial", locked, until: trialEnds, trialEnds };
}
