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
    validityDays: clamp(program.validityDays, 0, 3650, 0),
    cooldownHours,
    cooldownMs: cooldownHours * 3600000,
  };
}

// The stamps row on the Google Wallet pass: filled marks, then empty ones.
export function stampBody(policy, stamps) {
  const goal = policy.goal;
  const done = Math.max(0, Math.min(goal, Math.round(Number(stamps) || 0)));
  const filled = policy.stampFilled || "●";
  const empty = policy.stampEmpty || "○";
  return (filled + " ").repeat(done) + (empty + " ").repeat(goal - done);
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
    cooldownHours: policy.cooldownHours,
    cooldownMs: policy.cooldownMs,
  };
}
