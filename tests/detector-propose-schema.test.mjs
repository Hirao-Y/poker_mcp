// poker_proposeDetector の入力スキーマ（一番外側を平らな properties にした、v1.20.0）の試験
//
//   node tests/detector-propose-schema.test.mjs [POKER 2.3.5 以降の POKER_CUI があるフォルダ]
//
// 検証すること:
//   1. tools/list：すべてのツールの inputSchema の一番外側が type: object で properties を持ち、oneOf・anyOf・allOf・not を持たない
//      （一番外側の oneOf などは Claude などのクライアントで扱えず、引数が空に見える）。poker_proposeDetector の項目と必須
//   2. MCP の通し：点・grid・curve・curve＋extrude は受け付け、grid と curve の両方・curve の無い extrude・知らない項目・
//      show_path_trace の無いものは誤り。applyChanges の YAML に 4 つの検出器が入る
import fs from 'fs';
import path from 'path';
import os from 'os';
import { spawn } from 'child_process';
import { fileURLToPath } from 'url';
import { POKER_INSTALL_DIR as DEFAULT_POKER_DIR, POKER_CUI_NAME } from '../src/utils/paths.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
let ng = 0;
const ok = (cond, label, detail = '') => {
  console.log((cond ? 'OK  ' : 'NG  ') + label + (detail ? ' : ' + String(detail).replace(/\s+/g, ' ').slice(0, 160) : ''));
  if (!cond) ng++;
};

const IS_WINDOWS = process.platform === 'win32';
const POKER_DIR = process.argv[2]
  || (IS_WINDOWS ? 'C:/Users/yoshi/Desktop/poker177E/src230/GUI/bin/x64/Release' : (process.env.POKER_INSTALL_PATH || DEFAULT_POKER_DIR));
const cui = path.join(POKER_DIR, POKER_CUI_NAME);
const T = path.join(os.tmpdir(), 'poker_test_propose_schema_tmp').replace(/\\/g, '/');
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
  'detector: []',
  ''
].join('\n'), 'utf8');
const yaml = () => fs.readFileSync(Y, 'utf8');

const env = { ...process.env, POKER_MCP_HOME: T, POKER_INSTALL_PATH: POKER_DIR, POKER_MCP_ASYNC: '1',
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

// ---------------------------------------------------------------- 1. tools/list
console.log('=== 1. tools/list ===');
send({ jsonrpc: '2.0', id: 2, method: 'tools/list', params: {} });
await waitFor(2);
const tools = (res[2] && res[2].result && res[2].result.tools) || [];
const bad = tools.filter(t => {
  const s = t.inputSchema || {};
  return s.type !== 'object' || !s.properties || ['oneOf', 'anyOf', 'allOf', 'not'].some(k => k in s);
}).map(t => t.name);
ok(tools.length >= 45 && bad.length === 0, `すべてのツールの一番外側が type: object と properties（${tools.length} ツール）`, bad.join(', '));
const pd = tools.find(t => t.name === 'poker_proposeDetector');
const keys = pd ? Object.keys(pd.inputSchema.properties).sort().join(',') : '';
ok(keys === 'curve,extrude,grid,name,only_in,origin,show_path_trace,transform', 'poker_proposeDetector の項目', keys);
ok(pd && JSON.stringify(pd.inputSchema.required) === JSON.stringify(['name', 'origin', 'show_path_trace']) && pd.inputSchema.additionalProperties === false,
  'poker_proposeDetector の必須（name・origin・show_path_trace）と additionalProperties: false', pd && JSON.stringify(pd.inputSchema.required));

// ---------------------------------------------------------------- 2. MCP の通し
console.log(`=== 2. MCP の通し（POKER: ${cui}${fs.existsSync(cui) ? '' : '、無い'}） ===`);
const arc = { type: 'arc', center: '0 0 0', axis: '0 0 1', angle: 90, number: 5 };
const calls = [
  ['点', 'poker_proposeDetector', { name: 'p1', origin: '200 0 0', show_path_trace: false }, 'ok'],
  ['grid（線）', 'poker_proposeDetector', { name: 'line1', origin: '200 -100 0', grid: [{ edge: '0 200 0', number: 4 }], show_path_trace: false }, 'ok'],
  ['curve（円弧）', 'poker_proposeDetector', { name: 'arc1', origin: '200 0 0', curve: arc, show_path_trace: false }, 'ok'],
  ['curve＋extrude', 'poker_proposeDetector', { name: 'drum1', origin: '200 0 0', curve: arc, extrude: { edge: '0 0 300', number: 3 }, show_path_trace: false }, 'ok'],
  ['grid と curve の両方', 'poker_proposeDetector', { name: 'bad1', origin: '200 0 0', grid: [{ edge: '0 200 0', number: 4 }], curve: arc, show_path_trace: false }, 'error',
    t => /どちらか一方/.test(t) || t.slice(0, 120)],
  ['curve の無い extrude', 'poker_proposeDetector', { name: 'bad2', origin: '200 0 0', extrude: { edge: '0 0 300', number: 3 }, show_path_trace: false }, 'error',
    t => /curve と一緒/.test(t) || t.slice(0, 120)],
  ['知らない項目', 'poker_proposeDetector', { name: 'bad3', origin: '200 0 0', show_path_trace: false, radius: 5 }, 'error',
    t => /radius は書けません/.test(t) || t.slice(0, 120)],
  ['show_path_trace が無い', 'poker_proposeDetector', { name: 'bad4', origin: '200 0 0' }, 'error', t => /show_path_trace/.test(t) || t.slice(0, 120)],
  ['applyChanges', 'poker_applyChanges', {}, 'ok', (t, y) =>
    (['p1', 'line1', 'arc1', 'drum1'].every(n => new RegExp(`name: ${n}\\b`).test(y)) && !/bad\d/.test(y)) || y.slice(y.indexOf('detector'), y.indexOf('detector') + 300)],
];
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
  ok(got === want && extra === true, label.padEnd(24), (got + ' ' + (extra === true ? '' : '[' + extra + '] ') + (o && o.error ? o.error.message : t)));
}
proc.stdin.end();
await new Promise(r => proc.on('close', r));
console.log(ng === 0 ? '\n全て OK' : `\n${ng} 件 NG`);
process.exit(ng ? 1 : 0);
