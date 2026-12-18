// Turns raw Meshy GLBs (scripts/models/.raw) into app-ready files in app/models/:
//   meshopt geometry + WebP textures ≤1024 px, clip names mapped to roles, manifest.json.
// Thumbnails are rendered afterwards by thumbs.mjs with the app's own 3D renderer.
import fs from 'node:fs/promises';
import path from 'node:path';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RAW = process.env.RAW_DIR || path.join(DIR, '.raw'), STATE = process.env.STATE_DIR || path.join(DIR, 'state');
const OUT = process.env.OUT_DIR || path.join(DIR, '..', '..', 'app', 'models');
const CLI = process.env.GLTF_CLI || 'npx --yes @gltf-transform/cli@4.1.1';
await fs.mkdir(OUT, { recursive: true });
const manFile = path.join(OUT, 'manifest.json');
let man = { models: {} }; try { man = JSON.parse(await fs.readFile(manFile, 'utf8')); } catch {}

const glbJson = async f => { const b = await fs.readFile(f), n = b.readUInt32LE(12); return JSON.parse(b.subarray(20, 20 + n).toString('utf8')); };
function optimize(src, dst) {
  const [cmd, ...pre] = CLI.split(' ');
  execFileSync(cmd, [...pre, 'optimize', src, dst, '--compress', 'meshopt', '--texture-compress', 'webp', '--texture-size', '1024',
    '--simplify', 'false', '--instance', 'false', '--join', 'false'], { stdio: 'inherit' });
}

const raws = (await fs.readdir(RAW).catch(() => [])).filter(f => /^[a-z_]+\.glb$/.test(f));
const only = (process.env.SPECIES || 'all').trim();
for (const f of raws) {
  const id = f.replace('.glb', '');
  if (only !== 'all' && !only.split(/[\s,]+/).includes(id)) continue;
  let st = {}; try { st = JSON.parse(await fs.readFile(path.join(STATE, id + '.json'), 'utf8')); } catch {}
  console.log('▶ ' + id);
  optimize(path.join(RAW, f), path.join(OUT, f));
  const entry = { glb: f, rig: !!st.rig, clips: {} };
  let anims = (await glbJson(path.join(OUT, f))).animations || [];
  try {
    await fs.access(path.join(RAW, id + '.anim.glb'));
    optimize(path.join(RAW, id + '.anim.glb'), path.join(OUT, id + '.anim.glb'));
    entry.anim = id + '.anim.glb'; anims = (await glbJson(path.join(OUT, id + '.anim.glb'))).animations || [];
  } catch {}
  // roles were requested in this order (idle, alt, walk, run); Meshy keeps the order in the file
  const names = anims.map((a, i) => a.name || 'clip' + i);
  (st.roles || []).forEach((r, i) => { if (names[i]) entry.clips[r] = names[i]; });
  if (!entry.clips.idle && names[0]) entry.clips.idle = names[0];
  entry.size = (await fs.stat(path.join(OUT, f))).size;
  entry.v = Date.now().toString(36);
  const old = man.models[id] || {};
  man.models[id] = { ...entry, thumb: old.thumb };
  console.log(`   ${(entry.size / 1e6).toFixed(2)} MB, clips: ${JSON.stringify(entry.clips)}`);
}
man.updated = new Date().toISOString();
await fs.writeFile(manFile, JSON.stringify(man, null, 1) + '\n');
console.log('manifest:', Object.keys(man.models).join(', ') || '(empty)');
