import * as simpleIcons from 'simple-icons';

const bySlug = new Map();
for (const icon of Object.values(simpleIcons)) {
  if (icon && typeof icon === 'object' && icon.slug && icon.path) {
    bySlug.set(icon.slug, { path: icon.path, hex: icon.hex });
  }
}

/**
 * Curated, harmonious brand colors (light & dark mode safe so icons never vanish).
 */
const BRAND_COLORS = {
  cplusplus: { light: '#2F6FB5', dark: '#6FA9EC' },
  javascript: { light: '#D4A017', dark: '#F4CE5C' },
  typescript: { light: '#3178C6', dark: '#68A8EE' },
  nodedotjs: { light: '#4F9A47', dark: '#7BD16E' },
  python: { light: '#3B78B2', dark: '#72B0E8' },
  express: { light: '#334155', dark: '#CBD5E1' },
  react: { light: '#0EA5C6', dark: '#61DAFB' },
  'rest-api': { light: '#6D6AD6', dark: '#A5A3F7' },
  html5: { light: '#DC5733', dark: '#F28B6B' },
  css: { light: '#3375C8', dark: '#6BA6EE' },
  git: { light: '#DF5638', dark: '#F2856D' },
  github: { light: '#24292F', dark: '#E2E8F0' },
  linux: { light: '#C88B2B', dark: '#F0BC63' },
  vscode: { light: '#2B83D6', dark: '#67B3F7' },
  codeblocks: { light: '#4A8C64', dark: '#7DC99B' },
  docker: { light: '#2491D6', dark: '#66BDF5' },
  email: { light: '#D98254', dark: '#F5B58A' },
  globe: { light: '#4E82C6', dark: '#82B4F0' },
  repo: { light: '#6E72D4', dark: '#A3A6F7' },
};

const CUSTOM_LINE_ICONS = {
  vscode: `<path d="M17.5 3.5L21 5.2v13.6l-3.5 1.7-9.2-8.5 9.2-8.5zM17.5 7.4L11.6 12l5.9 4.6V7.4zM3 8.2l2.1-1.1 3.7 3.3-3.7 3.4L3 12.7 5.2 10.4 3 8.2z" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linejoin="round" stroke-linecap="round"/>`,
  codeblocks: `<rect x="3" y="3" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="3" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="3" y="13" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/><rect x="13" y="13" width="8" height="8" rx="1.5" fill="none" stroke="currentColor" stroke-width="1.8"/>`,
  'rest-api': `<path d="M8 7L3 12l5 5M16 7l5 5-5 5M13.5 5l-3 14" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>`,
  email: `<rect x="3" y="5" width="18" height="14" rx="2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M3.8 6.5L12 13l8.2-6.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
  globe: `<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.8"/><ellipse cx="12" cy="12" rx="4" ry="9" fill="none" stroke="currentColor" stroke-width="1.6"/><path d="M3.5 9h17M3.5 15h17" fill="none" stroke="currentColor" stroke-width="1.6"/>`,
  repo: `<path d="M5 4.5A2.5 2.5 0 0 1 7.5 2H19v16H7.5A2.5 2.5 0 0 0 5 20.5V4.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M5 18.5A2.5 2.5 0 0 1 7.5 16H19v5H7.5A2.5 2.5 0 0 1 5 18.5z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M9 7h6M9 10.5h4" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/>`,
  terminal: `<rect x="3" y="4" width="18" height="16" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M7 9l3.5 3L7 15M12.5 15H17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/>`,
};

export function getBrandColor(slug, mode = 'dark', fallback = '#5588CC') {
  const key = String(slug || '').toLowerCase();
  if (BRAND_COLORS[key]) return BRAND_COLORS[key][mode] || BRAND_COLORS[key].dark;
  const si = bySlug.get(key);
  if (si?.hex) return `#${si.hex}`;
  return fallback;
}

export function renderIcon(slug, { x = 0, y = 0, size = 28, color = 'currentColor' }) {
  const key = String(slug || '').toLowerCase();
  const scale = +(size / 24).toFixed(4);
  const si = bySlug.get(key);
  if (si) {
    return `<g transform="translate(${x}, ${y}) scale(${scale})"><path d="${si.path}" fill="${color}"/></g>`;
  }
  const custom = CUSTOM_LINE_ICONS[key] || CUSTOM_LINE_ICONS.terminal;
  return `<g transform="translate(${x}, ${y}) scale(${scale})" color="${color}">${custom}</g>`;
}
