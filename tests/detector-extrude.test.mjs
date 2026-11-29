// 曲線を押し出した面（detector の extrude、POKER 2.3.5 以降）の試験（v1.19.0）
//
//   node tests/detector-extrude.test.mjs [POKER 2.3.5 の POKER_CUI があるフォルダ]
//
// 検証すること:
//   1. DetectorValidator.validateExtrude・validateCompleteDetectorStructure：点の数（曲線の点 × 段）、2 次元、誤り
//   2. doseMapParser：押し出した面の .dose（tests/fixtures/extrude_small.dose、POKER 2.3.5）を読む。
//      円筒面（drum）は同じ高さで同じ線量、折れ線を押し出した面（face）は同じ点の grid（face_grid）と同じ、only_in（cut）は null
//   3. MCP の通し：proposeDetector（curve＋extrude）→ applyChanges の YAML、curve の無い extrude は誤り、
//      updateDetector で extrude を変える・null で外す、grid を書くと curve と extrude が外れる
//   4. POKER 2.3.5 があれば計算して getDoseMap：2 次元（dims i・j、grid [j][i]、points に i・j・座標・横軸の値）
//      POKER が extrude に対応していなければ、proposeDetector が「POKER 2.3.5 以降が必要」で止まること
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn, spawnSync } from 'child_process';
import { fileURLToPath } from 'url';
import { DetectorValidator } from '../src/validators/DetectorValidator.js';
import { parseDoseMap } from '../src/utils/doseMapParser.js';
import { POKER_INSTALL_DIR as DEFAULT_POKER_DIR, POKER_CUI_NAME } from '../src/utils/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let ng = 0;
const ok = (cond, label, detail = '') => {
  console.log((cond ? 'OK  ' : 'NG  ') + label + (detail ? ' : ' + String(detail).replace(/\s+/g, ' ').slice(0, 160) : ''));
  if (!cond) ng++;
};
const throws = (f) => { try { f(); return null; } catch (e) { return e.message; } };

// ---------------------------------------------------------------- 1. validateExtrude
console.log('=== 1. DetectorValidator.validateExtrude ===');
const arc = { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 360, number: 37 };
const st = DetectorValidator.validateCompleteDetectorStructure({ name: 'drum', origin: '200 0 0', show_path_trace: false, curve: arc, extrude: { edge: '0 0 300', number: 11 } });
ok(st.complexity === 37 * 11 && st.type === '2d_extruded_arc' && st.curveAnalysis.extrude === 11 && st.curveAnalysis.curvePoints === 37, `円筒面：${st.type}・${st.complexity} 点`);
const line = { type: 'polyline', through: ['200 100 0'], number: 5 };
const errs = [
  ['curve が無い', null, { edge: '0 0 1', number: 2 }, /curve と一緒/],
  ['edge が 0', line, { edge: '0 0 0', number: 3 }, /0 です/],
  ['number 1', line, { edge: '0 0 1', number: 1 }, /2 以上/],
  ['number 1001', line, { edge: '0 0 1', number: 1001 }, /1000 以下/],
  ['知らない項目', line, { edge: '0 0 1', number: 3, count: 2 }, /count/],
  ['曲線と平行', line, { edge: '0 50 0', number: 3 }, /平行/],
];
for (const [label, c, e, re] of errs) { const m = throws(() => DetectorValidator.validateExtrude(e, c, '200 -100 0')); ok(m !== null && re.test(m), `誤り：${label}`, m); }
ok(throws(() => DetectorValidator.validateExtrude({ edge: '0 0 300', number: 11 }, arc, '200 0 0')) === null, '円弧は平行を調べない（軸の向きに押し出す）');
ok(DetectorValidator.validateExtrude({ edge: '1 0.05 0', number: 2 }, line, '200 -100 0') === 2, '平行に近くても 0.1 以上ずれていれば面');

// ---------------------------------------------------------------- 2. doseMapParser
console.log('=== 2. doseMapParser（押し出した面の .dose） ===');
const FIX = path.join(__dirname, 'fixtures', 'extrude_small.dose');
const drum = parseDoseMap(FIX, 'drum'), face = parseDoseMap(FIX, 'face'), fg = parseDoseMap(FIX, 'face_grid'), cut = parseDoseMap(FIX, 'cut'), cg = parseDoseMap(FIX, 'cut_grid');
ok(drum && drum.dimensionality === 2 && drum.dims.i === 9 && drum.dims.j === 3 && drum.extrude.number === 3 && drum.curve.axis === 'angle' && drum.total_points === 27,
  'drum：2 次元、曲線 9 点 × 段 3', drum && JSON.stringify({ d: drum.dims, e: drum.extrude, c: drum.curve }));
ok(drum && drum.grid.length === 3 && drum.grid.every(r => r.length === 9 && r.every(v => v === r[0])), 'drum：grid は [j][i]、同じ高さは同じ線量');
ok(drum && drum.grid[0][0] === drum.grid[2][0], 'drum：高さ 150 の上下で同じ（z=0 と z=300）');
const p = drum && drum.points.find(q => q.i === 2 && q.j === 1);
ok(p && Math.abs(p.x) < 1e-9 && p.y === 200 && p.z === 150 && p.angle === 90, 'drum：点 (2, 1) は 0 200 150、角度 90', JSON.stringify(p));
ok(face && fg && JSON.stringify(face.grid) === JSON.stringify(fg.grid), 'face：同じ点の grid（face_grid）と同じ線量', face && JSON.stringify(face.grid));
ok(cut && cg && JSON.stringify(cut.grid) === JSON.stringify(cg.grid) && cut.excluded_points > 0 && JSON.parse(JSON.stringify(cut)).grid[0].includes(null), 'cut：transform と only_in でも grid と同じ、除いた点は null',
  cut && JSON.stringify(cut.grid));

// ---------------------------------------------------------------- 3・4. MCP の通し
console.log('=== 3・4. MCP の通し ===');
const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release' : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const cui = path.join(POKER_DIR, POKER_CUI_NAME);
let pokerExtrude = null;
if (fs.existsSync(cui)) {
  const s = spawnSync(cui, ['--schema', '--kind=input'], { encoding: 'utf8' });
  try { pokerExtrude = !!JSON.parse(s.stdout).$defs.detector.properties.extrude; } catch { pokerExtrude = false; }
}
console.log(`POKER: ${cui}（${pokerExtrude === null ? '無い' : pokerExtrude ? 'extrude に対応' : 'extrude に対応していない'}）`);
if (pokerExtrude === null) {
  console.log('--  POKER が無いので 3・4 は飛ばす');
  console.log(ng === 0 ? '\n全て OK（1・2）' : `\n${ng} 件 NG`);
  process.exit(ng ? 1 : 0);
}
const T = path.join(os.tmpdir(), 'poker_test_extrude_tmp').replace(/\\/g, '/');
const Y = T + '/tasks/poker.yaml';
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/tasks', { recursive: true });
fs.writeFileSync(Y, [
  'unit: { length: cm, angle: degree, density: g/cm3, radioactivity: Bq }',
  'body:',
  '  - { name: slab, type: RPP, min: 300 -500 -500, max: 310 500 500 }',
  'zone:',
  '  - { body_name: slab, material: Iron, density: 7.8 }',
  '  - { body_name: ATMOSPHERE, material: VOID }',
  'transform: []',
  'buildup_factor:',
  '  - { material: Iron, use_slant_correction: false, use_finite_medium_correction: false }',
  'source:',
  '  - { type: POINT, name: s1, position: 0 0 150, inventory: [ { nuclide: Co60, radioactivity: 1.0e10 } ], cutoff_rate: 1.0e-4 }',
  'detector:',
  '  - { name: face_grid, origin: 200 -100 0, grid: [ { edge: 0 200 0, number: 5 }, { edge: 0 0 300, number: 4 } ], show_path_trace: false }',
  ''
].join('\n'), 'utf8');
const yaml = () => fs.readFileSync(Y, 'utf8');
const detBlock = (y, name) => {
  const L = y.split(/\r?\n/); const i = L.findIndex(l => new RegExp(`^\\s+- name: ${name}$`).test(l) || new RegExp(`name: ${name}[,}\\s]`).test(l));
  if (i < 0) return '';
  const out = [L[i]]; for (let k = i + 1; k < L.length && /^\s{4,}\S/.test(L[k]); k++) out.push(L[k]); return out.join('\n');
};
let mapFace = null, mapGrid = null, mapDrum = null;
const calls = pokerExtrude === false ? [
  ['POKER が extrude に対応していない', 'poker_proposeDetector', { name: 'drum', origin: '200 0 0', show_path_trace: false, curve: arc, extrude: { edge: '0 0 300', number: 11 } }, 'error', t => /POKER 2\.3\.5 以降/.test(t) || t.slice(0, 120)],
] : [
  ['円筒面', 'poker_proposeDetector', { name: 'drum', origin: '200 0 0', show_path_trace: false, curve: { ...arc, number: 9 }, extrude: { edge: '0 0 300', number: 3 } }, 'ok',
    t => /2d_extruded_arc/.test(t) || t.slice(0, 200)],
  ['折れ線を押し出した面（JSON の文字列で）', 'poker_proposeDetector', { name: 'face', origin: '200 -100 0', show_path_trace: false,
    curve: { type: 'polyline', through: ['200 100 0'], number: 5 }, extrude: JSON.stringify({ edge: '0 0 300', number: 4 }) }, 'ok'],
  ['curve の無い extrude', 'poker_proposeDetector', { name: 'bad', origin: '0 0 0', show_path_trace: false, extrude: { edge: '0 0 1', number: 2 } }, 'error'],
  ['曲線と平行', 'poker_proposeDetector', { name: 'bad2', origin: '200 -100 0', show_path_trace: false,
    curve: { type: 'polyline', through: ['200 100 0'], number: 5 }, extrude: { edge: '0 10 0', number: 3 } }, 'error', t => /平行/.test(t) || t.slice(0, 120)],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const d = detBlock(y, 'drum'), f = detBlock(y, 'face');
    return (/curve:/.test(d) && /extrude:/.test(d) && /number: 3/.test(d) && /extrude:/.test(f) && !/bad/.test(y)) || [d, f].join(' / '); }],
  ['計算', 'poker_executeCalculation', { yaml_file: Y }, 'ok'],
  ['getDoseMap face', 'poker_getDoseMap', { detector_name: 'face', yaml_file: Y }, 'ok',
    t => { try { mapFace = JSON.parse(t); } catch { return t.slice(0, 120); } return (mapFace.dimensionality === 2 && mapFace.dims.i === 5 && mapFace.dims.j === 4) || t.slice(0, 200); }],
  ['getDoseMap face_grid', 'poker_getDoseMap', { detector_name: 'face_grid', yaml_file: Y }, 'ok', t => { try { mapGrid = JSON.parse(t); } catch { return t.slice(0, 120); } return true; }],
  ['getDoseMap drum', 'poker_getDoseMap', { detector_name: 'drum', yaml_file: Y }, 'ok', t => { try { mapDrum = JSON.parse(t); } catch { return t.slice(0, 120); } return mapDrum.extrude.number === 3 || t.slice(0, 160); }],
  ['update：drum の段の数を 5 に', 'poker_updateDetector', { name: 'drum', extrude: { edge: '0 0 300', number: 5 } }, 'ok'],
  ['update：face の extrude を null に', 'poker_updateDetector', { name: 'face', extrude: null }, 'ok'],
  ['update：face_grid に extrude（curve が無い）', 'poker_updateDetector', { name: 'face_grid', extrude: { edge: '1 0 0', number: 2 } }, 'error'],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const d = detBlock(y, 'drum'), f = detBlock(y, 'face');
    return (/number: 5/.test(d) && /curve:/.test(f) && !/extrude/.test(f)) || [d, f].join(' / '); }],
  ['update：drum を grid に（curve・extrude が外れる）', 'poker_updateDetector', { name: 'drum', grid: [{ edge: '0 0 300', number: 3 }] }, 'ok'],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => { const d = detBlock(y, 'drum'); return (/grid:/.test(d) && !/curve|extrude/.test(d)) || d; }],
];
const env = { ...process.env, POKER_MCP_HOME: T, POKER_INSTALL_PATH: POKER_DIR,
  PATH: (IS_WINDOWS ? POKER_DIR.replace(/\//g, '\\') : POKER_DIR) + path.delimiter + process.env.PATH };
const proc = spawn(process.execPath, ['src/mcp_server_stdio_v4.js'], { cwd: path.join(__dirname, '..'), env, stdio: ['pipe', 'pipe', 'ignore'] });
let buf = '';
proc.stdout.on('data', d => buf += d);
const res = {};
const waitFor = async id => {
  for (let k = 0; k < 1200; k++) {
    for (const l of buf.split('\n')) { if (!l.trim()) continue; try { const o = JSON.parse(l); if (o.id !== undefined) res[o.id] = o; } catch { /* 途中の行 */ } }
    if (res[id]) return;
    await new Promise(r => setTimeout(r, 100));
  }
};
const send = o => proc.stdin.write(JSON.stringify(o) + '\n');
const text = o => {
  if (!o || !o.result) return '';
  let t = o.result.content[0].text;
  try { const j = JSON.parse(t); if (j.content && j.content[0]) t = j.content[0].text; } catch { /* そのまま */ }
  return t;
};
send({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
await waitFor(1);
send({ jsonrpc: '2.0', method: 'notifications/initialized' });
for (let i = 0; i < calls.length; i++) {
  const [label, name, args, want, check] = calls[i];
  send({ jsonrpc: '2.0', id: i + 10, method: 'tools/call', params: { name, arguments: args } });
  await waitFor(i + 10);
  const o = res[i + 10];
  const t = text(o);
  const isErr = !o || !!o.error || (o.result && o.result.isError) || /"success":\s*false|エラー|Error/.test(t.slice(0, 200));
  const got = isErr ? 'error' : 'ok';
  let extra = true;
  if (got === want && check) extra = check(o && o.error ? o.error.message : t, yaml());
  ok(got === want && extra === true, label.padEnd(30), (got + ' ' + (extra === true ? '' : '[' + extra + '] ') + (o && o.error ? o.error.message : t)));
}
proc.stdin.end();
await new Promise(r => proc.on('close', r));
if (mapFace && mapGrid) ok(JSON.stringify(mapFace.grid) === JSON.stringify(mapGrid.grid), '計算：折れ線を押し出した面は同じ点の grid と同じ線量');
if (mapDrum) ok(mapDrum.grid.every(r => r.every(v => v === r[0])), '計算：円筒面は同じ高さで同じ線量');
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);
