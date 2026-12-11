// One place that turns a program row into the rules the rest of the app uses.
// Before this, the goal and discount were read from the settings table with a
// SQL snippet pasted into every query; now they come from the program.

const clamp = (value, min, max, fallback) => {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.round(number)));
};

export function policyFromProgram(program) {
  const goal = clamp(program.goal, 1, 20, 5);
  const discount = clamp(program.discount, 1, 100, 100);
  const cooldownHours = clamp(program.cooldownHours, 1, 720, 24);
  return {
    programId: program.id,
    shopName: program.shopName || "Gioushy Beauty Salon",
    color: program.color || "#2A2823",
    textColor: program.textColor || "#FFF5E2",
    logoUrl: program.logoUrl || "",
    wideLogoUrl: program.wideLogoUrl || "",
    goal,
    discount,
    rewardText: program.rewardText || "",
    offerText: program.offerText || "",
    stampsLabel: program.stampsLabel || "الأختام",
    pointsLabel: program.pointsLabel || "Visits · الزيارات",
    rewardLabel: program.rewardLabel || "المكافأة",
    offerLabel: program.offerLabel || "Current offer · العرض الحالي",
    scanCaption: program.scanCaption || "امسح للختم",
    stampFilled: program.stampFilled || "●",
    stampEmpty: program.stampEmpty || "○",
    cardLayout: program.cardLayout === "two-rows" ? "two-rows" : "row",
    stampsPerRow: clamp(program.stampsPerRow, 0, 6, 0),
    mode: ["stamps", "points", "discount"].includes(program.mode) ? program.mode : "stamps",
    pointsPerVisit: clamp(program.pointsPerVisit, 1, 100, 1),
    referralReward: ["none", "stamp", "points", "coupon"].includes(program.referralReward) ? program.referralReward : "none",
    referralValue: clamp(program.referralValue, 1, 20, 1),
    referralCoupon: program.referralCoupon || "",
    validityDays: clamp(program.validityDays, 0, 3650, 0),
    cooldownHours,
    cooldownMs: cooldownHours * 3600000,
  };
}

// How the stamp area splits into rows. 0 means automatic: one row, or two even
// rows when the owner picked the two-row shape.
export function stampRows(policy) {
  const goal = Math.max(1, Math.min(20, Math.round(Number(policy.goal) || 5)));
  let perRow = Math.max(0, Math.min(6, Math.round(Number(policy.stampsPerRow) || 0)));
  if (!perRow) perRow = policy.cardLayout === "two-rows" ? Math.ceil(goal / 2) : goal;
  const rows = [];
  for (let left = goal; left > 0; left -= perRow) rows.push(Math.min(perRow, left));
  return rows;
}

// The stamps row on the Google Wallet pass: filled marks, then empty ones.
export function stampBody(policy, stamps) {
  const goal = policy.goal;
  const done = Math.max(0, Math.min(goal, Math.round(Number(stamps) || 0)));
  const filled = policy.stampFilled || "●";
  const empty = policy.stampEmpty || "○";
  return (filled + " ").repeat(done) + (empty + " ").repeat(goal - done);
}

// The Wallet pass lines for one card. When the program has services, every
// service gets its own line and the balance stops claiming progress toward a
// single reward; without services the pass keeps its original single row.
export function walletFields(policy, member, services) {
  const list = (services || []).filter(item => item.active !== false).slice(0, 8);
  const modules = [];
  const rewardLine = (policy.rewardLabel || "المكافأة") + " · " + (policy.rewardText || "خدمة مجانية");
  let points;
  if (list.length) {
    // Several services: each one keeps its own line, and the points row carries
    // the card total so the pass face still shows progress at a glance.
    let total = 0;
    for (const service of list) {
      const goal = Math.max(1, Math.min(20, Math.round(Number(service.goal) || policy.goal)));
      const done = Math.max(0, Math.min(goal, Math.round(Number(service.stamps) || 0)));
      total += done;
      const body = stampBody({...policy, goal}, done) + "\n" + done + " / " + goal +
        (service.rewardText ? " · " + service.rewardText : "");
      modules.push({
        id: "gioushy_svc_" + String(service.id || "").toLowerCase().replace(/[^a-z0-9]/g, "").slice(0, 20),
        header: String(service.name || "").slice(0, 30),
        body
      });
    }
    points = {label: policy.stampsLabel, balance: {string: String(total)}};
  } else {
    // The stamp row lives in the points row on purpose: Google always renders
    // that row on the pass face, while a text module can be hidden by the
    // class template. Filled and empty marks are the same glyphs the editor
    // preview and the customer card use.
    points = {
      label: (policy.stampsLabel || "الأختام") + " " + member.stamps + "/" + policy.goal,
      balance: {string: stampBody(policy, member.stamps).trim()}
    };
    modules.push({id: "gioushy_stamps", header: policy.stampsLabel, body: stampBody(policy, member.stamps)});
  }
  if (policy.offerText) modules.push({id: "gioushy_offer", header: policy.offerLabel, body: policy.offerText});
  return {loyaltyPoints: points, textModulesData: modules, subheader: rewardLine};
}

// Plain Arabic for the cooldown, used on the card and in the dashboard.
export function cooldownText(policy, lang) {
  const hours = policy.cooldownHours;
  if (lang === "en") return "One visit every " + hours + " hour" + (hours === 1 ? "" : "s");
  if (hours === 1) return "زيارة واحدة كل ساعة";
  if (hours === 24) return "زيارة واحدة كل يوم";
  return "زيارة واحدة كل " + hours + " ساعة";
}

// What the customer-facing page may see: no table key, no class id.
export function publicPolicy(policy) {
  return {
    programId: policy.programId,
    shopName: policy.shopName,
    color: policy.color,
    textColor: policy.textColor,
    logoUrl: policy.logoUrl,
    wideLogoUrl: policy.wideLogoUrl,
    goal: policy.goal,
    discount: policy.discount,
    rewardText: policy.rewardText,
    offerText: policy.offerText,
    stampsLabel: policy.stampsLabel,
    pointsLabel: policy.pointsLabel,
    rewardLabel: policy.rewardLabel,
    scanCaption: policy.scanCaption,
    stampFilled: policy.stampFilled,
    stampEmpty: policy.stampEmpty,
    cardLayout: policy.cardLayout,
    stampsPerRow: policy.stampsPerRow,
    mode: policy.mode,
    pointsPerVisit: policy.pointsPerVisit,
    referralReward: policy.referralReward,
    referralValue: policy.referralValue,
    cooldownHours: policy.cooldownHours,
    cooldownMs: policy.cooldownMs,
  };
}
