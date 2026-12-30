// Generates the gauge theme artwork in public/gauge/<slug>/:
//   backdrop.svg  the speedometer that fills the workload band (1600x400)
//   overlay.svg   the same dial marks on a transparent ground, laid over a
//                 real backdrop photo when an admin uploads one
//   logo.svg      the badge on the knob face (64x64)
// Plain string SVG, no dependencies, deterministic output: safe to re-run and
// diff. The badges are simplified monochrome marks drawn for the internal
// staff UI, not official manufacturer artwork.
// Run: node scripts/generate-gauge-art.mjs
import fs from "node:fs";
import path from "node:path";

const ROOT = path.join(process.cwd(), "public", "gauge");

// Geometry shared with src/app/dashboard/band.css. The band is 1130x216 on
// desktop, so object-fit: cover crops this 1600x400 viewBox to y 94..400. The
// CSS hub (72% / 108% of the band) lands at y 424 here, just below the bottom
// edge, so the arc rises out of the frame like the CSS plate did.
const W = 1600;
const H = 400;
const HUB = { x: 0.72 * W, y: 424 };
const TICK = { r0: 179, r1: 205 };
// Angles are degrees clockwise from the top. The CSS plate paints its sweep
// with conic-gradient(from -90deg): its stop angles start at 9 o'clock, so
// every value below is the CSS stop minus 90.
const ARC = { r: 224, width: 15, accent: [-66, 106], redline: [44, 38] };

const polar = (r, deg) => {
  const rad = ((deg - 90) * Math.PI) / 180;
  return { x: HUB.x + r * Math.cos(rad), y: HUB.y + r * Math.sin(rad) };
};

const arcPath = ([from, sweep]) => {
  const p0 = polar(ARC.r, from);
  const p1 = polar(ARC.r, from + sweep);
  const f = (n) => n.toFixed(1);
  return `M${f(p0.x)} ${f(p0.y)}A${ARC.r} ${ARC.r} 0 0 1 ${f(p1.x)} ${f(p1.y)}`;
};

const THEMES = {
  toyota: {
    bg: ["#1b2027", "#0b0e12", "#06080a"],
    sheen: "rgba(255,255,255,0.055)",
    glow: "rgba(226,232,240,0.30)",
    arcFrom: "#f2f5f9",
    arcTo: "#aab4c2",
    arcGlow: "#cfd8e3",
    redline: "#ff4b40",
    tick: { step: 9, start: -84, every: 5 },
    badge: "#e9eef5",
  },
  mercedes: {
    bg: ["#24211c", "#0f0d0a", "#080706"],
    sheen: "rgba(255,240,214,0.06)",
    glow: "rgba(232,216,186,0.26)",
    arcFrom: "#f0e7d3",
    arcTo: "#b3a585",
    arcGlow: "#d8cdb4",
    redline: "#e2553f",
    tick: { step: 7.5, start: -82.5, every: 6 },
    badge: "#e8dfcb",
  },
  subaru: {
    bg: ["#0d1b31", "#060c16", "#04070c"],
    sheen: "rgba(120,170,255,0.07)",
    glow: "rgba(59,130,246,0.38)",
    arcFrom: "#6aa6ff",
    arcTo: "#2f6fe0",
    arcGlow: "#3b82f6",
    redline: "#ff4b40",
    tick: { step: 9, start: -84, every: 5 },
    badge: "#dce7fb",
  },
};

function spokes(tick) {
  const lines = [];
  for (let i = 0, a = tick.start; a < 360; i++, a += tick.step) {
    const major = i % tick.every === 0;
    const r0 = major ? TICK.r0 - 9 : TICK.r0;
    const r1 = major ? TICK.r1 + 6 : TICK.r1;
    const p0 = polar(r0, a);
    const p1 = polar(r1, a);
    const f = (n) => n.toFixed(1);
    lines.push(
      `<line x1="${f(p0.x)}" y1="${f(p0.y)}" x2="${f(p1.x)}" y2="${f(p1.y)}" stroke-width="${
        major ? 2.6 : 1.6
      }" opacity="${major ? 0.34 : 0.16}"/>`,
    );
  }
  return lines.join("\n    ");
}

// Everything drawn on the dial face: the tick ring, the hub hairline, the
// sweep arc and the redline. Shared by backdrop.svg (painted over the plate
// fills) and overlay.svg (transparent, so it can float over a photo).
function marks(t) {
  const accent = arcPath(ARC.accent);
  const red = arcPath(ARC.redline);
  return `  <defs>
    <linearGradient id="arc" gradientUnits="userSpaceOnUse" x1="940" y1="0" x2="1300" y2="0">
      <stop offset="0" stop-color="${t.arcFrom}"/>
      <stop offset="1" stop-color="${t.arcTo}"/>
    </linearGradient>
    <filter id="soft" x="-25%" y="-25%" width="150%" height="150%">
      <feGaussianBlur stdDeviation="14"/>
    </filter>
  </defs>
  <g stroke="#fff">
    ${spokes(t.tick)}
  </g>
  <circle cx="${HUB.x}" cy="${HUB.y}" r="168" fill="none" stroke="#fff" stroke-opacity="0.05"/>
  <g fill="none" stroke-linecap="round">
    <path d="${accent}" stroke="${t.arcGlow}" stroke-width="${ARC.width}" opacity="0.55" filter="url(#soft)"/>
    <path d="${accent}" stroke="url(#arc)" stroke-width="${ARC.width}"/>
    <path d="${red}" stroke="${t.redline}" stroke-width="${ARC.width}"/>
  </g>`;
}

const svgOpen = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}">`;

function backdrop(t) {
  const [top, mid, bottom] = t.bg;
  return `${svgOpen}
  <defs>
    <linearGradient id="plate" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0" stop-color="${top}"/>
      <stop offset="0.68" stop-color="${mid}"/>
      <stop offset="1" stop-color="${bottom}"/>
    </linearGradient>
    <radialGradient id="sheen" cx="0.5" cy="0" r="1">
      <stop offset="0" stop-color="${t.sheen}"/>
      <stop offset="0.55" stop-color="${t.sheen}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="hub" gradientUnits="userSpaceOnUse" cx="${HUB.x}" cy="${HUB.y}" r="420">
      <stop offset="0" stop-color="${t.glow}"/>
      <stop offset="0.58" stop-color="${t.glow}" stop-opacity="0"/>
    </radialGradient>
  </defs>
  <rect width="${W}" height="${H}" fill="url(#plate)"/>
  <rect width="${W}" height="${H}" fill="url(#sheen)"/>
  <rect width="${W}" height="${H}" fill="url(#hub)"/>
${marks(t)}
</svg>`;
}

// Transparent ground: only the marks, so the band can lay it over a real
// backdrop photo and get a glass dial floating in front of the car.
function overlay(t) {
  return `${svgOpen}
${marks(t)}
</svg>`;
}

const sparkle = (cx, cy, s) =>
  `M${cx} ${cy - s}Q${cx} ${cy} ${cx + s} ${cy}Q${cx} ${cy} ${cx} ${cy + s}Q${cx} ${cy} ${cx - s} ${cy}Q${cx} ${cy} ${cx} ${cy - s}Z`;

const BADGES = {
  // Three overlapping ellipses: the T mark.
  toyota: (c) => `<g fill="none" stroke="${c}" stroke-width="3.2" stroke-linecap="round">
    <ellipse cx="32" cy="32" rx="27" ry="18.5"/>
    <ellipse cx="32" cy="24.5" rx="18.5" ry="7"/>
    <ellipse cx="32" cy="35" rx="10" ry="14.5"/>
  </g>`,
  // Three-pointed star in a ring.
  mercedes: (c) => `<circle cx="32" cy="32" r="27" fill="none" stroke="${c}" stroke-width="3"/>
  <g fill="${c}">
    <path id="blade" d="M32 6.5L35.7 33L32 31.4L28.3 33Z"/>
    <use href="#blade" transform="rotate(120 32 32)"/>
    <use href="#blade" transform="rotate(240 32 32)"/>
  </g>`,
  // Six-star cluster inside an oval: one large star, five small ones.
  subaru: (c) => `<ellipse cx="32" cy="32" rx="28" ry="17" fill="none" stroke="${c}" stroke-width="2.6"/>
  <g fill="${c}">
    <path d="${sparkle(20.5, 30.5, 9.5)}"/>
    <path d="${sparkle(32, 24, 4.6)}"/>
    <path d="${sparkle(40, 28.5, 5.2)}"/>
    <path d="${sparkle(47, 23.5, 4)}"/>
    <path d="${sparkle(47.5, 35.5, 4.2)}"/>
    <path d="${sparkle(38, 37, 4.4)}"/>
  </g>`,
};

function badge(t, draw) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">
  ${draw(t.badge)}
</svg>`;
}

for (const [slug, theme] of Object.entries(THEMES)) {
  const dir = path.join(ROOT, slug);
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, "backdrop.svg"), backdrop(theme));
  fs.writeFileSync(path.join(dir, "overlay.svg"), overlay(theme));
  fs.writeFileSync(path.join(dir, "logo.svg"), badge(theme, BADGES[slug]));
  console.log(`wrote public/gauge/${slug}/backdrop.svg + overlay.svg + logo.svg`);
}