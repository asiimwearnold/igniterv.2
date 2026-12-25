/**
 * Remove em-dash "AI markers" from prose. Applies conservative rewrites to
 * source, docs and README text:
 *
 *   "Yes — "  → "Yes, "   "No — "  → "No, "   "Brand new — "  → "Brand new, "
 *   " — Ignite RV" → " | Ignite RV"   (page titles)
 *   " — "     → ": "                 (sentence connector fallback)
 *
 * Run:  node scripts/sweep-dashes.mjs          (apply)
 *       node scripts/sweep-dashes.mjs --check  (report only)
 */
import { readFileSync, writeFileSync, readdirSync, statSync } from "node:fs";
import { join, extname } from "node:path";

const ROOT = process.cwd();
const CHECK = process.argv.includes("--check");
const TARGETS = ["src", "docs"].map((d) => join(ROOT, d));
const ROOT_FILES = [
  join(ROOT, "README.md"),
  join(ROOT, "ROLES_AND_ACCESS_REVIEW.md"),
  join(ROOT, "MARKETPLACE_CARDS_PROMPT.md"),
  join(ROOT, "MOBILE_APP_PROMPT.md"),
  join(ROOT, "STUDENT_AND_STAFF_DESIGN_NOTES.md"),
];

const EXT = new Set([".ts", ".tsx", ".json", ".md", ".css"]);

const RULES = [
  ["Yes — ", "Yes, "],
  ["No — ", "No, "],
  ["Brand new — ", "Brand new, "],
  ["Brand New — ", "Brand New, "],
  [" — Ignite RV", " | Ignite RV"],
  [" — ", ": "],
];

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) {
      if (name === "node_modules" || name === ".next") continue;
      walk(p, out);
    } else if (EXT.has(extname(name))) {
      out.push(p);
    }
  }
  return out;
}

function short(p) {
  return p.replace(ROOT + "\\", "").replace(ROOT + "/", "");
}

const files = [...TARGETS.flatMap((d) => walk(d)), ...ROOT_FILES.filter((f) => {
  try { statSync(f); return true; } catch { return false; }
})];

let total = 0;
const changed = [];
for (const file of files) {
  const before = readFileSync(file, "utf8");
  let after = before;
  for (const [from, to] of RULES) after = after.split(from).join(to);
  const removed = (before.match(/\u2014/g) ?? []).length - (after.match(/\u2014/g) ?? []).length;
  if (removed > 0) {
    total += removed;
    changed.push(`${short(file)} (${removed})`);
    if (!CHECK) writeFileSync(file, after);
  }
}

console.log(changed.join("\n"));
console.log(`${CHECK ? "would remove" : "removed"} ${total} em dash(es) across ${changed.length} file(s).`);
