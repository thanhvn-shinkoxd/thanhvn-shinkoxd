import {
  wrapSvg,
  escapeXml,
  shortHash,
  mulberry32,
  mixColor,
  formatNumber,
  formatShortDate,
  wrapText,
} from './utils.mjs';
import { renderIcon, getBrandColor } from './icons.mjs';
import { buildNamePixelGrid } from './pixel-font.mjs';

const LANGUAGE_COLORS = {
  Python: { light: '#4B89C8', dark: '#72B0E8' },
  JavaScript: { light: '#D8A22B', dark: '#F2CA66' },
  PowerShell: { light: '#6F6AD6', dark: '#A5A1F5' },
  TypeScript: { light: '#3578C6', dark: '#6BA8EE' },
  'C++': { light: '#C96384', dark: '#EE8FAE' },
  CSS: { light: '#5D7ED6', dark: '#93B0F5' },
  HTML: { light: '#DC6B45', dark: '#F29674' },
  Other: { light: '#8A9BB5', dark: '#8EA2C0' },
};

function getLanguageColor(name, mode = 'dark', fallback = '#5588CC') {
  const entry = LANGUAGE_COLORS[name];
  if (entry) return entry[mode] || entry.dark;
  return fallback;
}

function sampleBadge(x, y, theme) {
  return `<g transform="translate(${x}, ${y})">
    <rect x="0" y="0" width="114" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
    <rect x="9" y="8" width="8" height="8" rx="2" fill="${theme.warm || theme.squares[3]}"/>
    <text x="24" y="16" font-size="11" font-weight="700" fill="${theme.secondary}">Sample data</text>
  </g>`;
}

function cardHeaderRow({ title, subtitle, width, theme, isSample = false }) {
  const badge = isSample ? sampleBadge(width - 150, 24, theme) : '';
  const subX = isSample ? width - 166 : width - 36;
  return `
  <g>
    <rect x="36" y="29" width="12" height="12" rx="3.5" fill="${theme.squares[3]}"/>
    <rect x="44" y="37" width="6" height="6" rx="1.8" fill="${theme.warm || theme.squares[4]}"/>
    <text x="60" y="40" font-size="15" font-weight="700" letter-spacing="1.8" fill="${theme.text}">${escapeXml(title)}</text>
    ${subtitle ? `<text x="${subX}" y="40" font-size="12" font-weight="400" text-anchor="end" fill="${theme.secondary}">${escapeXml(subtitle)}</text>` : ''}
    ${badge}
    <line x1="36" y1="58" x2="${width - 36}" y2="58" stroke="${theme.border}" stroke-width="1.2" stroke-opacity="0.85"/>
  </g>`;
}

/**
 * 1. HEADER CARD (1280 x 420)
 */
export async function renderHeaderCard({ config, theme, mode, avatarDataUri }) {
  const width = 1280;
  const height = 420;
  const isDark = mode === 'dark';
  const warm = theme.warm || theme.squares[4];

  // Left: Full-color portrait avatar in a luminous gradient frame
  const avX = 48;
  const avY = 48;
  const avSize = 324;

  // Right: 5x7 pixel font name on a clean contribution-graph grid
  const { rows, cols, grid } = buildNamePixelGrid(config.headerName, 2, 2);
  const gOriginX = 418;
  const gOriginY = 54;
  const gPitch = +(798 / cols).toFixed(2);
  const gSize = +(gPitch - 3.4).toFixed(2);
  const rng = mulberry32(7731);

  const nameBgRects = [];
  const nameFgRects = [];
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const x = +(gOriginX + c * gPitch).toFixed(1);
      const y = +(gOriginY + r * gPitch).toFixed(1);
      const colBucket = Math.min(15, Math.floor((c / cols) * 16));
      const randVal = rng();
      const bgLevel = randVal > 0.84 ? 2 : randVal > 0.58 ? 1 : 0;
      const bgColor = theme.squares[bgLevel];

      if (grid[r][c]) {
        nameBgRects.push(
          `<rect x="${x}" y="${y}" width="${gSize}" height="${gSize}" rx="3" fill="${theme.squares[0]}" opacity="0.5"/>`
        );
        // Smooth horizontal gradient from sky-twilight to warm champagne across SHINKOXD
        const t = c / Math.max(1, cols - 1);
        const litFill =
          t < 0.62
            ? mixColor(isDark ? theme.squares[3] : theme.squares[4], isDark ? theme.squares[4] : theme.squares[3], t / 0.62)
            : mixColor(isDark ? theme.squares[4] : theme.squares[3], warm, (t - 0.62) / 0.38);

        nameFgRects.push(
          `<rect x="${x}" y="${y}" width="${gSize}" height="${gSize}" rx="3" fill="${litFill}" class="np nc${colBucket}"/>`
        );
      } else {
        const op = bgLevel === 0 ? (isDark ? '0.42' : '0.52') : isDark ? '0.24' : '0.28';
        nameBgRects.push(
          `<rect x="${x}" y="${y}" width="${gSize}" height="${gSize}" rx="3" fill="${bgColor}" opacity="${op}" class="ng nc${colBucket}"/>`
        );
      }
    }
  }

  const gridTotalW = +(cols * gPitch).toFixed(1);
  const gridTotalH = +(rows * gPitch).toFixed(1);

  const bandCss = Array.from({ length: 16 }, (_, i) => {
    const d2 = (0.18 + i * 0.055).toFixed(2);
    return `.nc${i} { animation-delay: ${d2}s; }`;
  }).join('\n');

  const css = `
    .avatar-wrap {
      transform-box: fill-box;
      transform-origin: center;
      animation: avatarIn 0.75s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    .np {
      transform-box: fill-box;
      transform-origin: center;
      animation: nameLight 0.55s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    .sweep {
      animation: sweepGlow 7s ease-in-out 1.4s infinite;
    }
    .meta {
      animation: metaFade 0.65s ease-out 0.65s 1 both;
    }
    @keyframes avatarIn {
      from { opacity: 0; transform: scale(0.95); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes nameLight {
      0% { opacity: 0; transform: scale(0.45); }
      70% { opacity: 1; transform: scale(1.06); }
      100% { opacity: 1; transform: scale(1); }
    }
    @keyframes sweepGlow {
      0%, 10% { transform: translateX(-220px); opacity: 0; }
      20% { opacity: 0.45; }
      45% { transform: translateX(${gridTotalW + 180}px); opacity: 0; }
      100% { transform: translateX(${gridTotalW + 180}px); opacity: 0; }
    }
    @keyframes metaFade {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
    ${bandCss}
  `;

  const paletteSwatches = [...theme.squares.slice(1), warm]
    .map(
      (c, i) =>
        `<rect x="${1126 + i * 20}" y="355" width="14" height="14" rx="4" fill="${c}"/>`
    )
    .join('');

  const locW = Math.max(110, config.location.length * 8.4 + 26);
  const handleLabel = `@${config.username}`;
  const handleW = Math.max(150, handleLabel.length * 9.2 + 24);
  const langPillX = gOriginX + locW + 12 + handleW + 12;

  const body = `
    <defs>
      <clipPath id="avatar-clip">
        <rect x="${avX}" y="${avY}" width="${avSize}" height="${avSize}" rx="20"/>
      </clipPath>
      <linearGradient id="avatar-ring" x1="0" y1="0" x2="1" y2="1">
        <stop offset="0%" stop-color="${warm}"/>
        <stop offset="55%" stop-color="${theme.squares[3]}"/>
        <stop offset="100%" stop-color="${theme.squares[4]}"/>
      </linearGradient>
      <clipPath id="name-clip">
        <rect x="${gOriginX}" y="${gOriginY}" width="${gridTotalW}" height="${gridTotalH}" rx="10"/>
      </clipPath>
      <linearGradient id="sweep-grad" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0%" stop-color="#FFFFFF" stop-opacity="0"/>
        <stop offset="50%" stop-color="#FFFFFF" stop-opacity="${isDark ? '0.42' : '0.68'}"/>
        <stop offset="100%" stop-color="#FFFFFF" stop-opacity="0"/>
      </linearGradient>
    </defs>

    <!-- Full-Color Portrait Avatar with soft luminous gradient frame -->
    <g class="avatar-wrap">
      <rect x="${avX - 5}" y="${avY - 5}" width="${avSize + 10}" height="${avSize + 10}" rx="24" fill="url(#avatar-ring)" opacity="${isDark ? '0.55' : '0.65'}"/>
      <rect x="${avX - 2.5}" y="${avY - 2.5}" width="${avSize + 5}" height="${avSize + 5}" rx="22" fill="${theme.card}"/>
      <image href="${avatarDataUri}" x="${avX}" y="${avY}" width="${avSize}" height="${avSize}" preserveAspectRatio="xMidYMid slice" clip-path="url(#avatar-clip)"/>
      <rect x="${avX}" y="${avY}" width="${avSize}" height="${avSize}" rx="20" fill="none" stroke="#FFFFFF" stroke-opacity="${isDark ? '0.14' : '0.55'}" stroke-width="1.5"/>
    </g>

    <!-- Pixel Name Grid -->
    <rect x="${gOriginX - 12}" y="${gOriginY - 12}" width="${gridTotalW + 24}" height="${gridTotalH + 24}" rx="14" fill="${theme.card}" fill-opacity="${isDark ? '0.55' : '0.65'}" stroke="${theme.border}" stroke-width="1.2"/>
    <g>${nameBgRects.join('')}</g>
    <g>${nameFgRects.join('')}</g>
    <g clip-path="url(#name-clip)">
      <rect class="sweep" x="${gOriginX}" y="${gOriginY - 10}" width="160" height="${gridTotalH + 20}" fill="url(#sweep-grad)" transform="skewX(-18)"/>
    </g>

    <!-- Role & Location -->
    <g class="meta">
      <rect x="${gOriginX}" y="272" width="12" height="12" rx="3.5" fill="${warm}"/>
      <text x="${gOriginX + 24}" y="284" font-size="22" font-weight="700" fill="${theme.text}">${escapeXml(config.role)}</text>

      <rect x="${gOriginX}" y="308" width="${locW}" height="26" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${gOriginX + locW / 2}" y="325" font-size="13" font-weight="700" text-anchor="middle" fill="${theme.secondary}">${escapeXml(config.location)}</text>

      <rect x="${gOriginX + locW + 12}" y="308" width="${handleW}" height="26" rx="8" fill="${theme.warmSoft || theme.squares[0]}" stroke="${warm}" stroke-opacity="0.45" stroke-width="1"/>
      <text x="${gOriginX + locW + 12 + handleW / 2}" y="325" font-size="13" font-weight="700" text-anchor="middle" fill="${isDark ? warm : theme.text}">${escapeXml(handleLabel)}</text>

      <rect x="${langPillX}" y="308" width="84" height="26" rx="8" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
      <text x="${langPillX + 42}" y="325" font-size="12" font-weight="700" text-anchor="middle" fill="${theme.secondary}">EN · VI</text>

      <line x1="${gOriginX}" y1="346" x2="1226" y2="346" stroke="${theme.border}" stroke-width="1" stroke-opacity="0.8"/>
      <text x="${gOriginX}" y="368" font-size="12" font-weight="400" fill="${theme.secondary}">live github api · lập trình viên full-stack · pure SVG + CSS</text>
      ${paletteSwatches}
    </g>
  `;

  return {
    name: 'header',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — ${config.role}`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 2. RECENT COMMITS / ABOUT CARD — git log --graph (1280 x 292)
 */
export async function renderAboutCard({ config, data, theme, mode }) {
  const width = 1280;
  const height = 292;
  const isDark = mode === 'dark';
  const warm = theme.warm || theme.squares[4];
  const hasRealCommits = !data?.isSample && Array.isArray(data?.recentCommits) && data.recentCommits.length > 0;
  const entries = hasRealCommits
    ? data.recentCommits.slice(0, 4).map((c) => ({
        hash: c.hash,
        repo: c.repo,
        message: c.message,
        date: formatShortDate(c.date),
      }))
    : config.about.slice(0, 4).map((item) => ({
        hash: shortHash(`${item.date}:${item.message}`),
        repo: '',
        message: item.message,
        date: item.date,
      }));

  const startY = 104;
  const rowGap = 46;
  const lineEndY = startY + Math.max(0, entries.length - 1) * rowGap;
  const lineLen = Math.max(1, lineEndY - startY);

  const rowsMarkup = entries
    .map((item, i) => {
      const y = startY + i * rowGap;
      const isHead = i === 0;
      const nodeColor = isHead ? warm : i === 1 ? theme.squares[3] : theme.squares[2];

      let cursorX = 178;
      let badges = '';

      if (isHead) {
        badges += `<g transform="translate(${cursorX}, ${y - 14})">
          <rect x="0" y="0" width="136" height="24" rx="6" fill="${theme.warmSoft || theme.squares[0]}" stroke="${warm}" stroke-opacity="0.65" stroke-width="1.2"/>
          <text x="68" y="16" font-size="12" font-weight="700" text-anchor="middle" fill="${isDark ? warm : '#9C5C24'}">(HEAD -&gt; main)</text>
        </g>`;
        cursorX += 148;
      }

      if (item.repo) {
        const repoW = Math.max(76, item.repo.length * 8.6 + 22);
        badges += `<g transform="translate(${cursorX}, ${y - 14})">
          <rect x="0" y="0" width="${repoW}" height="24" rx="6" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
          <text x="${repoW / 2}" y="16" font-size="12" font-weight="700" text-anchor="middle" fill="${theme.squares[isDark ? 4 : 4]}">${escapeXml(item.repo)}</text>
        </g>`;
        cursorX += repoW + 12;
      }

      const maxMsgChars = Math.max(32, Math.floor((1084 - cursorX) / 9.2));
      const displayMsg =
        item.message.length > maxMsgChars
          ? item.message.slice(0, maxMsgChars - 1).trimEnd() + '…'
          : item.message;

      return `
      <g class="row r${i}">
        <rect x="52" y="${y - 8}" width="16" height="16" rx="4" fill="${nodeColor}" stroke="${theme.card}" stroke-width="2.5"/>
        <text x="86" y="${y + 5}" font-size="15" font-weight="700" fill="${isHead ? warm : theme.squares[3]}">${escapeXml(item.hash)}</text>
        ${badges}
        <text x="${cursorX}" y="${y + 5}" font-size="15" font-weight="400" fill="${theme.text}">${escapeXml(displayMsg)}</text>
        <rect x="1104" y="${y - 13}" width="136" height="24" rx="7" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1"/>
        <text x="1172" y="${y + 3}" font-size="12" font-weight="700" text-anchor="middle" fill="${theme.secondary}">${escapeXml(item.date)}</text>
      </g>`;
    })
    .join('');

  const rowDelays = entries
    .map((_, i) => `.r${i} { animation-delay: ${(0.12 + i * 0.18).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    .branch {
      stroke-dasharray: ${lineLen};
      stroke-dashoffset: 0;
      animation: drawBranch 0.95s ease-out 1 both;
    }
    .row {
      animation: commitPop 0.5s ease-out 1 both;
    }
    @keyframes drawBranch {
      from { stroke-dashoffset: ${lineLen}; }
      to { stroke-dashoffset: 0; }
    }
    @keyframes commitPop {
      from { opacity: 0; transform: translateX(-10px); }
      to { opacity: 1; transform: translateX(0); }
    }
    ${rowDelays}
  `;

  const body = `
    ${cardHeaderRow({
      title: hasRealCommits ? 'RECENT COMMITS · COMMIT GẦN ĐÂY' : 'ABOUT · GIỚI THIỆU',
      subtitle: '$ git log --graph --oneline -n 4',
      width,
      theme,
    })}
    <line class="branch" x1="60" y1="${startY}" x2="60" y2="${lineEndY}" stroke="${theme.squares[2]}" stroke-width="3" stroke-linecap="round"/>
    ${rowsMarkup}
  `;

  return {
    name: 'about',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — git log`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 3. STACK CARD — 8 square tiles per row with real brand colors (1280 x 368)
 */
export async function renderStackCard({ config, theme, mode }) {
  const width = 1280;
  const height = 368;
  const isDark = mode === 'dark';
  const items = config.stack.slice(0, 16);
  const cols = 8;
  const padX = 36;
  const gap = 14;
  const tileW = Math.floor((width - padX * 2 - gap * (cols - 1)) / cols);
  const tileH = 120;
  const startY = 82;

  const tiles = items
    .map((tool, i) => {
      const col = i % cols;
      const row = Math.floor(i / cols);
      const x = padX + col * (tileW + gap);
      const y = startY + row * (tileH + gap);
      const brand = getBrandColor(tool.icon, mode, theme.squares[3]);
      const iconX = x + Math.round((tileW - 34) / 2);
      const iconY = y + 29;

      return `
      <g class="tile t${i}">
        <rect x="${x}" y="${y}" width="${tileW}" height="${tileH}" rx="12" fill="${theme.squares[0]}" fill-opacity="${isDark ? '0.78' : '0.72'}" stroke="${theme.border}" stroke-width="1.2"/>
        <rect x="${x + Math.round((tileW - 32) / 2)}" y="${y + 10}" width="32" height="3.5" rx="1.8" fill="${brand}" opacity="0.85"/>
        ${renderIcon(tool.icon, { x: iconX, y: iconY, size: 34, color: brand })}
        <text x="${x + tileW / 2}" y="${y + 98}" font-size="13" font-weight="700" text-anchor="middle" fill="${theme.text}">${escapeXml(tool.name)}</text>
      </g>`;
    })
    .join('');

  const tileDelays = items
    .map((_, i) => `.t${i} { animation-delay: ${(i * 0.055).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    .tile {
      transform-box: fill-box;
      transform-origin: center;
      animation: tileFlip 0.55s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    @keyframes tileFlip {
      0% { opacity: 0; transform: scaleX(0.1) scaleY(0.92); }
      70% { opacity: 1; transform: scaleX(1.03) scaleY(1); }
      100% { opacity: 1; transform: scaleX(1) scaleY(1); }
    }
    ${tileDelays}
  `;

  const body = `
    ${cardHeaderRow({ title: 'STACK · CÔNG NGHỆ', subtitle: `${items.length} tools · 8 per row`, width, theme })}
    ${tiles}
  `;

  return {
    name: 'stack',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — Tech Stack`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 4. STATS CARD — half width (630 x 344)
 */
export async function renderStatsCard({ config, data, theme, mode }) {
  const width = 630;
  const height = 344;
  const warm = theme.warm || theme.squares[4];
  const metrics = [
    { label: 'Commits', value: data.stats.commits },
    { label: 'PRs', value: data.stats.pullRequests },
    { label: 'Issues', value: data.stats.issues },
    { label: 'Stars', value: data.stats.stars },
    { label: 'Repos', value: data.stats.repos },
  ];

  const maxSlots = 10;
  const maxRef = Math.max(25, ...metrics.map((m) => m.value));
  const colW = 92;
  const gap = 22;
  const startX = 41;
  const baseY = 282;
  const blockW = 54;
  const blockH = 14;
  const blockGap = 4;

  const towers = metrics
    .map((m, colIdx) => {
      const cx = startX + colIdx * (colW + gap) + colW / 2;
      const bx = cx - blockW / 2;
      const ratio = Math.log10(m.value + 1) / Math.log10(maxRef + 1);
      const count = m.value <= 0 ? 0 : Math.min(maxSlots, Math.max(1, Math.round(ratio * maxSlots)));

      const bgSlots = [];
      const activeBlocks = [];
      for (let s = 0; s < maxSlots; s++) {
        const by = baseY - (s + 1) * (blockH + blockGap);
        bgSlots.push(
          `<rect x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${theme.squares[0]}" opacity="0.55"/>`
        );
        if (s < count) {
          const t = s / Math.max(1, maxSlots - 1);
          const blockFill =
            t < 0.72
              ? mixColor(theme.squares[2], theme.squares[4], t / 0.72)
              : mixColor(theme.squares[4], warm, (t - 0.72) / 0.28);
          const delay = (colIdx * 0.16 + s * 0.08).toFixed(2);
          activeBlocks.push(
            `<rect x="${bx}" y="${by}" width="${blockW}" height="${blockH}" rx="4" fill="${blockFill}" class="blk" style="animation-delay:${delay}s"/>`
          );
        }
      }

      const numY = baseY - count * (blockH + blockGap) - 10;
      const numDelay = (colIdx * 0.16 + count * 0.08 + 0.08).toFixed(2);

      return `
      <g>
        ${bgSlots.join('')}
        ${activeBlocks.join('')}
        <text x="${cx}" y="${numY}" font-size="16" font-weight="700" text-anchor="middle" fill="${theme.text}" class="num" style="animation-delay:${numDelay}s">${escapeXml(formatNumber(m.value))}</text>
        <text x="${cx}" y="${baseY + 26}" font-size="13" font-weight="700" text-anchor="middle" fill="${theme.secondary}">${escapeXml(m.label)}</text>
      </g>`;
    })
    .join('');

  const css = `
    .blk {
      animation: blockDrop 0.5s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    .num {
      animation: numFade 0.45s ease-out 1 both;
    }
    @keyframes blockDrop {
      from { opacity: 0; transform: translateY(-28px); }
      to { opacity: 1; transform: translateY(0); }
    }
    @keyframes numFade {
      from { opacity: 0; transform: translateY(-6px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;

  const body = `
    ${cardHeaderRow({
      title: 'STATS · THỐNG KÊ',
      subtitle: data.isSample ? '' : 'log scale',
      width,
      theme,
      isSample: data.isSample,
    })}
    ${towers}
  `;

  return {
    name: 'stats',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — GitHub Stats`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 5. LANGUAGES CARD — half width (630 x 344) with authentic harmonious language colors
 */
export async function renderLanguagesCard({ config, data, theme, mode }) {
  const width = 630;
  const height = 344;
  const rawLangs = (data.languages || []).filter((l) => l.size > 0);
  const totalBytes = rawLangs.reduce((acc, l) => acc + l.size, 0) || 1;

  let top = rawLangs.slice(0, 5);
  if (rawLangs.length > 5) {
    const otherSize = rawLangs.slice(4).reduce((acc, l) => acc + l.size, 0);
    top = [...rawLangs.slice(0, 4), { name: 'Other', size: otherSize }];
  }

  const exact = top.map((l) => ({
    name: l.name,
    raw: (l.size / totalBytes) * 100,
    pct: Math.floor((l.size / totalBytes) * 100),
  }));
  let remainder = 100 - exact.reduce((a, b) => a + b.pct, 0);
  const byFrac = [...exact].sort((a, b) => (b.raw - b.pct) - (a.raw - a.pct));
  for (let i = 0; i < remainder && i < byFrac.length; i++) {
    byFrac[i].pct += 1;
  }

  const fallbackPalette = [
    theme.squares[3],
    theme.warm || theme.squares[4],
    theme.squares[2],
    theme.squares[4],
    theme.squares[1],
  ];

  const langColors = exact.map((l, i) =>
    getLanguageColor(l.name, mode, fallbackPalette[i % fallbackPalette.length])
  );

  const cells = [];
  exact.forEach((lang, li) => {
    for (let k = 0; k < lang.pct; k++) {
      cells.push(langColors[li]);
    }
  });
  while (cells.length < 100) cells.push(theme.squares[0]);

  const gX = 38;
  const gY = 82;
  const pitch = 22.6;
  const sq = 18.6;

  const gridRects = cells
    .map((color, idx) => {
      const r = Math.floor(idx / 10);
      const c = idx % 10;
      const x = +(gX + c * pitch).toFixed(1);
      const y = +(gY + r * pitch).toFixed(1);
      const bucket = Math.floor(idx / 5);
      return `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="4.5" fill="${color}" class="sq s${bucket}"/>`;
    })
    .join('');

  const legend = exact
    .map((lang, i) => {
      const y = 104 + i * 50;
      const color = langColors[i];
      return `
      <g class="leg l${i}">
        <rect x="296" y="${y}" width="16" height="16" rx="4.5" fill="${color}"/>
        <text x="324" y="${y + 13}" font-size="15" font-weight="700" fill="${theme.text}">${escapeXml(lang.name)}</text>
        <text x="590" y="${y + 13}" font-size="15" font-weight="700" text-anchor="end" fill="${theme.secondary}">${lang.pct}%</text>
        <rect x="296" y="${y + 25}" width="294" height="6" rx="3" fill="${theme.squares[0]}"/>
        <rect x="296" y="${y + 25}" width="${Math.max(8, Math.round((lang.pct / 100) * 294))}" height="6" rx="3" fill="${color}"/>
      </g>`;
    })
    .join('');

  const bucketCss = Array.from(
    { length: 20 },
    (_, i) => `.s${i} { animation-delay: ${(i * 0.045).toFixed(2)}s; }`
  ).join('\n');
  const legCss = exact
    .map((_, i) => `.l${i} { animation-delay: ${(0.2 + i * 0.12).toFixed(2)}s; }`)
    .join('\n');

  const css = `
    .sq {
      transform-box: fill-box;
      transform-origin: center;
      animation: sqFill 0.45s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    .leg {
      animation: legFade 0.5s ease-out 1 both;
    }
    @keyframes sqFill {
      from { opacity: 0; transform: scale(0.35); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes legFade {
      from { opacity: 0; transform: translateX(8px); }
      to { opacity: 1; transform: translateX(0); }
    }
    ${bucketCss}
    ${legCss}
  `;

  const body = `
    ${cardHeaderRow({
      title: 'LANGUAGES · NGÔN NGỮ',
      subtitle: data.isSample ? '' : '1 sq = 1%',
      width,
      theme,
      isSample: data.isSample,
    })}
    ${gridRects}
    ${legend}
  `;

  return {
    name: 'languages',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — Top Languages`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 6. STREAK CARD — full width (1280 x 316)
 */
export async function renderStreakCard({ config, data, theme, mode }) {
  const width = 1280;
  const height = 316;
  const isDark = mode === 'dark';
  const warm = theme.warm || theme.squares[4];
  const { total, weeks, streaks } = data.contributions;
  const longestStart = streaks.longest.start;
  const longestEnd = streaks.longest.end;

  const allCounts = weeks.flat().map((d) => d.contributionCount);
  const maxDay = Math.max(4, ...allCounts);

  const gX = 60;
  const gY = 104;
  const pitch = 14;
  const sq = 11.4;

  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthLabels = [];
  let lastMonth = -1;

  const normalRects = [];
  const streakRects = [];
  let streakStep = 0;

  weeks.forEach((week, wIdx) => {
    const firstDay = week[0];
    if (firstDay?.date) {
      const m = Number(firstDay.date.slice(5, 7)) - 1;
      if (m !== lastMonth && wIdx < weeks.length - 1) {
        monthLabels.push(
          `<text x="${gX + wIdx * pitch}" y="${gY - 10}" font-size="11" font-weight="400" fill="${theme.secondary}">${months[m]}</text>`
        );
        lastMonth = m;
      }
    }

    const weekBucket = Math.min(17, Math.floor((wIdx / Math.max(1, weeks.length)) * 18));

    week.forEach((day) => {
      const x = +(gX + wIdx * pitch).toFixed(1);
      const y = +(gY + day.weekday * pitch).toFixed(1);
      const c = day.contributionCount;
      let lvl = 0;
      if (c > 0) {
        const r = c / maxDay;
        lvl = r > 0.72 ? 4 : r > 0.45 ? 3 : r > 0.2 ? 2 : 1;
      }

      const inLongest =
        longestStart &&
        longestEnd &&
        day.date >= longestStart &&
        day.date <= longestEnd &&
        c > 0;

      if (inLongest) {
        const delay = (1.6 + streakStep * 0.14).toFixed(2);
        streakStep += 1;
        normalRects.push(
          `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.8" fill="${theme.squares[Math.max(1, lvl)]}" class="yr w${weekBucket}"/>`
        );
        streakRects.push(
          `<rect x="${x - 0.8}" y="${y - 0.8}" width="${(sq + 1.6).toFixed(1)}" height="${(sq + 1.6).toFixed(1)}" rx="3.2" fill="${warm}" stroke="${theme.text}" stroke-opacity="0.45" stroke-width="1" class="st" style="animation-delay:${delay}s"/>`
        );
      } else {
        normalRects.push(
          `<rect x="${x}" y="${y}" width="${sq}" height="${sq}" rx="2.8" fill="${theme.squares[lvl]}" class="yr w${weekBucket}"/>`
        );
      }
    });
  });

  const dayLabels = [
    { label: 'Mon', row: 1 },
    { label: 'Wed', row: 3 },
    { label: 'Fri', row: 5 },
  ]
    .map(
      (d) =>
        `<text x="${gX - 8}" y="${gY + d.row * pitch + 9}" font-size="10" text-anchor="end" fill="${theme.secondary}">${d.label}</text>`
    )
    .join('');

  const legendSquares = theme.squares
    .map((c, i) => `<rect x="${104 + i * 16}" y="226" width="12" height="12" rx="2.8" fill="${c}"/>`)
    .join('');

  const firstIso = weeks[0]?.[0]?.date;
  const lastWeek = weeks[weeks.length - 1];
  const lastIso = lastWeek?.[lastWeek.length - 1]?.date;

  const totalRange = firstIso && lastIso ? `${formatShortDate(firstIso)} – ${formatShortDate(lastIso)}` : 'Past 12 months';
  const curRange =
    streaks.current.count > 0
      ? `${formatShortDate(streaks.current.start)} – ${formatShortDate(streaks.current.end)}`
      : 'No active streak';
  const longRange =
    streaks.longest.count > 0
      ? `${formatShortDate(streaks.longest.start)} – ${formatShortDate(streaks.longest.end)}`
      : '—';

  const statCards = [
    {
      title: 'TOTAL CONTRIBUTIONS',
      value: formatNumber(total),
      sub: totalRange,
      highlight: false,
      y: 78,
    },
    {
      title: 'CURRENT STREAK',
      value: `${streaks.current.count} ${streaks.current.count === 1 ? 'day' : 'days'}`,
      sub: curRange,
      highlight: false,
      y: 150,
    },
    {
      title: 'LONGEST STREAK',
      value: `${streaks.longest.count} ${streaks.longest.count === 1 ? 'day' : 'days'}`,
      sub: longRange,
      highlight: true,
      y: 222,
    },
  ]
    .map(
      (s, i) => `
      <g class="sc sc${i}">
        <rect x="842" y="${s.y}" width="402" height="62" rx="12" fill="${s.highlight ? (theme.warmSoft || theme.squares[0]) : theme.squares[0]}" fill-opacity="${isDark ? '0.85' : '0.8'}" stroke="${s.highlight ? warm : theme.border}" stroke-opacity="${s.highlight ? '0.75' : '1'}" stroke-width="${s.highlight ? '1.5' : '1.2'}"/>
        <rect x="856" y="${s.y + 15}" width="7" height="32" rx="3" fill="${s.highlight ? warm : theme.squares[3]}"/>
        <text x="876" y="${s.y + 25}" font-size="11" font-weight="700" letter-spacing="1.2" fill="${theme.secondary}">${s.title}</text>
        <text x="876" y="${s.y + 47}" font-size="12" font-weight="400" fill="${theme.secondary}">${escapeXml(s.sub)}</text>
        <text x="1226" y="${s.y + 39}" font-size="22" font-weight="700" text-anchor="end" fill="${s.highlight ? (isDark ? warm : '#A16025') : theme.text}">${escapeXml(s.value)}</text>
      </g>`
    )
    .join('');

  const weekCss = Array.from(
    { length: 18 },
    (_, i) => `.w${i} { animation-delay: ${(i * 0.05).toFixed(2)}s; }`
  ).join('\n');

  const css = `
    .yr {
      transform-box: fill-box;
      transform-origin: center;
      animation: yrPop 0.45s ease-out 1 both;
    }
    .st {
      transform-box: fill-box;
      transform-origin: center;
      animation: streakLit 0.55s cubic-bezier(0.22, 1, 0.36, 1) 1 both;
    }
    .sc {
      animation: scIn 0.5s ease-out 1 both;
    }
    .sc0 { animation-delay: 0.25s; }
    .sc1 { animation-delay: 0.45s; }
    .sc2 { animation-delay: 0.65s; }
    @keyframes yrPop {
      from { opacity: 0; transform: scale(0.4); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes streakLit {
      0% { opacity: 0; transform: scale(0.5); }
      65% { opacity: 1; transform: scale(1.22); }
      100% { opacity: 1; transform: scale(1); }
    }
    @keyframes scIn {
      from { opacity: 0; transform: translateX(10px); }
      to { opacity: 1; transform: translateX(0); }
    }
    ${weekCss}
  `;

  const body = `
    ${cardHeaderRow({
      title: 'CONTRIBUTIONS & STREAK · ĐÓNG GÓP & CHUỖI NGÀY',
      subtitle: data.isSample ? '' : 'full year graph',
      width,
      theme,
      isSample: data.isSample,
    })}
    ${monthLabels.join('')}
    ${dayLabels}
    <g>${normalRects.join('')}</g>
    <g>${streakRects.join('')}</g>
    <text x="60" y="236" font-size="11" fill="${theme.secondary}">Less</text>
    ${legendSquares}
    <text x="192" y="236" font-size="11" fill="${theme.secondary}">More</text>
    <rect x="60" y="256" width="12" height="12" rx="3" fill="${warm}" stroke="${theme.text}" stroke-opacity="0.35" stroke-width="1"/>
    <text x="80" y="266" font-size="12" fill="${theme.secondary}">Longest streak highlighted day by day</text>
    ${statCards}
  `;

  return {
    name: 'streak',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — Contribution Streak`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 7a. PROJECTS HEADING CARD (1280 x 84)
 */
export async function renderProjectsHeadingCard({ config, theme, mode }) {
  const width = 1280;
  const height = 84;
  const warm = theme.warm || theme.squares[4];
  const bars = Array.from({ length: 10 }, (_, i) => {
    const shade = mixColor(theme.squares[2], i > 6 ? warm : theme.squares[4], i / 9);
    return `<rect x="${316 + i * 18}" y="35" width="13" height="13" rx="3.5" fill="${shade}" class="pb" style="animation-delay:${(i * 0.06).toFixed(2)}s"/>`;
  }).join('');

  const css = `
    .pb {
      transform-box: fill-box;
      transform-origin: center;
      animation: pbPop 0.45s ease-out 1 both;
    }
    @keyframes pbPop {
      from { opacity: 0; transform: scale(0.35); }
      to { opacity: 1; transform: scale(1); }
    }
  `;

  const body = `
    <rect x="36" y="34" width="14" height="14" rx="4" fill="${theme.squares[3]}"/>
    <rect x="45" y="43" width="7" height="7" rx="2" fill="${warm}"/>
    <text x="64" y="47" font-size="18" font-weight="700" letter-spacing="1.8" fill="${theme.text}">PROJECTS · DỰ ÁN</text>
    ${bars}
    <text x="${width - 36}" y="47" font-size="13" font-weight="400" text-anchor="end" fill="${theme.secondary}">${config.projects.length} repos · click / nhấn vào card để mở</text>
  `;

  return {
    name: 'projects-heading',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — Projects`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 7b. INDIVIDUAL PROJECT CARD — half width (630 x 212)
 */
export async function renderProjectCard({ project, index, theme, mode }) {
  const width = 630;
  const height = 212;
  const warm = theme.warm || theme.squares[4];
  const langColor = getLanguageColor(project.language, mode, theme.squares[3]);
  const descLines = wrapText(project.description, 52, 2);

  const accentStrip = [theme.squares[1], theme.squares[2], theme.squares[3], warm]
    .map(
      (c, k) =>
        `<rect x="${width - 104 + k * 17}" y="28" width="12" height="12" rx="3.5" fill="${c}" class="sq" style="animation-delay:${(0.1 + k * 0.1).toFixed(2)}s"/>`
    )
    .join('');

  let tagCursorX = width - 32;
  const tagNodes = [...(project.tags || []).slice(0, 3)].reverse().map((tag, ti) => {
    const label = `#${tag}`;
    const pillW = Math.max(54, label.length * 8.2 + 20);
    tagCursorX -= pillW;
    const x = tagCursorX;
    tagCursorX -= 8;
    const delay = (0.45 + ti * 0.12).toFixed(2);
    return `
      <g class="tag" style="animation-delay:${delay}s">
        <rect x="${x}" y="152" width="${pillW}" height="28" rx="7" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.1"/>
        <text x="${x + pillW / 2}" y="170" font-size="12" font-weight="700" text-anchor="middle" fill="${theme.secondary}">${escapeXml(label)}</text>
      </g>`;
  });

  const css = `
    .sq, .tag, .content {
      transform-box: fill-box;
      transform-origin: center;
    }
    .sq { animation: pPop 0.45s ease-out 1 both; }
    .content { animation: pSlide 0.55s ease-out 1 both; animation-delay: ${(index * 0.08).toFixed(2)}s; }
    .tag { animation: pPop 0.45s ease-out 1 both; }
    @keyframes pPop {
      from { opacity: 0; transform: scale(0.45); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes pSlide {
      from { opacity: 0; transform: translateY(8px); }
      to { opacity: 1; transform: translateY(0); }
    }
  `;

  const body = `
    ${accentStrip}
    <g class="content">
      <rect x="32" y="26" width="16" height="16" rx="4.5" fill="${langColor}"/>
      <text x="58" y="40" font-size="20" font-weight="700" fill="${theme.text}">${escapeXml(project.name)}</text>
      <line x1="32" y1="58" x2="${width - 32}" y2="58" stroke="${theme.border}" stroke-width="1.1" stroke-opacity="0.85"/>

      <text x="32" y="92" font-size="15" font-weight="400" fill="${theme.secondary}">${escapeXml(descLines[0] || '')}</text>
      ${descLines[1] ? `<text x="32" y="116" font-size="15" font-weight="400" fill="${theme.secondary}">${escapeXml(descLines[1])}</text>` : ''}

      <rect x="32" y="159" width="13" height="13" rx="4" fill="${langColor}"/>
      <text x="54" y="170" font-size="14" font-weight="700" fill="${theme.text}">${escapeXml(project.language)}</text>
    </g>
    ${tagNodes.join('')}
  `;

  return {
    name: `project-${index + 1}`,
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${project.name} — ${project.description}`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 8. LINK BUTTON CARD — quarter width (300 x 92)
 */
export async function renderLinkCard({ link, index, theme, mode }) {
  const width = 300;
  const height = 92;
  const warm = theme.warm || theme.squares[4];
  const brand = getBrandColor(link.icon, mode, theme.squares[3]);

  const miniSquares = Array.from({ length: 8 }, (_, k) => {
    const shade = mixColor(brand, k > 5 ? warm : theme.squares[3], k / 7);
    return `<rect x="${20 + k * 14}" y="72" width="10" height="5.5" rx="2.5" fill="${shade}" opacity="0.85" class="lb" style="animation-delay:${(0.15 + index * 0.1 + k * 0.06).toFixed(2)}s"/>`;
  }).join('');

  const css = `
    .badge {
      transform-box: fill-box;
      transform-origin: center;
      animation: lPop 0.5s ease-out 1 both;
      animation-delay: ${(index * 0.08).toFixed(2)}s;
    }
    .lb {
      transform-box: fill-box;
      transform-origin: center;
      animation: lPop 0.4s ease-out 1 both;
    }
    @keyframes lPop {
      from { opacity: 0; transform: scale(0.45); }
      to { opacity: 1; transform: scale(1); }
    }
  `;

  const body = `
    <g class="badge">
      <rect x="20" y="16" width="44" height="44" rx="12" fill="${theme.squares[0]}" stroke="${theme.border}" stroke-width="1.2"/>
      ${renderIcon(link.icon, { x: 30, y: 26, size: 24, color: brand })}
    </g>
    <text x="78" y="36" font-size="16" font-weight="700" fill="${theme.text}">${escapeXml(link.label)}</text>
    <text x="78" y="56" font-size="${link.handle.length > 20 ? '10.5' : '12'}" font-weight="400" fill="${theme.secondary}">${escapeXml(link.handle)}</text>
    ${miniSquares}
  `;

  return {
    name: `link-${index + 1}`,
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${link.label} — ${link.handle}`,
      css,
      body,
      theme,
      mode,
    }),
  };
}

/**
 * 9. FOOTER CARD (1280 x 104)
 */
export async function renderFooterCard({ config, theme, mode }) {
  const width = 1280;
  const height = 104;
  const warm = theme.warm || theme.squares[4];
  const count = 24;
  const barX = 368;
  const barY = 42;
  const pitch = 23;

  const barBg = Array.from(
    { length: count },
    (_, i) =>
      `<rect x="${barX + i * pitch}" y="${barY}" width="18" height="18" rx="4.5" fill="${theme.squares[0]}"/>`
  ).join('');

  const barFill = Array.from({ length: count }, (_, i) => {
    const t = i / (count - 1);
    const fill =
      t < 0.7
        ? mixColor(theme.squares[2], theme.squares[4], t / 0.7)
        : mixColor(theme.squares[4], warm, (t - 0.7) / 0.3);
    const delay = (0.15 + i * 0.045).toFixed(2);
    return `<rect x="${barX + i * pitch}" y="${barY}" width="18" height="18" rx="4.5" fill="${fill}" class="fb" style="animation-delay:${delay}s"/>`;
  }).join('');

  const css = `
    .fb {
      transform-box: fill-box;
      transform-origin: center;
      animation: barFill 0.4s ease-out 1 both;
    }
    .done {
      animation: doneReveal 0.45s ease-out 1 both;
      animation-delay: ${(0.15 + count * 0.045 + 0.08).toFixed(2)}s;
    }
    @keyframes barFill {
      from { opacity: 0; transform: scale(0.35); }
      to { opacity: 1; transform: scale(1); }
    }
    @keyframes doneReveal {
      from { opacity: 0; transform: translateX(-8px); }
      to { opacity: 1; transform: translateX(0); }
    }
  `;

  const body = `
    <rect x="36" y="45" width="12" height="12" rx="3.5" fill="${theme.squares[3]}"/>
    <text x="58" y="56" font-size="16" font-weight="700" fill="${theme.text}">$ git push origin main</text>
    ${barBg}
    ${barFill}
    <g class="done">
      <rect x="954" y="45" width="12" height="12" rx="3.5" fill="${warm}"/>
      <text x="976" y="56" font-size="16" font-weight="700" fill="${theme.secondary}">Everything up-to-date</text>
    </g>
  `;

  return {
    name: 'footer',
    width,
    height,
    svg: await wrapSvg({
      width,
      height,
      title: `${config.headerName} — git push origin main`,
      css,
      body,
      theme,
      mode,
    }),
  };
}
