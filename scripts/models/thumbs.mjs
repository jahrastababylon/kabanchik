// Renders card/map thumbnails (512px WebP, transparent) for every model in app/models/manifest.json
// with the app's own renderer (app/creature3d.js), plus a contact sheet for review.
// Env: OUT_DIR (default app/models), CHROME (path to Chrome/Chromium; default: Playwright's or the system Chrome).
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const APP = path.join(DIR, '..', '..', 'app');
const OUT = process.env.OUT_DIR || path.join(APP, 'models');
const SHEET = process.env.SHEET || path.join(DIR, '.raw', 'sheet.png');
const TYPES = { '.js': 'text/javascript', '.json': 'application/json', '.glb': 'model/gltf-binary', '.webp': 'image/webp', '.png': 'image/png', '.html': 'text/html' };
const srv = http.createServer(async (q, r) => {
  const u = decodeURIComponent(new URL(q.url, 'http://x').pathname);
  if (u === '/__t.html') { r.writeHead(200, { 'content-type': 'text/html' }); return r.end('<!doctype html><body style="margin:0;background:transparent"><script src="/creature3d.js"></script>'); }
  const f = u.startsWith('/models/') ? path.join(OUT, u.slice(8)) : path.join(APP, u);
  try { const b = await fs.readFile(f); r.writeHead(200, { 'content-type': TYPES[path.extname(f)] || 'application/octet-stream' }); r.end(b); }
  catch { r.writeHead(404); r.end(); }
}).listen(0);
const base = `http://127.0.0.1:${srv.address().port}`;
const browser = await chromium.launch({ executablePath: process.env.CHROME || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 600, height: 600 } });
page.on('console', m => m.type() === 'error' && console.log('  page:', m.text()));
await page.goto(base + '/__t.html');
const ids = await page.evaluate(async () => Object.keys(await C3D.ready));
const manFile = path.join(OUT, 'manifest.json'), man = JSON.parse(await fs.readFile(manFile, 'utf8'));
for (const id of ids) {
  const url = await page.evaluate(id => C3D.snapshot(id, { size: 512, type: 'image/webp' }).catch(e => 'ERR ' + e.message), id);
  if (!url.startsWith('data:image/webp')) { console.log(`✗ ${id}: ${url.slice(0, 120)}`); continue; }
  await fs.writeFile(path.join(OUT, id + '.webp'), Buffer.from(url.split(',')[1], 'base64'));
  man.models[id].thumb = id + '.webp'; console.log(`✓ ${id}.webp`);
}
await fs.writeFile(manFile, JSON.stringify(man, null, 1) + '\n');
// contact sheet
await page.setViewportSize({ width: 1200, height: 900 });
await page.setContent(`<body style="margin:0;font:600 16px system-ui;background:#F4EFE3"><div style="display:grid;grid-template-columns:repeat(4,1fr);gap:12px;padding:16px">${
  ids.map(id => `<div style="background:#fff;border-radius:16px;padding:8px;text-align:center"><img src="${base}/models/${id}.webp?${Date.now()}" style="width:100%;aspect-ratio:1;object-fit:contain"><div>${id}</div></div>`).join('')}</div>`);
await page.waitForTimeout(500);
await fs.mkdir(path.dirname(SHEET), { recursive: true });
await page.screenshot({ path: SHEET, fullPage: true });
console.log('sheet:', SHEET);
await browser.close(); srv.close();
