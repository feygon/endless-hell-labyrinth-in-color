const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

// 7x7 map: open rooms form a 3x3 ring at (2..4, 2..4) around one closed room at (3, 3).
const SIZE = 7, CENTER = 3 * SIZE + 3, BOX = [2, 2, 4, 4];
function ring() {
  const open = new Uint8Array(SIZE * SIZE);
  for (let y = 2; y <= 4; y++) for (let x = 2; x <= 4; x++) if (y * SIZE + x !== CENTER) open[y * SIZE + x] = 1;
  return open;
}
// Edges touching the centre room's square [3, 4] x [3, 4].
const aroundCenter = e => Math.min(e[0], e[2]) >= 3 && Math.max(e[0], e[2]) <= 4
  && Math.min(e[1], e[3]) >= 3 && Math.max(e[1], e[3]) <= 4;

module.exports = {
  'grid: the shared sides of open rooms, merged into runs': () => {
    const open = new Uint8Array(25);
    for (let y = 1; y <= 2; y++) for (let x = 1; x <= 2; x++) open[y * 5 + x] = 1;
    assert.deepStrictEqual(hl.gridRuns(open, 5, [1, 1, 2, 2]), [[1, 2, 3, 2], [2, 1, 2, 3]]);
  },
  'grid: no line beside a closed room': () => {
    const runs = hl.gridRuns(ring(), SIZE, BOX);
    assert.strictEqual(runs.filter(aroundCenter).length, 0);
    assert.ok(runs.length > 0);
  },
  'a one-room hole is a pocket, not outside': () => {
    const a = hl.hullAreas(ring(), SIZE, 100);
    assert.strictEqual(a.outside[CENTER], 0);
    assert.strictEqual(a.area[CENTER], 1);
    assert.ok(a.frontier.includes(CENTER));
  },
  'a pocket with no door is a void: no walls or gaps': () => {
    const open = ring(), a = hl.hullAreas(open, SIZE, 100);
    const e = hl.hullEdges(open, a, new Uint8Array(SIZE * SIZE), SIZE, BOX);
    assert.strictEqual(e.walls.filter(aroundCenter).length, 0);
    assert.strictEqual(e.gaps.length, 0);
  },
  'a pocket with a door gets walls and a gap': () => {
    const open = ring(), a = hl.hullAreas(open, SIZE, 100), doors = new Uint8Array(SIZE * SIZE);
    doors[CENTER] = 1;   // the open room north of it has a door into it
    const e = hl.hullEdges(open, a, doors, SIZE, BOX);
    assert.deepStrictEqual(e.gaps, [[3, 3, 4, 3]]);
    assert.strictEqual(e.walls.filter(aroundCenter).length, 3);
  },
  'the outer hull is walled with or without doors': () => {
    const open = ring(), a = hl.hullAreas(open, SIZE, 100);
    const e = hl.hullEdges(open, a, new Uint8Array(SIZE * SIZE), SIZE, BOX);
    assert.ok(e.walls.some(w => w[0] === 2 && w[2] === 5 && w[1] === 2 && w[3] === 2), 'north wall of the ring');
  },
  'big holes stay outside (HOLE_MIN unchanged)': () => {
    const open = ring(), a = hl.hullAreas(open, SIZE, 1);
    assert.strictEqual(a.outside[CENTER], 1);
    assert.strictEqual(a.area[CENTER], 0);
  }
};
