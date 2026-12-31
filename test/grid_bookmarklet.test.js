const assert = require('node:assert');
const path = require('path'), fs = require('fs');
const dir = path.join(__dirname, '..', 'relay', 'hell_labyrinth');
const { gridSegments } = require(path.join(dir, 'grid_bookmarklet_src.js'));

const openSet = keys => (gx, gy) => keys.includes(gx + ',' + gy);

module.exports = {
  'grid bookmarklet: a 2x2 block of open rooms gets the 4 inner sides, none on the outside': () => {
    const segs = gridSegments(0, 0, 10, 100, 100, openSet(['0,0', '1,0', '0,1', '1,1']));
    assert.deepStrictEqual(segs.map(String).sort(), [[10, 0, 10, 10], [0, 10, 10, 10], [10, 10, 20, 10], [10, 10, 10, 20]].map(String).sort());
  },
  'grid bookmarklet: no line next to a closed room': () => {
    assert.deepStrictEqual(gridSegments(0, 0, 10, 100, 100, openSet(['0,0', '2,0'])), []);
  },
  'grid bookmarklet: nothing below 6 px rooms (the package\'s rule)': () => {
    assert.deepStrictEqual(gridSegments(0, 0, 5, 100, 100, () => true), []);
  },
  'grid bookmarklet: only rooms on screen (plus a margin of one) are checked': () => {
    let calls = 0;
    gridSegments(-5000, -5000, 10, 60, 60, () => { calls++; return true; });
    assert.ok(calls > 0 && calls <= 10 * 10, 'checked ' + calls + ' rooms');
  },
  'grid bookmarklet: positions follow the map (room (0, 0) at 100, 50, rooms 20 px)': () => {
    assert.deepStrictEqual(gridSegments(100, 50, 20, 400, 400, openSet(['0,0', '1,0'])), [[120, 50, 120, 70]]);
  },
  'grid bookmarklet: bookmarklet_grid.txt is built from the source and is one javascript: line': () => {
    const txt = fs.readFileSync(path.join(dir, 'bookmarklet_grid.txt'), 'utf8');
    assert.ok(txt.startsWith('javascript:') && !txt.includes('\n') && !txt.includes('#'));
    assert.ok(txt.includes('function gridSegments') && txt.includes('gridBookmarklet()'));
    assert.strictEqual(txt, require('./build_grid_bookmarklet.js').build());
  },
};
