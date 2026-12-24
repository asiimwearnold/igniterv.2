/**
 * Copies the runtime data (data/ + uploads/) into a timestamped backup folder.
 *
 * Usage:
 *   npm run backup                  # → backups/<timestamp>/
 *   node scripts/backup-data.mjs --out D:\igniterv-backups
 *
 * Restore: stop the server, copy the backup's data/ and uploads/ back into the
 * project root (replacing both folders), then start the server again.
 */
import fs from "node:fs";
import path from "node:path";

const args = process.argv.slice(2);
const outIdx = args.indexOf("--out");
const root = process.cwd();
const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const base =
  outIdx >= 0 && args[outIdx + 1]
    ? path.resolve(args[outIdx + 1])
    : path.join(root, "backups");
const dest = path.join(base, stamp);

let copied = 0;
for (const name of ["data", "uploads"]) {
  const src = path.join(root, name);
  if (!fs.existsSync(src)) continue;
  fs.cpSync(src, path.join(dest, name), { recursive: true });
  copied += 1;
}

if (copied === 0) {
  console.error("Nothing to back up — data/ and uploads/ are both missing.");
  process.exit(1);
}

console.log(`Backup written to ${dest}`);
console.log(
  `Restore: stop the server, copy data/ and uploads/ from the backup back into ${root}, then start again.`,
);
