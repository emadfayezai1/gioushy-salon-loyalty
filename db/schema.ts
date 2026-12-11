import { sqliteTable, text, integer, check, index, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const programs = sqliteTable("programs", {
  id: text().primaryKey(),
  name: text().notNull().default(""),
  active: integer().notNull().default(1),
  created: integer().notNull().default(0),
  shopName: text("shop_name").notNull().default(""),
  color: text().notNull().default(""),
  textColor: text("text_color").notNull().default(""),
  logoUrl: text("logo_url").notNull().default(""),
  wideLogoUrl: text("wide_logo_url").notNull().default(""),
  goal: integer().notNull().default(5),
  discount: integer().notNull().default(100),
  rewardText: text("reward_text").notNull().default(""),
  offerText: text("offer_text").notNull().default(""),
  cooldownHours: integer("cooldown_hours").notNull().default(24),
  validityDays: integer("validity_days").notNull().default(0),
  stampFilled: text("stamp_filled").notNull().default("●"),
  stampEmpty: text("stamp_empty").notNull().default("○"),
  stampsLabel: text("stamps_label").notNull().default("الأختام"),
  pointsLabel: text("points_label").notNull().default("Visits · الزيارات"),
  rewardLabel: text("reward_label").notNull().default("المكافأة"),
  offerLabel: text("offer_label").notNull().default("Current offer · العرض الحالي"),
  scanCaption: text("scan_caption").notNull().default("امسح للختم"),
  cardLayout: text("card_layout").notNull().default("row"),
  googleClassId: text("google_class_id").notNull().default(""),
  classSuffix: text("class_suffix").notNull().default("gioushy"),
  tableKey: text("table_key").notNull().default(""),
});
export const members = sqliteTable("members", {
  id: text().primaryKey(), secret: text().notNull(), name: text().notNull(), phone: text().notNull().unique(),
  programId: text("program_id").notNull().default("gioushy"),
  stamps: integer().notNull().default(0), last: integer().notNull().default(0),
});
export const settings = sqliteTable("settings", {
  id: integer().primaryKey(), goal: integer().notNull(), discount: integer().notNull(), offerText: text("offer_text").notNull().default(""),
});
export const rewards = sqliteTable("rewards", {
  id: text().primaryKey(), member: text().notNull(), service: text().notNull(), time: integer().notNull(), discount: integer().notNull(),
});
export const appleWalletRegistrations = sqliteTable("apple_wallet_registrations", {
  device: text().notNull(),
  memberId: text("member_id").notNull().references(() => members.id, {onDelete:"cascade"}),
  pushToken: text("push_token").notNull(),
}, table => [
  primaryKey({columns:[table.device,table.memberId]}),
  index("apple_wallet_token_idx").on(table.pushToken),
]);
export const appleWalletOffer = sqliteTable("apple_wallet_offer", {
  id: integer().primaryKey(),
  message: text().notNull(),
  revision: integer().notNull(),
}, table => [check("apple_wallet_offer_singleton", sql`${table.id} = 1`)]);
