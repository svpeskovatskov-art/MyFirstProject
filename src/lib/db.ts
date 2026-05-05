import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";
import { runMigrations } from "@/lib/migrations";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "catalog.db");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);
runMigrations(db, path.join(process.cwd(), "db", "migrations"));

const orderColumns = db
  .prepare("PRAGMA table_info(orders)")
  .all() as Array<{ name: string }>;
if (!orderColumns.some((column) => column.name === "consent_version")) {
  db.exec("ALTER TABLE orders ADD COLUMN consent_version TEXT");
}
if (!orderColumns.some((column) => column.name === "consent_at")) {
  db.exec("ALTER TABLE orders ADD COLUMN consent_at INTEGER");
}

const productColumns = db
  .prepare("PRAGMA table_info(products)")
  .all() as Array<{ name: string }>;
if (!productColumns.some((column) => column.name === "stock_qty")) {
  db.exec("ALTER TABLE products ADD COLUMN stock_qty INTEGER NOT NULL DEFAULT 10");
}

export default db;
