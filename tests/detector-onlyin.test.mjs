// 計算する材料（detector の only_in、POKER 2.3.5 以降）の試験（v1.19.0）
//
//   node tests/detector-onlyin.test.mjs [POKER 2.3.5 の POKER_CUI があるフォルダ]
//
// 検証すること:
//   1. DetectorValidator.validateOnlyIn：名前は zone の材料（大文字小文字は区別しない）、重なりは 1 つ、誤りの検出
//   2. doseMapParser：only_in の .dose（tests/fixtures/onlyin_small.dose、POKER 2.3.5）を読む。除いた点は NaN（JSON では null）、
//      excluded_points、最小・最大は除いた点を数えない。計算した点の値は only_in の無い同じ点（line_all）と同じ
//   3. MCP の通し：proposeDetector（only_in を並び・文字・JSON の文字列で）→ applyChanges の YAML、zone に無い材料は誤り、
//      updateDetector で変える・null で外す
//   4. POKER 2.3.5 があれば計算して getDoseMap：除いた点の value が null、excluded_points
//      POKER が only_in に対応していなければ、proposeDetector が「POKER 2.3.5 以降が必要」で止まること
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

// ---------------------------------------------------------------- 1. validateOnlyIn
console.log('=== 1. DetectorValidator.validateOnlyIn ===');
const data = { zone: [{ body_name: 'walls', material: 'Concrete' }, { body_name: 'ATMOSPHERE', material: 'Air' }, { body_name: 'box', material: 'concrete' }] };
ok(DetectorValidator.zoneMaterials(data).join(',') === 'Concrete,Air', 'zone の材料（大文字小文字の違いは 1 つ）');
ok(DetectorValidator.validateOnlyIn(['air'], data).join(',') === 'air', '大文字小文字は区別しない（書いたまま返す）');
ok(DetectorValidator.validateOnlyIn('Air', data).join(',') === 'Air', '名前 1 つ（文字）');
ok(DetectorValidator.validateOnlyIn(['Air', 'AIR', 'Concrete'], data).join(',') === 'Air,Concrete', '重なりは 1 つ');
let m = throws(() => DetectorValidator.validateOnlyIn(['Air', 'Lead'], data));
ok(m && /Lead/.test(m) && /zone の材料：Concrete, Air/.test(m), '誤り：zone に無い材料', m);
ok(/1 つ以上/.test(throws(() => DetectorValidator.validateOnlyIn([], data)) || ''), '誤り：空の並び');
ok(/正しくありません/.test(throws(() => DetectorValidator.validateOnlyIn(['A ir'], data)) || ''), '誤り：空白を含む名前');
ok(/zone の材料：なし/.test(throws(() => DetectorValidator.validateOnlyIn(['Air'], {})) || ''), '誤り：zone が無い');

// ---------------------------------------------------------------- 2. doseMapParser
console.log('=== 2. doseMapParser（only_in の .dose） ===');
const FIX = path.join(__dirname, 'fixtures', 'onlyin_small.dose');
const line = parseDoseMap(FIX, 'line'), all = parseDoseMap(FIX, 'line_all'), plane = parseDoseMap(FIX, 'plane'), pts = parseDoseMap(FIX, 'pts');
ok(line && line.total_points === 22 && line.excluded_points === 2, 'line：22 点のうち 2 点を除く', line && JSON.stringify({ t: line.total_points, e: line.excluded_points }));
ok(line && Number.isNaN(line.grid[1]) && Number.isNaN(line.grid[20]) && JSON.parse(JSON.stringify(line)).grid[1] === null, 'line：壁の中（x=-285・285）は NaN（JSON では null）');
ok(line && all && line.grid.every((v, i) => Number.isNaN(v) || v === all.grid[i]), 'line：計算した点は only_in の無い line_all と同じ線量');
ok(all && all.excluded_points === undefined && all.grid.every(v => Number.isFinite(v)), 'line_all：除いた点は無い（excluded_points を書かない）');
ok(line && Number.isFinite(line.min) && Number.isFinite(line.max) && line.max === Math.max(...line.grid.filter(Number.isFinite)), 'line：最小・最大は除いた点を数えない');
ok(plane && plane.total_points === 16 && plane.excluded_points === 12 && plane.grid[1][1] > 0 && Number.isNaN(plane.grid[0][0]), 'plane：16 点のうち 12 点（壁の中の周り）を除く', plane && JSON.stringify(plane.grid));
ok(pts && pts.curve && pts.excluded_points === 1 && Number.isNaN(pts.grid[1]) && pts.grid[2] > 0, 'pts（曲線）：壁の中の 1 点を除く、内側の表面（-270）は計算する', pts && JSON.stringify(pts.grid));

// ---------------------------------------------------------------- 3・4. MCP の通し
console.log('=== 3・4. MCP の通し ===');
const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release' : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const cui = path.join(POKER_DIR, POKER_CUI_NAME);
let pokerOnlyIn = null;   // true：only_in に対応、false：対応していない、null：POKER が無い
if (fs.existsSync(cui)) {
  const s = spawnSync(cui, ['--schema', '--kind=input'], { encoding: 'utf8' });
  try { pokerOnlyIn = !!JSON.parse(s.stdout).$defs.detector.properties.only_in; } catch { pokerOnlyIn = false; }
}
console.log(`POKER: ${cui}（${pokerOnlyIn === null ? '無い' : pokerOnlyIn ? 'only_in に対応' : 'only_in に対応していない'}）`);
if (pokerOnlyIn === null) {   // MCP のサーバは POKER のライブラリが無いと起動しない
  console.log('--  POKER が無いので 3・4 は飛ばす');
  console.log(ng === 0 ? '\n全て OK（1・2）' : `\n${ng} 件 NG`);
  process.exit(ng ? 1 : 0);
}

const T = path.join(os.tmpdir(), 'poker_test_onlyin_tmp').replace(/\\/g, '/');
const Y = T + '/tasks/poker.yaml';
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/tasks', { recursive: true });
fs.writeFileSync(Y, [
  'unit: { length: cm, angle: degree, density: g/cm3, radioactivity: Bq }',
  'body:',
  '  - { name: outer, type: RPP, min: -300 -300 0, max: 300 300 300 }',
  '  - { name: inner, type: RPP, min: -270 -270 -1, max: 270 270 301 }',
  '  - { name: walls, type: CMB, expression: outer - inner }',
  'zone:',
  '  - { body_name: walls, material: Concrete, density: 2.1 }',
  '  - { body_name: ATMOSPHERE, material: Air, density: 1.205e-3 }',
  'transform: []',
  'buildup_factor:',
  '  - { material: Concrete, use_slant_correction: false, use_finite_medium_correction: false }',
  'source:',
  '  - { type: POINT, name: co60, position: 0 0 110, inventory: [ { nuclide: Co60, radioactivity: 1.0e10 } ], cutoff_rate: 1.0e-4 }',
  'detector:',
  '  - { name: line_all, origin: -315 0 100, grid: [ { edge: 630 0 0, number: 22 } ], show_path_trace: false }',
  ''
].join('\n'), 'utf8');
const yaml = () => fs.readFileSync(Y, 'utf8');
const detBlock = (y, name) => {   // detector の節の中の、その名前の項目（行の配列）
  const L = y.split(/\r?\n/); const i = L.findIndex(l => new RegExp(`^\\s+- name: ${name}$`).test(l) || new RegExp(`name: ${name}[,}\\s]`).test(l));
  if (i < 0) return '';
  const out = [L[i]]; for (let k = i + 1; k < L.length && /^\s{4,}\S/.test(L[k]); k++) out.push(L[k]); return out.join('\n');
};
let mapLine = null, mapAll = null;
const calls = pokerOnlyIn === false ? [
  ['POKER が only_in に対応していない', 'poker_proposeDetector', { name: 'line', origin: '-315 0 100', show_path_trace: false,
    grid: [{ edge: '630 0 0', number: 22 }], only_in: ['Air'] }, 'error', t => /POKER 2\.3\.5 以降/.test(t) || t.slice(0, 120)],
] : [
  ['grid に only_in（並び）', 'poker_proposeDetector', { name: 'line', origin: '-315 0 100', show_path_trace: false,
    grid: [{ edge: '630 0 0', number: 22 }], only_in: ['air'] }, 'ok'],
  ['点に only_in（文字）', 'poker_proposeDetector', { name: 'p_air', origin: '0 0 200', show_path_trace: false, only_in: 'Air' }, 'ok'],
  ['曲線に only_in（JSON の文字列）', 'poker_proposeDetector', { name: 'pts', origin: '-400 0 100', show_path_trace: false,
    curve: { type: 'points', through: ['-285 0 100', '-270 0 100', '-100 0 100'] }, only_in: '["Air", "Concrete"]' }, 'ok'],
  ['zone に無い材料', 'poker_proposeDetector', { name: 'bad', origin: '0 0 200', show_path_trace: false, only_in: ['Lead'] }, 'error',
    t => /Lead/.test(t) || t.slice(0, 120)],
  ['空の並び', 'poker_proposeDetector', { name: 'bad2', origin: '0 0 200', show_path_trace: false, only_in: [] }, 'error'],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const l = detBlock(y, 'line'), p = detBlock(y, 'p_air'), c = detBlock(y, 'pts');
    return (/only_in/.test(l) && /air/.test(l) && /only_in/.test(p) && /Concrete/.test(c) && !/bad/.test(y)) || [l, p, c].join(' / '); }],
  ['計算', 'poker_executeCalculation', { yaml_file: Y }, 'ok'],
  ['getDoseMap line', 'poker_getDoseMap', { detector_name: 'line', yaml_file: Y }, 'ok',
    t => { try { mapLine = JSON.parse(t); } catch { return t.slice(0, 120); } return (mapLine.excluded_points === 2 && mapLine.grid[1] === null) || t.slice(0, 200); }],
  ['getDoseMap line_all', 'poker_getDoseMap', { detector_name: 'line_all', yaml_file: Y }, 'ok',
    t => { try { mapAll = JSON.parse(t); } catch { return t.slice(0, 120); } return mapAll.excluded_points === undefined || t.slice(0, 160); }],
  ['update：line の only_in を Concrete に', 'poker_updateDetector', { name: 'line', only_in: ['Concrete'] }, 'ok'],
  ['update：zone に無い材料', 'poker_updateDetector', { name: 'line', only_in: 'Lead' }, 'error'],
  ['update：p_air の only_in を null に', 'poker_updateDetector', { name: 'p_air', only_in: null }, 'ok'],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const l = detBlock(y, 'line'), p = detBlock(y, 'p_air');
    return (/Concrete/.test(l) && !/air/i.test(l.replace(/name: \S+/, '')) && !/only_in/.test(p)) || [l, p].join(' / '); }],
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
if (mapLine && mapAll) {
  ok(mapLine.grid.every((v, i) => v === null || v === mapAll.grid[i]), '計算：計算した点は only_in の無い同じ点と同じ線量', `${mapLine.grid} / ${mapAll.grid}`);
  ok(mapLine.max === Math.max(...mapLine.grid.filter(v => v !== null)), '計算：最大は除いた点を数えない');
}
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);
