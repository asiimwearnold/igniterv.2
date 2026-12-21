// Generates the PWA icon set in public/icons from the Ignite RV flame mark.
// Uses sharp (ships with Next.js image optimisation — no extra dependency).
// Run: node scripts/generate-pwa-icons.mjs
import fs from "node:fs";
import path from "node:path";
import sharp from "sharp";

const OUT = path.join(process.cwd(), "public", "icons");
fs.mkdirSync(OUT, { recursive: true });

const FLAME_OUTER =
  "M256 70C292 132 362 172 362 264C362 328 316 386 256 386C196 386 150 328 150 264C150 216 174 186 200 160C206 204 226 226 246 234C234 178 240 122 256 70Z";
const FLAME_INNER =
  "M256 268C272 290 286 306 286 328C286 352 272 368 256 368C240 368 226 352 226 328C226 310 236 288 256 268Z";

function svg({ bg, outer, inner, scale = 1 }) {
  const offset = (512 - 512 * scale) / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" fill="${bg}"/>
  <g transform="translate(${offset} ${offset}) scale(${scale})">
    <path d="${FLAME_OUTER}" fill="${outer}"/>
    <path d="${FLAME_INNER}" fill="${inner}"/>
  </g>
</svg>`;
}

const dark = (scale) =>
  svg({ bg: "#0e0e0e", outer: "#e8440a", inner: "#ffb27a", scale });
const maskable = svg({
  bg: "#e8440a",
  outer: "#101010",
  inner: "#ffb27a",
  scale: 0.86,
});

const jobs = [
  { file: "icon-192.png", source: dark(1), size: 192 },
  { file: "icon-512.png", source: dark(1), size: 512 },
  { file: "maskable-192.png", source: maskable, size: 192 },
  { file: "maskable-512.png", source: maskable, size: 512 },
  { file: "apple-touch-icon.png", source: dark(1), size: 180 },
];

for (const job of jobs) {
  await sharp(Buffer.from(job.source))
    .resize(job.size, job.size)
    .png({ compressionLevel: 9 })
    .toFile(path.join(OUT, job.file));
  console.log("wrote", job.file, `${job.size}x${job.size}`);
}
