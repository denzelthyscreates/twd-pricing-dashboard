import { drizzle } from "drizzle-orm/expo-sqlite";
import { openDatabaseSync } from "expo-sqlite";
import * as schema from "./schema";

const expo = openDatabaseSync("twd.db", { enableChangeListener: true });

export const db = drizzle(expo, { schema });

export function initDatabase() {
  expo.execSync(`
    CREATE TABLE IF NOT EXISTS materials (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      unit_cost REAL NOT NULL DEFAULT 0,
      current_stock INTEGER NOT NULL DEFAULT 0,
      reorder_threshold INTEGER NOT NULL DEFAULT 5,
      last_updated TEXT NOT NULL,
      supplier_name TEXT,
      unit TEXT DEFAULT 'pcs'
    );

    CREATE TABLE IF NOT EXISTS sales (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      sku TEXT,
      quantity_sold INTEGER NOT NULL DEFAULT 1,
      final_price REAL NOT NULL DEFAULT 0,
      sale_date TEXT NOT NULL,
      source TEXT NOT NULL DEFAULT 'manual',
      email_id TEXT,
      last_updated TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS email_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email_id TEXT NOT NULL UNIQUE,
      sender TEXT NOT NULL,
      subject TEXT NOT NULL,
      received_date TEXT NOT NULL,
      email_type TEXT NOT NULL,
      extracted_data TEXT NOT NULL DEFAULT '{}',
      processed INTEGER NOT NULL DEFAULT 0,
      processed_date TEXT,
      user_confirmed INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS settings (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      setting_name TEXT NOT NULL UNIQUE,
      setting_value TEXT NOT NULL,
      last_updated TEXT NOT NULL
    );
  `);
}
