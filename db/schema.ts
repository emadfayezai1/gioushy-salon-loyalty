import { sqliteTable, text, integer, check, index, primaryKey } from "drizzle-orm/sqlite-core";
import { sql } from "drizzle-orm";
export const members = sqliteTable("members", {
  id: text().primaryKey(), secret: text().notNull(), name: text().notNull(), phone: text().notNull().unique(),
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
