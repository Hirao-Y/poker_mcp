// 曲線の検出器（detector の curve、POKER 2.3.5 以降）の試験（v1.19.0）
//
//   node tests/detector-curve.test.mjs [POKER 2.3.5 の POKER_CUI があるフォルダ]
//
// 検証すること:
//   1. DetectorValidator.validateCurve：正しい曲線の点の数・横軸、POKER と同じ誤りの検出
//   2. doseMapParser：曲線の .dose（tests/fixtures/curve_small.dose、POKER 2.3.5）を読む。英語の表示の .dose も
//   3. MCP の通し：proposeDetector（arc・polyline・spline・points）→ applyChanges の YAML、grid と curve は同時に書けない、
//      updateDetector で grid ↔ curve を入れ替え、curve: null で外す
//   4. POKER 2.3.5 があれば計算して getDoseMap：曲線（区間ごとの折れ線）が同じ点の grid と同じ線量、円弧の横軸は角度
//      POKER が曲線に対応していなければ、proposeDetector が「POKER 2.3.5 以降が必要」で止まること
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

// ---------------------------------------------------------------- 1. validateCurve
console.log('=== 1. DetectorValidator.validateCurve ===');
const V = (c, o = '100 0 0', u) => DetectorValidator.validateCurve(c, o, u);
let r = V({ type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5 });
ok(r.points === 5 && r.axis === 'angle' && Math.abs(r.radius - 100) < 1e-9, 'arc: 5 点・横軸 angle・半径 100', JSON.stringify(r));
r = V({ type: 'polyline', coordinates: 'relative', through: ['0 100 0', '-100 100 0'], number: [5, 3] });
ok(r.points === 7 && r.axis === 'length' && Math.abs(r.length - 200) < 1e-9, 'polyline 区間ごと [5, 3] は 7 点、長さ 200', JSON.stringify(r));
ok(V({ type: 'polyline', through: ['100 100 0'], number: 21 }).points === 21, 'polyline 整数 1 つ');
ok(V({ type: 'spline', through: ['100 50 0', '100 100 0'], number: 30 }).points === 30, 'spline 30 点');
ok(V({ type: 'points', through: ['100 25 0', '100 50 0'] }).points === 3, 'points は origin を含めて 3 点');
const errs = [
  ['種類', { type: 'circle', through: ['1 0 0'] }, /曲線の種類/],
  ['arc の半径 0', { type: 'arc', center: '100 0 -5', axis: '0 0 1', angle: 90, number: 5 }, /半径が 0/],
  ['arc の axis 0', { type: 'arc', center: '0 0 0', axis: '0 0 0', angle: 90, number: 5 }, /axis が 0/],
  ['arc の angle 400', { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 400, number: 5 }, /1 回転/],
  ['arc の angle 0', { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 0, number: 5 }, /1 回転/],
  ['arc の number がない', { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90 }, /number が必要/],
  ['arc に through', { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5, through: ['1 0 0'] }, /through は書けません/],
  ['同じ点が続く', { type: 'polyline', through: ['100 0 0', '110 0 0'], number: 5 }, /1 番目と 2 番目/],
  ['区間の数と合わない', { type: 'polyline', through: ['110 0 0', '120 0 0'], number: [5, 5, 5] }, /区間の数（2）/],
  ['number 1001', { type: 'spline', through: ['110 0 0'], number: 1001 }, /1000 以下/],
  ['number 1', { type: 'spline', through: ['110 0 0'], number: 1 }, /2 以上/],
  ['points に number', { type: 'points', through: ['110 0 0'], number: 3 }, /number は書けません/],
  ['coordinates', { type: 'points', coordinates: 'local', through: ['110 0 0'] }, /absolute か relative/],
  ['through がない', { type: 'spline', number: 5 }, /through に点/],
  ['区間ごとの合計が 1000 を超える', { type: 'polyline', through: ['110 0 0', '120 0 0'], number: [600, 600] }, /1199 個/],
];
for (const [label, c, re] of errs) { const m = throws(() => V(c)); ok(m !== null && re.test(m), `誤り：${label}`, m); }
ok(throws(() => V({ type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 6, number: 5 }, '100 0 0', 'radian')) === null &&
  throws(() => V({ type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 7, number: 5 }, '100 0 0', 'radian')) !== null, 'unit が radian なら angle は 2π まで');
ok(throws(() => DetectorValidator.validateCompleteDetectorStructure({ name: 'd', origin: '0 0 0', show_path_trace: false,
  grid: [{ edge: '1 0 0', number: 2 }], curve: { type: 'points', through: ['1 1 0'] } })) !== null, 'grid と curve を同時に書くと誤り');
const st = DetectorValidator.validateCompleteDetectorStructure({ name: 'd', origin: '100 0 0', show_path_trace: false,
  curve: { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 360, number: 37 } });
ok(st.complexity === 37 && st.type === '1d_curve_arc' && st.curveAnalysis.points === 37, `構造の分析：${st.type}・${st.complexity}`);
ok(DetectorValidator.curvePointCount({ type: 'polyline', through: ['1 0 0', '2 0 0'], number: [11, 11] }) === 21, 'curvePointCount（区間ごと）');

// ---------------------------------------------------------------- 2. doseMapParser
console.log('=== 2. doseMapParser（曲線の .dose） ===');
const FIX = path.join(__dirname, 'fixtures', 'curve_small.dose');
const T0 = path.join(os.tmpdir(), 'poker_test_curve_parse');
fs.rmSync(T0, { recursive: true, force: true }); fs.mkdirSync(T0, { recursive: true });
const ja = FIX;
const en = path.join(T0, 'curve_small_en.dose');   // 英語の表示の .dose（POKER の英語の文字列に置き換えたもの）
fs.writeFileSync(en, fs.readFileSync(FIX, 'utf8')
  .replace(/1次元検出器（曲線）/g, '1-dim curve').replace(/1次元検出器/g, '1-dim grid').replace(/点検出器/g, 'point')
  .replace(/# 検出器： /g, '# detector :  ').replace(/# 線源： /g, '# source :'));
for (const [lang, f] of [['日本語', ja], ['英語', en]]) {
  const arc = parseDoseMap(f, 'arc5');
  ok(arc && arc.dimensionality === 1 && arc.curve && arc.curve.type === 'arc' && arc.curve.axis === 'angle' && arc.curve.axis_unit === 'degree' &&
    arc.total_points === 5 && arc.points[4].angle === 90 && arc.points[4].y === 100 && arc.grid.length === 5, `${lang}: arc5（横軸 angle、5 点）`, JSON.stringify(arc && arc.points && arc.points[4]));
  const line = parseDoseMap(f, 'line'), corner = parseDoseMap(f, 'corner'), pts = parseDoseMap(f, 'pts');
  ok(line && corner && corner.curve.axis === 'length' && corner.total_points === 7 && corner.points[6].length === 200,
    `${lang}: corner（折れ線、7 点、長さ 200）`);
  ok(line && corner && line.grid.every((v, i) => v === corner.grid[i]), `${lang}: corner の最初の 5 点は同じ点の grid（line）と同じ線量`, `${line && line.grid} / ${corner && corner.grid}`);
  ok(pts && line && pts.grid.every((v, i) => v === line.grid[i]), `${lang}: points は同じ点の grid と同じ線量`);
  ok(arc && line && arc.grid[0] === line.grid[0], `${lang}: 円弧の始点（100 0 0）は grid の始点と同じ線量`);
  const p = parseDoseMap(f, 'pt');
  ok(p && p.dimensionality === 0, `${lang}: 点検出器は今までどおり`);
}

// ---------------------------------------------------------------- 3・4. MCP の通し
console.log('=== 3・4. MCP の通し ===');
const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release' : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const cui = path.join(POKER_DIR, POKER_CUI_NAME);
let pokerCurve = null;   // true：曲線に対応、false：対応していない、null：POKER が無い
if (fs.existsSync(cui)) {
  const s = spawnSync(cui, ['--schema', '--kind=input'], { encoding: 'utf8' });
  try { pokerCurve = !!JSON.parse(s.stdout).$defs.detector.properties.curve; } catch { pokerCurve = false; }
}
console.log(`POKER: ${cui}（${pokerCurve === null ? '無い' : pokerCurve ? '曲線に対応' : '曲線に対応していない'}）`);
if (pokerCurve === null) {   // MCP のサーバは POKER のライブラリが無いと起動しない
  console.log('--  POKER が無いので 3・4 は飛ばす');
  console.log(ng === 0 ? '\n全て OK（1・2）' : `\n${ng} 件 NG`);
  process.exit(ng ? 1 : 0);
}

const T = path.join(os.tmpdir(), 'poker_test_curve_tmp').replace(/\\/g, '/');
const Y = T + '/tasks/poker.yaml';
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/tasks', { recursive: true });
fs.writeFileSync(Y, [
  'unit: { length: cm, angle: degree, density: g/cm3, radioactivity: Bq }',
  'body:',
  '  - { name: slab, type: RPP, min: 50 -500 -500, max: 60 500 500 }',
  'zone:',
  '  - { body_name: slab, material: Iron, density: 7.8 }',
  '  - { body_name: ATMOSPHERE, material: VOID }',
  'transform: []',
  'buildup_factor:',
  '  - { material: Iron, use_slant_correction: false, use_finite_medium_correction: false }',
  'source:',
  '  - { type: POINT, name: s1, position: 0 0 0, inventory: [ { nuclide: Co60, radioactivity: 1.0e10 } ], cutoff_rate: 1.0e-4 }',
  'detector:',
  '  - { name: line, origin: 100 0 0, grid: [ { edge: 0 100 0, number: 5 } ], show_path_trace: false }',
  ''
].join('\n'), 'utf8');
const yaml = () => fs.readFileSync(Y, 'utf8');
const detBlock = (y, name) => {   // detector の節の中の、その名前の項目（行の配列）
  const L = y.split(/\r?\n/); const i = L.findIndex(l => new RegExp(`^\\s+- name: ${name}$`).test(l) || new RegExp(`name: ${name}[,}\\s]`).test(l));
  if (i < 0) return '';
  const out = [L[i]]; for (let k = i + 1; k < L.length && /^\s{4,}\S/.test(L[k]); k++) out.push(L[k]); return out.join('\n');
};
let doseMapArc = null, doseMapCorner = null, doseMapLine = null;
const calls = pokerCurve === false ? [
  ['POKER が曲線に対応していない', 'poker_proposeDetector', { name: 'arc5', origin: '100 0 0', show_path_trace: false,
    curve: { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5 } }, 'error', t => /POKER 2\.3\.5 以降/.test(t) || t.slice(0, 120)],
] : [
  ['arc', 'poker_proposeDetector', { name: 'arc5', origin: '100 0 0', show_path_trace: false,
    curve: { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5 } }, 'ok', t => /1D 曲線（arc、5 点）/.test(t) || t.slice(0, 160)],
  ['polyline（relative・区間ごと）', 'poker_proposeDetector', { name: 'corner', origin: '100 0 0', show_path_trace: false,
    curve: { type: 'polyline', coordinates: 'relative', through: ['0 100 0', '-100 100 0'], number: [5, 3] } }, 'ok'],
  ['spline（JSON の文字列で）', 'poker_proposeDetector', { name: 'spl', origin: '100 0 0', show_path_trace: false,
    curve: JSON.stringify({ type: 'spline', through: ['100 50 0', '50 100 0'], number: 9 }) }, 'ok'],
  ['points', 'poker_proposeDetector', { name: 'pts', origin: '100 0 0', show_path_trace: false,
    curve: { type: 'points', through: ['100 25 0', '100 50 0', '100 75 0', '100 100 0'] } }, 'ok'],
  ['grid と curve を同時に', 'poker_proposeDetector', { name: 'bad', origin: '100 0 0', show_path_trace: false,
    grid: [{ edge: '0 100 0', number: 5 }], curve: { type: 'points', through: ['100 25 0'] } }, 'error'],
  ['半径 0 の円弧', 'poker_proposeDetector', { name: 'bad2', origin: '0 0 5', show_path_trace: false,
    curve: { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5 } }, 'error', t => /半径が 0/.test(t) || t.slice(0, 120)],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const a = detBlock(y, 'arc5'), c = detBlock(y, 'corner');
    return (/curve:/.test(a) && /type: arc/.test(a) && /angle: 90/.test(a) && /coordinates: relative/.test(c) && /- 5\n\s+- 3/.test(c) && !/bad/.test(y)) || (a + ' / ' + c); }],
  ['計算', 'poker_executeCalculation', { yaml_file: Y }, 'ok'],
  ['getDoseMap arc5', 'poker_getDoseMap', { detector_name: 'arc5', yaml_file: Y }, 'ok',
    t => { try { doseMapArc = JSON.parse(t); } catch { return t.slice(0, 120); } return (doseMapArc.curve && doseMapArc.curve.axis === 'angle' && doseMapArc.points[4].angle === 90) || t.slice(0, 160); }],
  ['getDoseMap corner', 'poker_getDoseMap', { detector_name: 'corner', yaml_file: Y }, 'ok',
    t => { try { doseMapCorner = JSON.parse(t); } catch { return t.slice(0, 120); } return doseMapCorner.total_points === 7 || t.slice(0, 160); }],
  ['getDoseMap line', 'poker_getDoseMap', { detector_name: 'line', yaml_file: Y }, 'ok',
    t => { try { doseMapLine = JSON.parse(t); } catch { return t.slice(0, 120); } return doseMapLine.total_points === 5 || t.slice(0, 160); }],
  ['update：corner を grid に（curve は外れる）', 'poker_updateDetector', { name: 'corner', grid: [{ edge: '0 100 0', number: 3 }] }, 'ok'],
  ['update：line を curve に（grid は外れる）', 'poker_updateDetector', { name: 'line',
    curve: { type: 'polyline', through: ['100 100 0'], number: 5 } }, 'ok'],
  ['update：pts の curve を null に（点検出器）', 'poker_updateDetector', { name: 'pts', curve: null }, 'ok'],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => {
    const c = detBlock(y, 'corner'), l = detBlock(y, 'line'), p = detBlock(y, 'pts');
    return (/grid:/.test(c) && !/curve:/.test(c) && /curve:/.test(l) && !/grid:/.test(l) && !/curve:/.test(p) && !/grid:/.test(p)) || [c, l, p].join(' / '); }],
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
  if (want === 'skip') { console.log('--  ' + label + '（POKER が無いので飛ばす）'); continue; }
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
if (doseMapCorner && doseMapLine) {
  ok(doseMapLine.grid.every((v, i) => v === doseMapCorner.grid[i]), '計算：折れ線（区間ごと）の最初の 5 点は同じ点の grid と同じ線量',
    `${doseMapLine.grid} / ${doseMapCorner.grid}`);
  ok(doseMapArc.grid[0] === doseMapLine.grid[0], '計算：円弧の始点と grid の始点が同じ線量');
}
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);
