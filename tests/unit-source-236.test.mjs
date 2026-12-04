// 線源の単位など（POKER 2.3.6）の通しテスト
//
//   node tests/unit-source-236.test.mjs [POKER 2.3.6 の POKER_CUI.exe があるフォルダ]
//
// 検証すること:
//   1. unit に radioactivity が無くても getUnit が通る（必須は length・angle・density）
//   2. 光子のエネルギ線を emission [1/s] で、群スペクトル（group_bounds）で、核種を radioactivity で足せる（1 つの線源に混ぜても良い）
//   3. radioactivity を使う線源があるのに unit.radioactivity が無いと、getUnit が知らせる（integrity: radioactivity-missing）
//   4. updateUnit で radioactivity: MBq・energy: keV を足せる。getUnit が返す
//   5. radioactivity と emission の両方、群の数の食い違い、光子の核種に emission は止まる
//   6. radioactivity の線源があるうちは setParticle neutron が止まる
//   7. 計算（POKER 2.3.6 の POKER_CUI）が通り、summary に入力の単位の注記・emission・群の注記が出る
//   8. analyzeUnitConversion・validateUnitIntegrity が 3 キーの単位で通る
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';

import { POKER_INSTALL_DIR as DEFAULT_POKER_DIR } from '../src/utils/paths.js';

const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release'
                 : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const T = path.join(os.tmpdir(), 'poker_test_unit236_tmp').replace(/\\/g, '/');
fs.rmSync(T, { recursive: true, force: true });
fs.mkdirSync(T + '/tasks', { recursive: true });
fs.writeFileSync(T + '/tasks/poker.yaml', [
  'unit: { length: cm, angle: degree, density: g/cm3 }',
  'body:',
  '  - { name: slab, type: RPP, min: -200 0 -200, max: 200 30 200 }',
  'zone:',
  '  - { body_name: slab, material: Iron, density: 7.86 }',
  '  - { body_name: ATMOSPHERE, material: VOID }',
  'transform: []',
  'buildup_factor:',
  '  - { material: Iron, use_slant_correction: false, use_finite_medium_correction: false }',
  'source: []',
  'detector:',
  '  - name: d',
  '    origin: 0 40 0',
  '    show_path_trace: false',
  ''
].join('\n'), 'utf8');

// energy・group_bounds は keV（下の updateUnit で energy: keV にする）、radioactivity は MBq
const lines = { name: 'e1', type: 'POINT', position: '0 -1 0', inventory: [{ energy: 1000, spectrum: 0.6, emission: 1e9 }, { energy: 2000, emission: 4e8 }], cutoff_rate: 0.0001 };
const group = { name: 'g1', type: 'POINT', position: '0 -1 0', inventory: [{ group_bounds: [500, 1000, 3000], spectrum: [0.3, 0.7], emission: 1e9 }], cutoff_rate: 0.0001 };
const mixed = { name: 'm1', type: 'POINT', position: '0 -1 0',
  inventory: [{ nuclide: 'Co60', radioactivity: 2 }, { energy: 1500, spectrum: 0.5, radioactivity: 2 }, { group_bounds: '100 500', spectrum: '1', emission: 1e8 }], cutoff_rate: 0.0001 };
const calls = [
  // [ラベル, ツール, 引数, 期待: 'ok' | 'error', 結果の文に含むはずの語（任意）]
  ['1 getUnit（radioactivity なし）', 'poker_getUnit', {}, 'ok', /"integrity":\s*"complete"/],
  ['2 光子のエネルギ線（emission）', 'poker_proposeSource', lines, 'ok'],
  ['2 群スペクトル（emission）', 'poker_proposeSource', group, 'ok'],
  ['2 核種・エネルギ線・群を混ぜた線源', 'poker_proposeSource', mixed, 'ok'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok'],
  ['3 getUnit（radioactivity が要る）', 'poker_getUnit', {}, 'ok', /radioactivity-missing/],
  ['4 updateUnit MBq・keV', 'poker_updateUnit', { radioactivity: 'MBq', energy: 'keV' }, 'ok'],
  ['  applyChanges', 'poker_applyChanges', {}, 'ok'],
  ['4 getUnit', 'poker_getUnit', {}, 'ok', /"energy":\s*"keV"[\s\S]*"integrity":\s*"complete"|"integrity":\s*"complete"[\s\S]*keV/],
  ['5 radioactivity と emission の両方', 'poker_proposeSource',
    { name: 'x1', type: 'POINT', position: '0 0 0', inventory: [{ energy: 1000, spectrum: 1, radioactivity: 1, emission: 1e9 }], cutoff_rate: 0.0001 }, 'error'],
  ['5 群の数の食い違い', 'poker_proposeSource',
    { name: 'x2', type: 'POINT', position: '0 0 0', inventory: [{ group_bounds: [500, 1000], spectrum: [0.5, 0.5], emission: 1e9 }], cutoff_rate: 0.0001 }, 'error'],
  ['5 光子の核種に emission', 'poker_proposeSource',
    { name: 'x3', type: 'POINT', position: '0 0 0', inventory: [{ nuclide: 'Co60', emission: 1e9 }], cutoff_rate: 0.0001 }, 'error'],
  ['6 setParticle neutron（radioactivity の線源あり）', 'poker_setParticle', { particle: 'neutron' }, 'error'],
  ['7 計算', 'poker_executeCalculation', { yaml_file: T + '/tasks/poker.yaml', summary_options: { show_total_dose: true, show_parameters: true, show_source_data: true } }, 'ok'],
  ['8 analyzeUnitConversion', 'poker_analyzeUnitConversion', { targetUnits: { length: 'm', angle: 'degree', density: 'g/cm3' } }, 'ok'],
  ['8 validateUnitIntegrity', 'poker_validateUnitIntegrity', {}, 'ok'],
];

const msgs = [
  JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize',
    params: { protocolVersion: '2024-11-05', capabilities: {}, clientInfo: { name: 't', version: '1' } } }),
  JSON.stringify({ jsonrpc: '2.0', method: 'notifications/initialized' }),
];
calls.forEach(([, name, args], i) => msgs.push(JSON.stringify({ jsonrpc: '2.0', id: i + 10, method: 'tools/call', params: { name, arguments: args } })));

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
proc.stdin.write(msgs[0] + '\n'); await waitFor(1);
proc.stdin.write(msgs[1] + '\n');
for (let i = 0; i < calls.length; i++) { proc.stdin.write(msgs[i + 2] + '\n'); await waitFor(i + 10); }
proc.stdin.end();
await new Promise(r => proc.on('close', r));

const text = o => {
  if (!o || !o.result) return '';
  let t = o.result.content[0].text;
  try { const j = JSON.parse(t); if (j.content && j.content[0]) t = j.content[0].text; } catch (e) { /* そのまま */ }
  return t;
};
let ng = 0;
calls.forEach(([label, name, , want, must], i) => {
  const o = res[i + 10];
  const isErr = !o || !!o.error || (o.result && o.result.isError) || /"success":\s*false|エラー|Error/.test(text(o).slice(0, 200));
  const got = isErr ? 'error' : 'ok';
  const detail = o && o.error ? o.error.message : text(o);
  const okMust = !must || must.test(detail);
  if (got !== want || !okMust) ng++;
  console.log((got === want && okMust ? 'OK ' : 'NG ') + label.padEnd(34), (got + ' ' + detail.replace(/\s+/g, ' ')).slice(0, 170));
});
const y = fs.readFileSync(T + '/tasks/poker.yaml', 'utf8');
const okYaml = /radioactivity:\s*MBq/.test(y) && /energy:\s*keV/.test(y) && /group_bounds/.test(y) && /emission/.test(y);
console.log((okYaml ? 'OK ' : 'NG ') + 'YAML に unit の MBq・keV、group_bounds、emission');
if (!okYaml) ng++;
const found = [];
const walk = d => { for (const e of fs.readdirSync(d, { withFileTypes: true })) {
  const p = path.join(d, e.name); if (e.isDirectory()) walk(p); else if (/summary/i.test(e.name)) found.push(p); } };
walk(T);
const sum = found.map(f => fs.readFileSync(f, 'utf8')).join('\n');
console.log('   summary: ' + (found.join(', ') || '(見つからない)'));
const okSum = /input: MBq/.test(sum) && /input: keV/.test(sum) && /# group 1:/.test(sum) && /emission:/.test(sum) && /rate:/.test(sum);
console.log((okSum ? 'OK ' : 'NG ') + 'summary に入力の単位の注記・群の注記・emission・rate');
if (!okSum) ng++;
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);

