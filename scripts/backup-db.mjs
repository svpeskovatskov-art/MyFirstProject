import fs from "node:fs/promises";
import path from "node:path";

const rootDir = process.cwd();
const dbPath = path.join(rootDir, "data", "catalog.db");
const backupDir = path.join(rootDir, "backups");

const timestamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join(backupDir, `catalog-${timestamp}.db`);

const run = async () => {
  try {
    await fs.access(dbPath);
  } catch {
    console.error("Файл БД не найден: data/catalog.db");
    process.exit(1);
  }

  await fs.mkdir(backupDir, { recursive: true });
  await fs.copyFile(dbPath, backupPath);
  console.log(`Backup created: ${backupPath}`);
};

run().catch((error) => {
  console.error("Не удалось сделать backup:", error);
  process.exit(1);
});
