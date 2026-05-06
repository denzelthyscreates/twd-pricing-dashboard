import { int, real, sqliteTable, text } from "drizzle-orm/sqlite-core";

export const materials = sqliteTable("materials", {
  id: int("id").primaryKey({ autoIncrement: true }),
  name: text("name").notNull(),
  unitCost: real("unit_cost").notNull().default(0),
  currentStock: int("current_stock").notNull().default(0),
  reorderThreshold: int("reorder_threshold").notNull().default(5),
  lastUpdated: text("last_updated").notNull(),
  supplierName: text("supplier_name"),
  unit: text("unit").default("pcs"),
});

export const sales = sqliteTable("sales", {
  id: int("id").primaryKey({ autoIncrement: true }),
  productName: text("product_name").notNull(),
  sku: text("sku"),
  quantitySold: int("quantity_sold").notNull().default(1),
  finalPrice: real("final_price").notNull().default(0),
  saleDate: text("sale_date").notNull(),
  source: text("source").notNull().default("manual"),
  emailId: text("email_id"),
  lastUpdated: text("last_updated").notNull(),
});

export const emailLogs = sqliteTable("email_logs", {
  id: int("id").primaryKey({ autoIncrement: true }),
  emailId: text("email_id").notNull().unique(),
  sender: text("sender").notNull(),
  subject: text("subject").notNull(),
  receivedDate: text("received_date").notNull(),
  emailType: text("email_type").notNull(),
  extractedData: text("extracted_data").notNull().default("{}"),
  processed: int("processed", { mode: "boolean" }).notNull().default(false),
  processedDate: text("processed_date"),
  userConfirmed: int("user_confirmed", { mode: "boolean" }).notNull().default(false),
});

export const settings = sqliteTable("settings", {
  id: int("id").primaryKey({ autoIncrement: true }),
  settingName: text("setting_name").notNull().unique(),
  settingValue: text("setting_value").notNull(),
  lastUpdated: text("last_updated").notNull(),
});

export type Material = typeof materials.$inferSelect;
export type NewMaterial = typeof materials.$inferInsert;
export type Sale = typeof sales.$inferSelect;
export type NewSale = typeof sales.$inferInsert;
export type EmailLog = typeof emailLogs.$inferSelect;
export type NewEmailLog = typeof emailLogs.$inferInsert;
export type Setting = typeof settings.$inferSelect;
