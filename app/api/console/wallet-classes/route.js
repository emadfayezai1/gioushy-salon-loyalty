import { env } from "cloudflare:workers";
import { isConsole } from "../../../../lib/console.mjs";
import { database } from "../../../../lib/db.mjs";
import { listLoyaltyClasses, deleteLoyaltyClass } from "../../../../lib/google-wallet.mjs";


// The legacy class that must never be touched.
const PROTECTED = new Set(["gioushy"]);


const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });


export async function GET(request) {
  return POST(request);
}


export async function POST(request) {
  if (!(await isConsole(request, env))) return json({ error: "forbidden" }, 403);


  const url = new URL(request.url);
  const mode = url.searchParams.get("mode") === "run" ? "run" : "dry";
  const expect = Number(url.searchParams.get("expect") || 0);


  const listed = await listLoyaltyClasses(env);
  if (!listed.ok) return json({ error: "wallet", detail: listed }, 502);


  const rows = await database(env).prepare("SELECT id, class_suffix FROM programs").all();
  const liveSuffix = new Set(["default"]);
  for (const row of rows.results || []) {
    liveSuffix.add(String(row.id || ""));
    if (row.class_suffix) liveSuffix.add(String(row.class_suffix));
  }


  const plan = listed.classes.map((item) => {
    const suffix = String(item.id).split(".").pop();
    const keep = PROTECTED.has(suffix) || liveSuffix.has(suffix);
    return {
      id: item.id,
      suffix,
      name: item.programName || item.issuerName || "",
      action: keep ? "keep" : "delete",
    };
  });
  const toDelete = plan.filter((item) => item.action === "delete");


  if (mode !== "run") {
    return json({ mode: "dry", total: plan.length, deleteCount: toDelete.length, keepCount: plan.length - toDelete.length, plan });
  }


  // Guards: nothing protected, nothing live, and the count must match the dry run.
  if (toDelete.some((item) => PROTECTED.has(item.suffix))) return json({ error: "guard", reason: "protected class in the delete set" }, 409);
  if (toDelete.some((item) => liveSuffix.has(item.suffix))) return json({ error: "guard", reason: "live program in the delete set" }, 409);
  if (!expect || expect !== toDelete.length) return json({ error: "guard", reason: "count mismatch", expected: expect, actual: toDelete.length }, 409);


  if (url.searchParams.get("probe") === "1") {
    const one = toDelete[0];
    const raw = await deleteLoyaltyClass(env, one.id);
    return json({ probe: true, id: one.id, raw });
  }

  const results = [];
  for (const item of toDelete) {
    const outcome = await deleteLoyaltyClass(env, item.id);
    results.push({ id: item.id, suffix: item.suffix, ok: !!outcome.ok, status: outcome.status || 0, reason: outcome.reason || "", readStatus: outcome.readStatus || 0, tried: outcome.tried || [] });
  }
  return json({
    mode: "run",
    attempted: results.length,
    deleted: results.filter((item) => item.ok).length,
    failed: results.filter((item) => !item.ok).length,
    results,
  });
}
