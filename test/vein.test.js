const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

const E = (x, y, el) => ({ n: 'room ' + x + ',' + y, x: x, y: y, el: el });

module.exports = {
  'the first look records what is there with time 0': () => {
    const r = hl.veinSeen([E(1, 1, 'Hot'), E(2, 2, 'Cold')], null, 500);
    assert.deepStrictEqual(r.seen, { '1,1': 0, '2,2': 0 });
    assert.strictEqual(r.changed, true);
  },
  'an empty list does not count as the first look': () => {
    const r = hl.veinSeen([], null, 500);
    assert.strictEqual(r.seen, null);
    assert.strictEqual(r.changed, false);
  },
  'a vein not seen before is stamped with now': () => {
    const r = hl.veinSeen([E(1, 1, 'Hot'), E(3, 3, 'Hot')], { '1,1': 0 }, 900);
    assert.deepStrictEqual(r.seen, { '1,1': 0, '3,3': 900 });
    assert.strictEqual(hl.veinSeen([E(1, 1, 'Hot')], { '1,1': 0 }, 900).changed, false);
  },
  'newest per element ignores baseline veins; the latest stamp wins': () => {
    const seen = { '1,1': 0, '3,3': 900, '4,4': 950, '5,5': 100 };
    const p = hl.veinPins([E(1, 1, 'Hot'), E(3, 3, 'Hot'), E(4, 4, 'Hot'), E(5, 5, 'Cold')], seen);
    assert.strictEqual(p.newest.Hot.e.x, 4);
    assert.strictEqual(p.newest.Cold.e.x, 5);
    assert.strictEqual(p.newest.Spooky, undefined);
  },
  'furthest per element, including Default, by distance from 0,0': () => {
    const p = hl.veinPins([E(3, 4, 'Default'), E(-6, 8, 'Default'), E(1, 1, 'Hot')], {});
    assert.strictEqual(p.furthest.Default.e.x, -6);
    assert.strictEqual(p.furthest.Default.d, 100);
    assert.strictEqual(p.furthest.Hot.e.y, 1);
    assert.strictEqual(p.newest.Default, undefined);
  }
};
