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

db.exec(`
  CREATE TABLE IF NOT EXISTS orders (
    id TEXT PRIMARY KEY,
    status TEXT NOT NULL,
    customer_name TEXT NOT NULL,
    customer_phone TEXT NOT NULL,
    customer_address TEXT NOT NULL,
    customer_comment TEXT,
    total_rub INTEGER NOT NULL,
    idempotency_key TEXT UNIQUE,
    created_at INTEGER NOT NULL
  );
`);

db.exec(`
  CREATE TABLE IF NOT EXISTS order_items (
    id TEXT PRIMARY KEY,
    order_id TEXT NOT NULL,
    product_id TEXT NOT NULL,
    product_name TEXT NOT NULL,
    price_rub INTEGER NOT NULL,
    quantity INTEGER NOT NULL,
    line_total_rub INTEGER NOT NULL,
    created_at INTEGER NOT NULL,
    FOREIGN KEY(order_id) REFERENCES orders(id) ON DELETE CASCADE
  );
`);

const columns = db
  .prepare("PRAGMA table_info(products)")
  .all() as Array<{ name: string }>;
const hasImageUrl = columns.some((column) => column.name === "image_url");
if (!hasImageUrl) {
  db.exec("ALTER TABLE products ADD COLUMN image_url TEXT");
}

db.exec("CREATE INDEX IF NOT EXISTS idx_order_items_order_id ON order_items(order_id)");
db.exec("CREATE INDEX IF NOT EXISTS idx_orders_created_at ON orders(created_at DESC)");

export default db;
