import { env } from "cloudflare:workers";
import { isConsole } from "../../../../lib/console.mjs";
import { database } from "../../../../lib/db.mjs";
import { listLoyaltyClasses } from "../../../../lib/google-wallet.mjs";


// The legacy class that must never be touched.
const PROTECTED = new Set(["gioushy"]);


const json = (body, status = 200) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });


// Read-only audit of the issuer's loyalty classes against the programs table.
// The Google Wallet API has no delete method for a loyalty class, so this view
// only reports which classes belong to a live program and which are orphans.
export async function GET(request) {
  if (!(await isConsole(request, env))) return json({ error: "forbidden" }, 403);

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
      mark: keep ? "keep" : "orphan",
    };
  });

  return json({
    mode: "audit",
    total: plan.length,
    keepCount: plan.filter((item) => item.mark === "keep").length,
    orphanCount: plan.filter((item) => item.mark === "orphan").length,
    plan,
  });
}
