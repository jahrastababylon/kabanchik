// Generates Wildsy creature models with the Meshy API:
//   text-to-3D (textured, remeshed) → auto-rig (quadruped) → library animations (idle, alt, walk, run)
// Writes raw GLBs to scripts/models/.raw/ and progress to scripts/models/state/<id>.json,
// so a re-run continues where it stopped instead of paying again.
// Env: MESHY_API_KEY (required), SPECIES ("all" or "fox,boar"), FORCE ("1" = start the species from scratch),
//      STAGE ("all" | "model" = only make meshes, stop before rigging).
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const DIR = path.dirname(fileURLToPath(import.meta.url));
const RAW = path.join(DIR, '.raw'), STATE = path.join(DIR, 'state');
const API = process.env.MESHY_BASE || 'https://api.meshy.ai/openapi/v2';
const KEY = process.env.MESHY_API_KEY;
if (!KEY) { console.error('MESHY_API_KEY is not set (Settings → Secrets and variables → Actions).'); process.exit(1); }
const CFG = JSON.parse(await fs.readFile(path.join(DIR, 'species.json'), 'utf8'));
const want = (process.env.SPECIES || 'all').trim();
const LIST = want === 'all' ? Object.keys(CFG.species) : want.split(/[\s,]+/).filter(Boolean);
const FORCE = process.env.FORCE === '1', STAGE = process.env.STAGE || 'all';
await fs.mkdir(RAW, { recursive: true }); await fs.mkdir(STATE, { recursive: true });

const sleep = ms => new Promise(r => setTimeout(r, ms));
async function api(method, p, body) {
  for (let attempt = 0; ; attempt++) {
    const r = await fetch(API + p, { method, headers: { Authorization: 'Bearer ' + KEY, 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined });
    const t = await r.text(); let j; try { j = JSON.parse(t); } catch { j = { raw: t }; }
    if ((r.status === 429 || r.status >= 500) && attempt < 5) { await sleep(5000 * (attempt + 1)); continue; }
    if (!r.ok) { const e = new Error(`${method} ${p} → ${r.status}: ${t.slice(0, 500)}`); e.status = r.status; throw e; }
    return j;
  }
}
// Find a field anywhere in a task object (Meshy nests outputs differently per task type).
function find(o, key) {
  if (!o || typeof o !== 'object') return null;
  if (o[key] != null) return o[key];
  for (const v of Object.values(o)) { const f = find(v, key); if (f != null) return f; }
  return null;
}
const taskId = j => (typeof j.result === 'string' ? j.result : null) || j.id || j.task_id || find(j, 'task_id');
async function getTask(id, kind) {
  try { return await api('GET', '/tasks/' + id); }
  catch (e) { if (e.status !== 404) throw e; return api('GET', `/${kind}/${id}`); }
}
async function wait(id, kind, label) {
  let last = -1;
  for (let i = 0; i < 180; i++) {
    const t = await getTask(id, kind);
    const st = String(t.status || '').toUpperCase(), pr = t.progress ?? 0;
    if (pr !== last) { console.log(`   ${label}: ${st} ${pr}%`); last = pr; }
    if (st === 'SUCCEEDED') return t;
    if (['FAILED', 'CANCELED', 'CANCELLED', 'EXPIRED'].includes(st)) throw new Error(`${label} ${st}: ${JSON.stringify(t.task_error || t).slice(0, 400)}`);
    await sleep(10000);
  }
  throw new Error(label + ': timed out');
}
async function download(url, file) {
  const r = await fetch(url); if (!r.ok) throw new Error(`download ${r.status} ${url.slice(0, 80)}`);
  await fs.writeFile(file, Buffer.from(await r.arrayBuffer()));
  console.log(`   saved ${path.basename(file)} (${((await fs.stat(file)).size / 1e6).toFixed(1)} MB)`);
}
const glbUrl = t => find(t, 'glb') || find(t, 'model_url');
// A GLB with at least one mesh? (the animation file may carry only the armature)
async function hasMesh(file) {
  const b = await fs.readFile(file), len = b.readUInt32LE(12), json = JSON.parse(b.subarray(20, 20 + len).toString('utf8'));
  return (json.meshes || []).length > 0;
}

async function model(id, sp, st) {
  if (st.model) return;
  const prompt = [sp.prompt, sp.pose || (sp.rig === 'quadruped' ? CFG.quad : ''), CFG.style].join(' ').replace(/\s+/g, ' ').slice(0, 600);
  const common = { prompt, ai_model: 'latest', should_remesh: true, topology: 'triangle', target_polycount: 14000, enable_pbr: false };
  let tid;
  try {
    // one-call textured generation (current API)
    tid = taskId(await api('POST', '/text-to-3d', { ...common, should_texture: true, texture_prompt: sp.prompt.slice(0, 600) }));
    await wait(tid, 'text-to-3d', id + ' model');
  } catch (e) {
    if (e.status !== 400) throw e;
    console.log('   one-call request refused, using preview → refine'); // older accounts / API versions
    const pv = taskId(await api('POST', '/text-to-3d', { ...common, mode: 'preview' }));
    await wait(pv, 'text-to-3d', id + ' preview');
    tid = taskId(await api('POST', '/text-to-3d', { mode: 'refine', preview_task_id: pv, texture_prompt: sp.prompt.slice(0, 600), enable_pbr: false }));
    await wait(tid, 'text-to-3d', id + ' refine');
  }
  st.model = tid;
}

async function run(id) {
  const sp = CFG.species[id]; if (!sp) { console.log(`?? unknown species ${id}`); return false; }
  const sf = path.join(STATE, id + '.json');
  let st = {}; try { st = JSON.parse(await fs.readFile(sf, 'utf8')); } catch {}
  if (FORCE) st = {};
  if (st.done && !FORCE) { console.log(`✓ ${id}: already done (FORCE=1 to regenerate)`); return true; }
  const save = () => fs.writeFile(sf, JSON.stringify(st, null, 2) + '\n');
  console.log(`▶ ${id}`);
  await model(id, sp, st); await save();
  const mt = await getTask(st.model, 'text-to-3d');
  const thumb = find(mt, 'thumbnail_url'); if (thumb) await download(thumb, path.join(RAW, id + '.meshy.png')).catch(() => {});
  if (sp.rig !== 'quadruped' || STAGE === 'model') {
    await download(glbUrl(mt), path.join(RAW, id + '.glb'));
    st.done = sp.rig !== 'quadruped'; st.clips = {}; await save(); return true;
  }
  if (!st.rig) {
    try { st.rig = taskId(await api('POST', '/rigging', { input_task_id: st.model, animation_type: 'quadruped', height_meters: sp.height || 0 })); }
    catch (e) { throw new Error('rigging request: ' + e.message); }
    await save();
  }
  let rt;
  try { rt = await wait(st.rig, 'rigging', id + ' rig'); }
  catch (e) {
    // not riggable → keep the static model, the app animates it procedurally
    console.log(`   ⚠ ${e.message.slice(0, 200)} → using the static model`);
    await download(glbUrl(mt), path.join(RAW, id + '.glb')); st.rig = null; st.done = true; st.clips = {}; st.note = 'not riggable'; await save(); return true;
  }
  const roles = Object.keys(sp.actions), ids = roles.map(r => sp.actions[r]);
  if (!st.anim && ids.length) { st.anim = taskId(await api('POST', '/animations', { rig_task_id: st.rig, action_ids: ids })); await save(); }
  const rigged = find(rt, 'rigged_character_glb_url');
  if (st.anim) {
    const at = await wait(st.anim, 'animations', id + ' animations');
    const animFile = path.join(RAW, id + '.anim.glb');
    await download(find(at, 'animation_glb_url'), animFile);
    if (await hasMesh(animFile)) { await fs.rename(animFile, path.join(RAW, id + '.glb')); }
    else { await download(rigged, path.join(RAW, id + '.glb')); }
  } else await download(rigged, path.join(RAW, id + '.glb'));
  st.roles = roles; st.done = true; await save();
  return true;
}

let ok = 0, fail = 0;
for (const id of LIST) {
  try { if (await run(id)) ok++; }
  catch (e) { fail++; console.error(`✗ ${id}: ${e.message}`); }
}
console.log(`\nDone: ${ok} ok, ${fail} failed.`);
try { const bal = await api('GET', '/balance'); console.log('Meshy balance:', JSON.stringify(bal)); } catch {}
if (!ok) process.exit(1);
