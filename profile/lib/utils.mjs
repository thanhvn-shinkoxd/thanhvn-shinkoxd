import { readFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..', '..');

const FONT_REGULAR_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2'
);
const FONT_BOLD_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2'
);
const FONT_VI_REGULAR_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-vietnamese-400-normal.woff2'
);
const FONT_VI_BOLD_PATH = path.join(
  ROOT_DIR,
  'node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-vietnamese-700-normal.woff2'
);

let fontRegularBuf = null;
let fontBoldBuf = null;
let fontViRegularBuf = null;
let fontViBoldBuf = null;

async function loadFonts() {
  if (!fontRegularBuf) {
    [fontRegularBuf, fontBoldBuf, fontViRegularBuf, fontViBoldBuf] = await Promise.all([
      readFile(FONT_REGULAR_PATH),
      readFile(FONT_BOLD_PATH),
      readFile(FONT_VI_REGULAR_PATH),
      readFile(FONT_VI_BOLD_PATH),
    ]);
  }
  return {
    regular: fontRegularBuf,
    bold: fontBoldBuf,
    viRegular: fontViRegularBuf,
    viBold: fontViBoldBuf,
  };
}

export function escapeXml(str) {
  return String(str)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export function shortHash(text) {
  return createHash('sha256').update(String(text)).digest('hex').slice(0, 7);
}

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hexToRgb(hex) {
  const clean = hex.replace('#', '');
  const n = parseInt(clean, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

function rgbToHex([r, g, b]) {
  return (
    '#' +
    [r, g, b]
      .map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0'))
      .join('')
      .toUpperCase()
  );
}

export function mixColor(hexA, hexB, t) {
  const a = hexToRgb(hexA);
  const b = hexToRgb(hexB);
  return rgbToHex([
    a[0] + (b[0] - a[0]) * t,
    a[1] + (b[1] - a[1]) * t,
    a[2] + (b[2] - a[2]) * t,
  ]);
}

/**
 * Build a smooth 7-shade ramp from the 4 non-empty accent squares (squares[1..4]).
 */
export function buildSevenShades(squares) {
  const stops = squares.slice(1); // 4 active accent shades
  const out = [];
  for (let i = 0; i < 7; i++) {
    const pos = (i / 6) * (stops.length - 1);
    const idx = Math.floor(pos);
    const frac = pos - idx;
    if (idx >= stops.length - 1) {
      out.push(stops[stops.length - 1]);
    } else {
      out.push(mixColor(stops[idx], stops[idx + 1], frac));
    }
  }
  return out;
}

export function formatNumber(n) {
  if (n >= 10000) return `${(n / 1000).toFixed(1)}k`;
  if (n >= 1000) return n.toLocaleString('en-US');
  return String(n);
}

export function formatShortDate(iso) {
  if (!iso) return '—';
  const [y, m, d] = iso.split('-').map(Number);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  return `${months[(m || 1) - 1]} ${d}, ${y}`;
}

export function wrapText(text, maxChars, maxLines = 2) {
  const words = String(text).trim().split(/\s+/);
  const lines = [];
  let current = '';
  for (const w of words) {
    const next = current ? `${current} ${w}` : w;
    if (next.length <= maxChars) {
      current = next;
    } else {
      if (current) lines.push(current);
      current = w;
      if (lines.length === maxLines - 1) break;
    }
  }
  if (current && lines.length < maxLines) lines.push(current);
  // If words were truncated, append ellipsis cleanly
  const joined = lines.join(' ');
  if (joined.length < String(text).trim().length && lines.length > 0) {
    const last = lines[lines.length - 1];
    lines[lines.length - 1] = last.length > maxChars - 1 ? last.slice(0, maxChars - 1) + '…' : last + '…';
  }
  return lines;
}

/**
 * Extract all visible text characters from SVG markup so subset-font embeds
 * only the exact glyphs used in that specific card.
 */
function extractUsedChars(svgBody) {
  const textMatches = svgBody.matchAll(/<text\b[^>]*>([\s\S]*?)<\/text>/g);
  const chars = new Set([' ']);
  for (const m of textMatches) {
    const plain = m[1]
      .replace(/<[^>]+>/g, '')
      .replaceAll('&amp;', '&')
      .replaceAll('&lt;', '<')
      .replaceAll('&gt;', '>')
      .replaceAll('&quot;', '"')
      .replaceAll('&#39;', "'");
    for (const ch of plain) chars.add(ch);
  }
  return [...chars].join('');
}

export async function wrapSvg({ width, height, title, css, body, theme, mode = 'dark' }) {
  const usedChars = extractUsedChars(body);
  const { regular, bold, viRegular, viBold } = await loadFonts();

  const nonAsciiChars = [...usedChars].filter((ch) => ch.charCodeAt(0) > 127).join('');
  const [subRegular, subBold, subViRegular, subViBold] = await Promise.all([
    subsetFont(regular, usedChars, { targetFormat: 'woff2' }),
    subsetFont(bold, usedChars, { targetFormat: 'woff2' }),
    nonAsciiChars ? subsetFont(viRegular, nonAsciiChars, { targetFormat: 'woff2' }) : Promise.resolve(null),
    nonAsciiChars ? subsetFont(viBold, nonAsciiChars, { targetFormat: 'woff2' }) : Promise.resolve(null),
  ]);

  const viFontFace =
    subViRegular && subViBold
      ? `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${subViRegular.toString('base64')}) format('woff2');
  unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${subViBold.toString('base64')}) format('woff2');
  unicode-range: U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB;
}`
      : '';

  const fontFaceCss = `
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 400;
  src: url(data:font/woff2;base64,${subRegular.toString('base64')}) format('woff2');
}
@font-face {
  font-family: 'JetBrains Mono';
  font-style: normal;
  font-weight: 700;
  src: url(data:font/woff2;base64,${subBold.toString('base64')}) format('woff2');
}${viFontFace}
text {
  font-family: 'JetBrains Mono', monospace;
}
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation: none !important;
    transition: none !important;
  }
}`;

  const safeTitle = escapeXml(title);
  const topColor = theme.cardTop || theme.card;
  const bottomColor = theme.cardBottom || theme.card;
  const warmColor = theme.warm || theme.squares[3];
  const isDark = mode === 'dark';

  return `<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img" aria-label="${safeTitle}">
  <title>${safeTitle}</title>
  <style><![CDATA[${fontFaceCss}
${css}
  ]]></style>
  <defs>
    <linearGradient id="card-bg" x1="0" y1="0" x2="0" y2="1">
      <stop offset="0%" stop-color="${topColor}"/>
      <stop offset="100%" stop-color="${bottomColor}"/>
    </linearGradient>
    <radialGradient id="glow-warm" cx="0.08" cy="0.08" r="0.55">
      <stop offset="0%" stop-color="${warmColor}" stop-opacity="${isDark ? '0.13' : '0.14'}"/>
      <stop offset="100%" stop-color="${warmColor}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glow-sky" cx="0.92" cy="0.92" r="0.6">
      <stop offset="0%" stop-color="${theme.squares[3]}" stop-opacity="${isDark ? '0.15' : '0.10'}"/>
      <stop offset="100%" stop-color="${theme.squares[3]}" stop-opacity="0"/>
    </radialGradient>
    <clipPath id="card-clip">
      <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18"/>
    </clipPath>
  </defs>
  <g clip-path="url(#card-clip)">
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#card-bg)"/>
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#glow-warm)"/>
    <rect x="0" y="0" width="${width}" height="${height}" fill="url(#glow-sky)"/>
  </g>
  <rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="18" fill="none" stroke="${theme.border}" stroke-width="1.6"/>
  <line x1="22" y1="2.2" x2="${width - 22}" y2="2.2" stroke="#FFFFFF" stroke-opacity="${isDark ? '0.07' : '0.85'}" stroke-width="1"/>
  ${body}
</svg>
`;
}
