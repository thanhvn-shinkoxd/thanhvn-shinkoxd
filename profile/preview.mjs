import http from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, '..');
const PORT = Number(process.env.PORT || 4173);

function renderStackHtml(config, mode) {
  const projects = config.projects.slice(0, 4);
  const links = config.links.slice(0, 4);
  const card = (name, alt, cls = 'full') =>
    `<img class="${cls}" src="/profile/cards/${name}-${mode}.svg" alt="${alt.replaceAll('"', '&quot;')}" />`;
  const linked = (name, alt, href, cls) =>
    `<a href="${href}" target="_blank" rel="noopener noreferrer" class="${cls}-link">${card(name, alt, cls)}</a>`;

  return `
    <div class="readme-sheet ${mode}">
      <div class="sheet-bar">
        <span class="dot"></span>
        <span>${config.username} / README.md — <strong>${mode.toUpperCase()}</strong> (896px GitHub width)</span>
      </div>
      <div class="stack">
        ${card('header', `${config.headerName} header`)}
        ${card('about', 'About git log')}
        ${card('stack', 'Tech stack')}
        <div class="row pair">
          ${card('stats', 'GitHub stats', 'half')}
          ${card('languages', 'Top languages', 'half')}
        </div>
        ${card('streak', 'Contribution streak')}
        ${card('projects-heading', 'Projects heading')}
        <div class="row pair">
          ${linked('project-1', projects[0].name, projects[0].url, 'half')}
          ${linked('project-2', projects[1].name, projects[1].url, 'half')}
        </div>
        <div class="row pair">
          ${linked('project-3', projects[2].name, projects[2].url, 'half')}
          ${linked('project-4', projects[3].name, projects[3].url, 'half')}
        </div>
        <div class="row quad">
          ${links.map((l, i) => linked(`link-${i + 1}`, l.label, l.url, 'quarter')).join('')}
        </div>
        ${card('footer', 'Footer')}
      </div>
    </div>
  `;
}

function buildPage(config) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>${config.headerName} — GitHub Profile README Preview</title>
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0;
      font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
      background: #0b0f19;
      color: #f1f5f9;
      padding: 24px 16px 64px;
    }
    .toolbar {
      max-width: 1840px;
      margin: 0 auto 24px;
      display: flex;
      flex-wrap: wrap;
      align-items: center;
      justify-content: space-between;
      gap: 12px;
      padding: 12px 18px;
      background: #131b2c;
      border: 1px solid #243049;
      border-radius: 12px;
    }
    .toolbar h1 {
      margin: 0;
      font-size: 14px;
      letter-spacing: 0.04em;
    }
    .controls {
      display: flex;
      gap: 8px;
    }
    button {
      font-family: inherit;
      font-size: 12px;
      font-weight: 700;
      padding: 7px 14px;
      border-radius: 8px;
      border: 1px solid #2f3e5c;
      background: #1b253b;
      color: #f1f5f9;
      cursor: pointer;
    }
    button.active {
      background: #5588CC;
      border-color: #5588CC;
      color: #fff;
    }
    .viewport {
      display: flex;
      flex-wrap: wrap;
      justify-content: center;
      gap: 28px;
      max-width: 1860px;
      margin: 0 auto;
    }
    .readme-sheet {
      width: 100%;
      max-width: 896px;
      border-radius: 12px;
      padding: 24px;
      border: 1px solid;
    }
    .readme-sheet.light {
      background: #ffffff;
      border-color: #d0d7de;
      color: #1f2328;
    }
    .readme-sheet.dark {
      background: #0d1117;
      border-color: #30363d;
      color: #e6edf3;
    }
    .sheet-bar {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 12px;
      opacity: 0.78;
      margin-bottom: 16px;
      padding-bottom: 10px;
      border-bottom: 1px solid rgba(128, 128, 128, 0.25);
    }
    .dot {
      width: 10px;
      height: 10px;
      border-radius: 3px;
      background: #5588CC;
      display: inline-block;
    }
    .stack {
      display: flex;
      flex-direction: column;
      gap: 10px;
    }
    .stack img.full {
      width: 100%;
      display: block;
    }
    .row {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
      gap: 2%;
    }
    .row.pair > img.half,
    .row.pair > a.half-link {
      width: 49%;
      display: block;
    }
    .row.pair > a.half-link img {
      width: 100%;
      display: block;
    }
    .row.quad > a.quarter-link {
      width: 23.5%;
      display: block;
    }
    .row.quad > a.quarter-link img {
      width: 100%;
      display: block;
    }
    body[data-view="light"] .readme-sheet.dark { display: none; }
    body[data-view="dark"] .readme-sheet.light { display: none; }
  </style>
</head>
<body data-view="both">
  <div class="toolbar">
    <h1>${config.headerName} · GitHub Profile README Preview (896px GitHub width)</h1>
    <div class="controls">
      <button data-set="both" class="active">Light + Dark</button>
      <button data-set="light">Light Only</button>
      <button data-set="dark">Dark Only</button>
    </div>
  </div>
  <div class="viewport">
    ${renderStackHtml(config, 'light')}
    ${renderStackHtml(config, 'dark')}
  </div>
  <script>
    const buttons = document.querySelectorAll('button[data-set]');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        document.body.dataset.view = btn.dataset.set;
        buttons.forEach((b) => b.classList.toggle('active', b === btn));
      });
    });
  </script>
</body>
</html>`;
}

const server = http.createServer(async (req, res) => {
  try {
    const urlPath = (req.url || '/').split('?')[0];
    if (urlPath === '/' || urlPath === '/index.html') {
      const config = JSON.parse(
        await readFile(path.join(ROOT_DIR, 'profile', 'config.json'), 'utf8')
      );
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
      res.end(buildPage(config));
      return;
    }

    if (urlPath.startsWith('/profile/cards/') && urlPath.endsWith('.svg')) {
      const safeName = path.basename(urlPath);
      const svgPath = path.join(ROOT_DIR, 'profile', 'cards', safeName);
      const svg = await readFile(svgPath, 'utf8');
      res.writeHead(200, {
        'Content-Type': 'image/svg+xml; charset=utf-8',
        'Cache-Control': 'no-cache',
      });
      res.end(svg);
      return;
    }

    res.writeHead(404, { 'Content-Type': 'text/plain' });
    res.end('Not found');
  } catch (err) {
    res.writeHead(500, { 'Content-Type': 'text/plain' });
    res.end(String(err));
  }
});

server.listen(PORT, '127.0.0.1', () => {
  console.log(`Preview server running at http://127.0.0.1:${PORT}`);
});
