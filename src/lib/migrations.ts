import fs from "node:fs";
import path from "node:path";

type MigrationDb = {
  exec: (sql: string) => void;
  transaction: <T>(fn: () => T) => () => T;
  prepare: (sql: string) => {
    all: () => unknown[];
    run: (...args: unknown[]) => unknown;
  };
};

const ensureMigrationsTable = (db: MigrationDb) => {
  db.exec(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      filename TEXT NOT NULL UNIQUE,
      applied_at INTEGER NOT NULL
    );
  `);
};

const listApplied = (db: MigrationDb) =>
  new Set(
    (
      db
        .prepare("SELECT filename FROM schema_migrations ORDER BY filename ASC")
        .all() as Array<{ filename: string }>
    ).map((row) => row.filename)
  );

export const runMigrations = (db: MigrationDb, migrationsDir: string) => {
  ensureMigrationsTable(db);
  if (!fs.existsSync(migrationsDir)) {
    return;
  }

  const applied = listApplied(db);
  const files = fs
    .readdirSync(migrationsDir)
    .filter((filename) => filename.endsWith(".sql"))
    .sort((a, b) => a.localeCompare(b));

  for (const filename of files) {
    if (applied.has(filename)) {
      continue;
    }

    const sql = fs.readFileSync(path.join(migrationsDir, filename), "utf-8");
    const tx = db.transaction(() => {
      db.exec(sql);
      db.prepare("INSERT OR IGNORE INTO schema_migrations (filename, applied_at) VALUES (?, ?)")
        .run(filename, Date.now());
    });
    tx();
  }
};
