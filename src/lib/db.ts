import fs from "node:fs";
import path from "node:path";
import Database from "better-sqlite3";

const dataDir = path.join(process.cwd(), "data");
const dbPath = path.join(dataDir, "catalog.db");

if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const db = new Database(dbPath);

db.exec(`
  CREATE TABLE IF NOT EXISTS products (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    category TEXT NOT NULL,
    description TEXT NOT NULL,
    price_rub INTEGER NOT NULL,
    image_url TEXT,
    bestseller INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL
  );
`);

const columns = db
  .prepare("PRAGMA table_info(products)")
  .all() as Array<{ name: string }>;
const hasImageUrl = columns.some((column) => column.name === "image_url");
if (!hasImageUrl) {
  db.exec("ALTER TABLE products ADD COLUMN image_url TEXT");
}

export default db;
