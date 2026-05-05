import fs from "node:fs";
import path from "node:path";

const root = process.cwd();

const checks = [
  {
    file: "src/app/checkout/page.tsx",
    includes: ['role="alert"', "aria-invalid", "aria-describedby", "aria-label={`Уменьшить количество товара"]
  },
  {
    file: "src/app/page.tsx",
    includes: ["navMobile", "<nav className=\"nav\">"]
  },
  {
    file: "src/app/checkout/success/page.tsx",
    includes: ["Что будет дальше", "Поддержка:", "<h1>"]
  }
];

const failures = [];
for (const check of checks) {
  const absolute = path.join(root, check.file);
  const content = fs.readFileSync(absolute, "utf-8");
  for (const marker of check.includes) {
    if (!content.includes(marker)) {
      failures.push(`${check.file}: missing marker "${marker}"`);
    }
  }
}

if (failures.length > 0) {
  console.error("A11y smoke failed:");
  for (const failure of failures) {
    console.error(`- ${failure}`);
  }
  process.exit(1);
}

console.info("A11y smoke passed for key user pages.");
