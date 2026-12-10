/**
 * Renders the site's icons and social card into public/ from the SVG and HTML below.
 * Run after changing either: `node scripts/brand.ts` (from apps/site; needs a Playwright
 * Chromium). The outputs are committed, so builds don't need a browser.
 */
import { writeFileSync } from 'node:fs';
import { chromium } from '@playwright/test';

const OUT = new URL('../public/', import.meta.url);

// Site palette (packages/ui/src/styles.css): work blue, heat red, entropy violet.
const BLUE = '#2e6fdb';
const RED = '#d1495b';
const INK = '#1d1f23';

/** A thermometer on a blue tile. `bleed` fills the square (iOS rounds the corners itself). */
const icon = (bleed = false) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
  <rect width="64" height="64" rx="${bleed ? 0 : 14}" fill="${BLUE}"/>
  <g fill="#fff">
    <rect x="25" y="7" width="14" height="38" rx="7"/>
    <circle cx="32" cy="46" r="12"/>
  </g>
  <g fill="${RED}">
    <rect x="29" y="20" width="6" height="26" rx="3"/>
    <circle cx="32" cy="46" r="7.5"/>
  </g>
  <g stroke="#fff" stroke-width="3" stroke-linecap="round">
    <path d="M44 14h6M44 22h4M44 30h6"/>
  </g>
</svg>
`;

/** A seeded box of gas under a piston, coloured by speed, for the social card. */
function gasBox(): string {
  let seed = 7;
  const rand = () => (seed = (seed * 1664525 + 1013904223) >>> 0) / 2 ** 32;
  const dots: string[] = [];
  for (let i = 0; i < 70; i++) {
    const x = 40 + rand() * 340;
    const y = 120 + rand() * 300;
    // Maxwell–Boltzmann-ish speeds: the magnitude of a 2D Gaussian.
    const g = () => Math.sqrt(-2 * Math.log(rand() + 1e-9)) * Math.cos(2 * Math.PI * rand());
    const v = Math.hypot(g(), g());
    const t = Math.min(1, v / 2.6);
    const color = `color-mix(in srgb, ${RED} ${Math.round(t * 100)}%, ${BLUE})`;
    const ang = rand() * 2 * Math.PI;
    const len = 6 + 16 * t;
    dots.push(
      `<line x1="${x}" y1="${y}" x2="${x - Math.cos(ang) * len}" y2="${y - Math.sin(ang) * len}" stroke="${color}" stroke-opacity="0.35" stroke-width="5" stroke-linecap="round"/>`,
      `<circle cx="${x}" cy="${y}" r="9" fill="${color}"/>`,
    );
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 420 460" width="420" height="460">
    <rect x="18" y="90" width="384" height="352" rx="6" fill="none" stroke="${INK}" stroke-width="8"/>
    <rect x="24" y="82" width="372" height="22" rx="4" fill="#8a9099"/>
    <rect x="196" y="10" width="28" height="74" fill="#8a9099"/>
    ${dots.join('\n    ')}
  </svg>`;
}

const card = `<!doctype html><html><head><meta charset="utf-8"><style>
  body { margin: 0; width: 1200px; height: 630px; display: flex; align-items: center;
    background: #fcfcfa; color: ${INK}; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif; }
  .text { flex: 1; padding: 0 40px 0 80px; }
  .brand { display: flex; align-items: center; gap: 18px; }
  .brand svg { width: 68px; height: 68px; flex: none; }
  h1 { font-size: 62px; margin: 0; letter-spacing: -1px; white-space: nowrap; }
  .tag { font-size: 42px; margin: 38px 0 22px; line-height: 1.2; font-weight: 600; }
  .sub { font-size: 27px; color: #5c626b; line-height: 1.45; }
  .bar { position: absolute; left: 0; right: 0; bottom: 0; height: 14px;
    background: linear-gradient(90deg, ${BLUE}, #6c4ab6, ${RED}); }
  .art { padding-right: 70px; }
</style></head><body>
  <div class="text">
    <div class="brand">${icon()}<h1>Thermo Explore</h1></div>
    <p class="tag">Thermodynamics from the ground&nbsp;up</p>
    <p class="sub">Live simulations, interactive diagrams and checked equations, from particles in a box to engines, phases and Maxwell’s demon.</p>
  </div>
  <div class="art">${gasBox()}</div>
  <div class="bar"></div>
</body></html>`;

writeFileSync(new URL('favicon.svg', OUT), icon());

const browser = await chromium.launch();
const shot = async (html: string, width: number, height: number, file: string) => {
  const page = await browser.newPage({ viewport: { width, height } });
  await page.setContent(html);
  const png = await page.screenshot({ type: 'png', omitBackground: true });
  writeFileSync(new URL(file, OUT), png);
  await page.close();
  return png;
};
const iconPage = (svg: string, size: number) =>
  `<html><body style="margin:0;background:transparent">${svg.replace('<svg ', `<svg width="${size}" height="${size}" `)}</body></html>`;

const png32 = await shot(iconPage(icon(), 32), 32, 32, 'favicon-32.png');
await shot(iconPage(icon(true), 180), 180, 180, 'apple-touch-icon.png');
await shot(card, 1200, 630, 'og.png');
await browser.close();

// favicon.ico for clients that ask for it by name: an ICO directory holding the 32 px PNG.
const header = Buffer.alloc(22);
header.writeUInt16LE(0, 0); // reserved
header.writeUInt16LE(1, 2); // type: icon
header.writeUInt16LE(1, 4); // one image
header.writeUInt8(32, 6); // width
header.writeUInt8(32, 7); // height
header.writeUInt8(0, 8); // palette
header.writeUInt8(0, 9); // reserved
header.writeUInt16LE(1, 10); // colour planes
header.writeUInt16LE(32, 12); // bits per pixel
header.writeUInt32LE(png32.length, 14);
header.writeUInt32LE(22, 18); // offset of the image data
writeFileSync(new URL('favicon.ico', OUT), Buffer.concat([header, png32]));

console.log('Wrote favicon.svg, favicon-32.png, favicon.ico, apple-touch-icon.png and og.png');
