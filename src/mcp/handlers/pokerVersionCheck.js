// mcp/handlers/pokerVersionCheck.js
// v1.20.0（POKER 2.3.6）: 線源の放出率（光子の emission）・群スペクトル（group_bounds）、
//   単位の energy・emission に、計算に使う poker_cui が対応しているか。
//   poker_cui --schema の入力スキーマに $defs.photonInventoryItem.properties.group_bounds が
//   あれば 2.3.6 以降とみなす（2.3.5 には group_bounds がどこにも無い）。
//   古い POKER では計算の段階で「知らない項目」として止まり原因が分かりにくいため、提案の時点で止める。
//   poker_cui を呼べず確かめられないときは止めない（YAML の編集だけなら POKER は要らない）。
import { PokerMcpError } from '../../utils/mcpErrors.js';
import { logger } from '../../utils/logger.js';
import { runSchema } from './schemaHandlers.js';

let known236 = false;   // 対応を確かめられたら覚える
export async function checkPoker236Support(run = runSchema) {
  if (known236) return { supported: true };
  let schema;
  try {
    schema = JSON.parse(await run('input'));
  } catch (e) {
    logger.warn('poker_cui --schema で POKER 2.3.6 の線源・単位への対応を確かめられませんでした', { error: e.message });
    return { supported: null, reason: e.message };
  }
  const id = String(schema.$id || '');
  const m = id.match(/poker-input-?([\d.]+)\.schema/);
  const version = m ? m[1] : ((schema['x-poker'] && schema['x-poker'].generator) || '不明');
  const ph = schema.$defs && schema.$defs.photonInventoryItem;
  const supported = !!(ph && ph.properties && ph.properties.group_bounds);
  if (supported) known236 = true;
  return { supported, version };
}

// inventory（JSON の文字列のときも）を並びに
function inventoryList(inv) {
  if (typeof inv === 'string') {
    try { inv = JSON.parse(inv); } catch (e) { return []; }
  }
  return Array.isArray(inv) ? inv : [];
}

// 線源の inventory のうち 2.3.6 が要るもの：群スペクトル（group_bounds）と、光子の放出率（emission）
export function inventoryNeeds236(inventory, particle) {
  const features = new Set();
  for (const it of inventoryList(inventory)) {
    if (!it || typeof it !== 'object') continue;
    if (it.group_bounds !== undefined) features.add('群スペクトル（group_bounds）');
    if (it.emission !== undefined && particle !== 'neutron') features.add('光子の放出率（emission）');
  }
  return [...features];
}

// 単位のうち 2.3.6 が要るもの：energy・emission
export function unitNeeds236(unit) {
  if (!unit || typeof unit !== 'object') return [];
  return ['energy', 'emission'].filter(k => unit[k] !== undefined && unit[k] !== null).map(k => `unit の ${k}`);
}

// 要るものがあれば確かめ、古い POKER なら止める。確かめられなかったときは注意の文を返す
export async function requirePoker236(features, run = runSchema) {
  if (!features || features.length === 0) return null;
  const c = await checkPoker236Support(run);
  const what = features.join('・');
  if (c.supported === false) {
    throw PokerMcpError.validationError(
      `この POKER（版 ${c.version}）は ${what} に対応していません。POKER 2.3.6 以降が必要です。` +
      'POKER を更新するか、放射能（radioactivity）とエネルギ線で書いてください。',
      'inventory', null);
  }
  return c.supported === null
    ? `poker_cui を呼べなかったため、POKER が ${what} に対応しているか確かめていません（POKER 2.3.6 以降が必要です）。`
    : null;
}

// 試験用：覚えた結果を消す
export function _resetPoker236Cache() { known236 = false; }
