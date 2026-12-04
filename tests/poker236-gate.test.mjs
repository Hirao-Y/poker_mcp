// v1.20.0（POKER 2.3.6）: 光子の emission・group_bounds・単位の energy/emission を書くとき、
// poker_cui --schema で POKER 2.3.6 以降か確かめる。古ければ止め、確かめられなければ注意だけ。
import assert from 'node:assert/strict';
import { inventoryNeeds236, unitNeeds236, requirePoker236, _resetPoker236Cache } from '../src/mcp/handlers/pokerVersionCheck.js';

const schema236 = JSON.stringify({ $id: 'https://example/poker-input-2.3.6.schema.json',
  $defs: { photonInventoryItem: { properties: { group_bounds: {}, emission: {} } } } });
const schema235 = JSON.stringify({ $id: 'https://example/poker-input-2.3.5.schema.json',
  $defs: { photonInventoryItem: { properties: { radioactivity: {} } } } });
const run = s => async () => s;
const fail = async () => { throw new Error('no poker_cui'); };

// 何が 2.3.6 を要るか
assert.deepEqual(inventoryNeeds236([{ nuclide: 'Co-60', radioactivity: 1 }], 'photon'), []);
assert.deepEqual(inventoryNeeds236([{ energy: 1, emission: 5 }], 'photon'), ['光子の放出率（emission）']);
assert.deepEqual(inventoryNeeds236([{ energy: 1, emission: 5 }], 'neutron'), []);   // 中性子の emission は 2.3.5 から
assert.deepEqual(inventoryNeeds236('[{"group_bounds":"1 2","spectrum":"1","emission":3}]', 'neutron'), ['群スペクトル（group_bounds）']);
assert.deepEqual(unitNeeds236({ length: 'cm', energy: 'keV' }), ['unit の energy']);
assert.deepEqual(unitNeeds236({ length: 'cm' }), []);

// 要るものが無ければ poker_cui を呼ばない
assert.equal(await requirePoker236([], fail), null);

// 古い POKER なら止める
_resetPoker236Cache();
await assert.rejects(() => requirePoker236(['光子の放出率（emission）'], run(schema235)), /2\.3\.5.*POKER 2\.3\.6 以降が必要/);

// 呼べなければ注意だけ
_resetPoker236Cache();
const note = await requirePoker236(['unit の energy'], fail);
assert.match(note, /確かめていません/);

// 2.3.6 なら通る（覚えるので 2 回目は呼ばない）
_resetPoker236Cache();
assert.equal(await requirePoker236(['群スペクトル（group_bounds）'], run(schema236)), null);
assert.equal(await requirePoker236(['群スペクトル（group_bounds）'], fail), null);

console.log('poker236-gate: 全て OK');
