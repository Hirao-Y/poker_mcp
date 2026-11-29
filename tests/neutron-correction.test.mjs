// 中性子の有限媒質補正（neutron_correction、POKER 2.3.2 以降）の通しテスト（v1.15.0）
//
//   node tests/neutron-correction.test.mjs [POKER 2.3.2 の POKER_CUI があるフォルダ]
//
// 検証すること:
//   1. 光子のデッキでは設定できない
//   2. setParticle photon で neutron_correction も消える（光子のデッキに残さない）
//   3. reset と値の同時指定、真偽値でない値は止まる（G false・F true は POKER 2.3.4 から書ける）
//   4. 値は両方を明示して unit の直後に書く。保留中は getNeutronCorrection の pending に出る
//   5. 計算（POKER 2.3.2 の POKER_CUI）の summary に設定どおりの neutron_correction の行が出る
//   6. G だけ false にすると F は今の値のまま（POKER 2.3.4 から G と F は独立）
//   7. 引数なし（reset）で節を消し、既定（G・F とも true）に戻る
//   8. 壁の中の点の補正 E（POKER 2.3.5）: 指定しなければ書かない。false を指定すると書き、G・F を変えても残る。summary に出る
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';

import { POKER_INSTALL_DIR as DEFAULT_POKER_DIR } from '../src/utils/paths.js';

const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release'
                 : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const T = path.join(os.tmpdir(), 'poker_test_ncorr_tmp').replace(/\\/g, '/');
const Y = T + '/tasks/poker.yaml';
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/tasks', { recursive: true });
fs.writeFileSync(Y, [
  'unit: { length: cm, angle: degree, density: g/cm3, radioactivity: Bq }',
  'body:',
  '  - { name: wall, type: RPP, min: 100 -1000 -1000, max: 160 1000 1000 }',
  'zone:',
  '  - { body_name: wall, material: Concrete, density: 2.1 }',
  '  - { body_name: ATMOSPHERE, material: VOID }',
  'transform: []',
  'buildup_factor: []',
  'source: []',
  'detector:',
  '  - { name: b100, origin: 260 0 0, show_path_trace: false }',
  ''
].join('\n'), 'utf8');

const cf = { name: 'n1', type: 'POINT', position: '0 0 0', inventory: [{ nuclide: 'Cf252', emission: 1e10 }], cutoff_rate: 0.0001 };
const yaml = () => fs.readFileSync(Y, 'utf8');
const ncLines = (y) => {   // トップレベルの neutron_correction の節（行の配列）。無ければ null
  const L = y.split(/\r?\n/);
  const i = L.findIndex(l => /^neutron_correction\s*:/.test(l));
  if (i < 0) return null;
  const out = [L[i]];
  for (let k = i + 1; k < L.length && /^\s+\S/.test(L[k]); k++) out.push(L[k]);
  return { at: i, before: L[i - 1] || '', lines: out };
};

// 2.3.5（11/29）: 計算の summary はその時点で読んで取っておく（2 回目の計算で同じ名前の summary が上書きされるため）
const readSums = () => { const found = []; const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/summary/i.test(e.name)) found.push(p); } };
  walk(T); return found.map(f => fs.readFileSync(f, 'utf8')).join('\n'); };
let sum5 = '', sumE = '';
// [ラベル, ツール, 引数, 期待 'ok'|'error', 追加の確認 (text, yaml) => true|string]
const calls = [
  ['1 光子のデッキで設定', 'poker_setNeutronCorrection', { use_finite_medium_correction: false }, 'error',
    t => /particle: neutron/.test(t) || 'エラーの理由が particle でない'],
  ['  setParticle neutron', 'poker_setParticle', { particle: 'neutron' }, 'ok'],
  ['  F false', 'poker_setNeutronCorrection', { use_finite_medium_correction: false }, 'ok'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => { const n = ncLines(y); return (n && /use_finite_medium_correction: false/.test(n.lines.join('\n'))) || '書かれていない'; }],
  ['2 setParticle photon（線源なし）', 'poker_setParticle', { particle: 'photon' }, 'ok',
    t => /neutron_correction も消します/.test(t) || '消す旨の説明が無い'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => (!/^particle:/m.test(y) && ncLines(y) === null) || 'particle か neutron_correction が残っている'],
  ['  getNeutronCorrection（光子）', 'poker_getNeutronCorrection', {}, 'ok',
    t => (/"particle": "photon"/.test(t) && /"effective": null/.test(t)) || t.slice(0, 80)],
  ['  setParticle neutron', 'poker_setParticle', { particle: 'neutron' }, 'ok'],
  ['3 reset と値の同時指定', 'poker_setNeutronCorrection', { reset: true, use_geometry_correction: true }, 'error'],
  ['3 真偽値でない', 'poker_setNeutronCorrection', { use_geometry_correction: 'yes' }, 'error'],
  ['4 F false', 'poker_setNeutronCorrection', { use_finite_medium_correction: false }, 'ok',
    t => /use_geometry_correction: true, use_finite_medium_correction: false/.test(t) || t.slice(0, 120)],
  ['  getNeutronCorrection（保留）', 'poker_getNeutronCorrection', {}, 'ok',
    t => (/"pending"/.test(t) && /"pending_count": 1/.test(t)) || '保留が見えない'],
  ['  核種の中性子線源', 'poker_proposeSource', cf, 'ok'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => {
      const n = ncLines(y);
      if (!n) return '書かれていない';
      const body = n.lines.join('\n');
      if (!/use_geometry_correction: true/.test(body) || !/use_finite_medium_correction: false/.test(body)) return '値が違う: ' + body;
      if (!/^unit\s*:/.test(n.before) && !/^\s/.test(n.before)) return 'unit の直後でない: ' + n.before;
      const L = y.split(/\r?\n/); const u = L.findIndex(l => /^unit\s*:/.test(l));
      const next = L.findIndex((l, k) => k > u && /^\S/.test(l));
      return next === n.at || `unit の直後でない（unit=${u}, 次=${next}, nc=${n.at}）`;
    }],
  ['  getNeutronCorrection', 'poker_getNeutronCorrection', {}, 'ok',
    t => (/"effective": \{\s*"use_geometry_correction": true,\s*"use_finite_medium_correction": false/.test(t) && !/"pending"/.test(t)) || t.slice(0, 160)],
  ['5 計算', 'poker_executeCalculation', { yaml_file: Y, summary_options: { show_total_dose: true } }, 'ok',
    () => { sum5 = readSums(); return sum5.length > 0 || 'summary が無い'; }],
  ['6 G だけ false（F は今の false のまま）', 'poker_setNeutronCorrection', { use_geometry_correction: false }, 'ok',
    t => /use_geometry_correction: false, use_finite_medium_correction: false/.test(t) || t.slice(0, 160)],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => { const n = ncLines(y); return (n && /use_geometry_correction: false/.test(n.lines.join('\n')) && /use_finite_medium_correction: false/.test(n.lines.join('\n'))) || '値が違う'; }],
  ['7 引数なし（既定に戻す）', 'poker_setNeutronCorrection', {}, 'ok'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) => ncLines(y) === null || '消えていない'],
  ['  getNeutronCorrection', 'poker_getNeutronCorrection', {}, 'ok',
    t => (/"neutron_correction": null/.test(t) && /"use_finite_medium_correction": true/.test(t)) || t.slice(0, 160)],
  ['6 既定（F true）から G だけ false（F は true のまま）', 'poker_setNeutronCorrection', { use_geometry_correction: false }, 'ok',
    t => (/use_geometry_correction: false, use_finite_medium_correction: true/.test(t) && /F だけ有効/.test(t)) || t.slice(0, 160)],
  ['3 G false・F true を明示（2.3.4 から書ける）', 'poker_setNeutronCorrection', { use_geometry_correction: false, use_finite_medium_correction: true }, 'ok',
    t => /use_geometry_correction: false, use_finite_medium_correction: true/.test(t) || t.slice(0, 160)],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => { const n = ncLines(y); return (n && !/use_enclosure_correction/.test(n.lines.join('\n'))) || 'E を書いた（指定していない）'; }],
  ['8 E false（POKER 2.3.5）', 'poker_setNeutronCorrection', { use_enclosure_correction: false }, 'ok',
    t => /use_geometry_correction: false, use_finite_medium_correction: true, use_enclosure_correction: false/.test(t) || t.slice(0, 160)],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok',
    (t, y) => { const n = ncLines(y); return (n && /use_enclosure_correction: false/.test(n.lines.join('\n'))) || '書かれていない'; }],
  ['  getNeutronCorrection', 'poker_getNeutronCorrection', {}, 'ok',
    t => /"use_enclosure_correction": false/.test(t) || t.slice(0, 200)],
  ['  計算（E false）', 'poker_executeCalculation', { yaml_file: Y, summary_options: { show_total_dose: true } }, 'ok',
    () => { sumE = readSums(); return sumE.length > 0 || 'summary が無い'; }],
  ['8 G を true に（E は false のまま残る）', 'poker_setNeutronCorrection', { use_geometry_correction: true }, 'ok',
    t => /use_geometry_correction: true, use_finite_medium_correction: true, use_enclosure_correction: false/.test(t) || t.slice(0, 160)],
  ['3 E が真偽値でない', 'poker_setNeutronCorrection', { use_enclosure_correction: 1 }, 'error'],
];

const env = { ...process.env, POKER_MCP_HOME: T, POKER_INSTALL_PATH: POKER_DIR,
  PATH: (IS_WINDOWS ? POKER_DIR.replace(/\//g, '\\') : POKER_DIR) + path.delimiter + process.env.PATH };
const proc = spawn(process.execPath, ['src/mcp_server_stdio_v4.js'], { env, stdio: ['pipe', 'pipe', 'ignore'] });
let buf = '';
proc.stdout.on('data', d => buf += d);
const res = {};
const waitFor = async id => {
  for (let k = 0; k < 600; k++) {
    for (const l of buf.split('\n')) {
      if (!l.trim()) continue;
      try { const o = JSON.parse(l); if (o.id !== undefined) res[o.id] = o; } catch (e) { /* 途中の行 */ }
    }
    if (res[id]) return;
    await new Promise(r => setTimeout(r, 100));
  }
};
const send = o => proc.stdin.write(JSON.stringify(o) + '\n');
const text = o => {
  if (!o || !o.result) return '';
  let t = o.result.content[0].text;
  try { const j = JSON.parse(t); if (j.content && j.content[0]) t = j.content[0].text; } catch (e) { /* そのまま */ }
  return t;
};

send({ jsonrpc: '2.0', id: 1, method: 'initialize',
  params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '1' } } });
await waitFor(1);
send({ jsonrpc: '2.0', method: 'notifications/initialized' });

let ng = 0;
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
  const pass = got === want && extra === true;
  if (!pass) ng++;
  const detail = o && o.error ? o.error.message : t;
  console.log((pass ? 'OK ' : 'NG ') + label.padEnd(32),
    (got + ' ' + (extra === true ? '' : '[' + extra + '] ') + detail.replace(/\s+/g, ' ')).slice(0, 150));
}
proc.stdin.end();
await new Promise(r => proc.on('close', r));

// 5 の計算の summary（G true・F false の行）
const found = [];
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/summary/i.test(e.name)) found.push(p); } };
walk(T);
const sum = found.map(f => fs.readFileSync(f, 'utf8')).join('\n');
// 2.3.5: summary の行に use_enclosure_correction が増えた（2.3.4 までの POKER では無い）
const okSum = /neutron_correction: \{ use_geometry_correction: true, use_finite_medium_correction: false(, use_enclosure_correction: true)? \}/.test(sum5);
console.log((okSum ? 'OK ' : 'NG ') + 'summary の neutron_correction の行（G true・F false）' + (found.length ? '' : '（summary が見つからない）'));
if (!okSum) ng++;
// 8 の計算（G false・F true・E false）。POKER 2.3.5 以降でだけ出る
const okSumE = /neutron_correction: \{ use_geometry_correction: false, use_finite_medium_correction: true, use_enclosure_correction: false \}/.test(sumE);
console.log((okSumE ? 'OK ' : 'NG ') + 'summary の neutron_correction の行（G false・F true・E false、POKER 2.3.5）');
if (!okSumE) ng++;
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);
