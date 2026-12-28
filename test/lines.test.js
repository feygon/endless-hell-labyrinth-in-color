const assert = require('node:assert');
const path = require('path');
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

const A = [0, 0], B = [4, 0], C = [4, 4], D = [0, 4];

module.exports = {
  'linesFromPath: the old saved path becomes one line per step, ending at its last dot': () => {
    assert.deepStrictEqual(hl.linesFromPath([A, B, C]), { segs: [[A, B], [B, C]], end: C });
    assert.deepStrictEqual(hl.linesFromPath([A]), { segs: [], end: A });
    assert.deepStrictEqual(hl.linesFromPath(null), { segs: [], end: null });
    assert.deepStrictEqual(hl.linesFromPath([A, A, B]), { segs: [[A, B]], end: B });
  },
  'addLine: a click joins the last dot to the new one; the first click only sets where lines start': () => {
    let l = hl.addLine({ segs: [], end: null }, A);
    assert.deepStrictEqual(l, { segs: [], end: A });
    l = hl.addLine(l, B);
    assert.deepStrictEqual(l, { segs: [[A, B]], end: B });
    assert.deepStrictEqual(hl.addLine(l, B), l);   // the same dot twice adds nothing
  },
  'undoLine: takes back the newest line left, and lines start again from its first dot': () => {
    assert.deepStrictEqual(hl.undoLine({ segs: [[A, B], [B, C]], end: C }), { segs: [[A, B]], end: B });
    assert.deepStrictEqual(hl.undoLine({ segs: [], end: A }), { segs: [], end: null });
  },
  'removeLine: drops one line, so Undo no longer reaches it; the next click still starts from the last dot': () => {
    const l = hl.removeLine({ segs: [[A, B], [B, C], [C, D]], end: D }, 1);
    assert.deepStrictEqual(l, { segs: [[A, B], [C, D]], end: D });
    assert.deepStrictEqual(hl.undoLine(l), { segs: [[A, B]], end: C });
  },
  'lineAt: the line within 6 px of the mouse, else -1': () => {
    const v = { b0: 0, b1: 0, s: 10 }, segs = [[A, B], [B, C]];   // A-B runs from (5, 5) to (45, 5) on screen
    assert.strictEqual(hl.lineAt(segs, 25, 9, v), 0);
    assert.strictEqual(hl.lineAt(segs, 49, 25, v), 1);
    assert.strictEqual(hl.lineAt(segs, 25, 25, v), -1);
    assert.strictEqual(hl.lineAt(segs, 60, 5, v), -1);   // past the end of the line
  },
  'lineLoops: any closed loop among the lines left; breaking it removes it': () => {
    const square = [[A, B], [B, C], [C, D], [D, A]];
    const loops = hl.lineLoops(square);
    assert.strictEqual(loops.length, 1);
    assert.deepStrictEqual(hl.hullCentre(loops[0]), [2, 2]);
    assert.strictEqual(hl.lineLoops(hl.removeLine({ segs: square, end: A }, 1).segs).length, 0);
    assert.strictEqual(hl.lineLoops([[A, B], [B, A]]).length, 0);   // back and forth encloses nothing
    assert.strictEqual(hl.lineLoops([[A, B], [C, D], [D, A], [B, C]]).length, 1);   // order does not matter
  },
  'lineLoops: two loops sharing a line each come out as their own small loop': () => {
    const E = [-4, 2];   // triangle A-B-C, then triangle A-C-E on the shared line C-A
    const loops = hl.lineLoops([[A, B], [B, C], [C, A], [C, E], [E, A]]);
    assert.strictEqual(loops.length, 2);
    assert.deepStrictEqual(loops.map(l => l.length), [3, 3]);
  },
  'lineLoops: a loop whose lines cross (a bow tie) is still a loop; dots in a row are not': () => {
    const bow = [[[0, 0], [2, 2]], [[2, 2], [2, 0]], [[2, 0], [0, 2]], [[0, 2], [0, 0]]];
    assert.strictEqual(hl.lineLoops(bow).length, 1);
    assert.strictEqual(hl.lineLoops([[[0, 0], [1, 1]], [[1, 1], [2, 2]], [[2, 2], [0, 0]]]).length, 0);
  },
  'hullCentre: the average of the corners of the outer convex hull, crossing or not': () => {
    assert.deepStrictEqual(hl.hullCentre([[0, 0], [2, 2], [2, 0], [0, 2]]), [1, 1]);   // bow tie
    assert.deepStrictEqual(hl.hullCentre([[0, 0], [6, 0], [3, 1], [6, 6], [0, 6]]), [3, 3]);   // the dent at (3, 1) is inside the hull
    assert.deepStrictEqual(hl.hullCentre([[0, 0], [4, 0], [2, 1], [4, 4], [2, 4], [0, 4]]), [2, 2]);   // (2, 4) lies on the hull's side, not a corner
  },
  'byElement: only the dots in rooms of the chosen elements; none chosen shows them all': () => {
    const el = c => c[0];   // the test's element of a dot: its x
    const cells = [[1, 0], [2, 0], [3, 0], [3, 5]];
    assert.deepStrictEqual(hl.byElement(cells, el, [3]), [[3, 0], [3, 5]]);
    assert.deepStrictEqual(hl.byElement(cells, el, [1, 2]), [[1, 0], [2, 0]]);
    assert.deepStrictEqual(hl.byElement(cells, el, []), cells);
  },
  'toolbarRows: the toolbar only shows while the map is on screen and zoomed out': () => {
    const map = { width: 800, height: 600 }, hidden = { width: 0, height: 0 };
    assert.deepStrictEqual(hl.toolbarRows(map, 30, true, true), { bar: true, show: true, lines: true });
    assert.deepStrictEqual(hl.toolbarRows(map, 30, false, true), { bar: true, show: true, lines: false });
    assert.deepStrictEqual(hl.toolbarRows(map, 30, true, false), { bar: true, show: false, lines: true });
    assert.strictEqual(hl.toolbarRows(map, 30, false, false).bar, false);
    assert.strictEqual(hl.toolbarRows(map, 120, true, true).bar, false);       // zoomed in: the page draws its own labels
    assert.strictEqual(hl.toolbarRows(hidden, 30, true, true).bar, false);     // accessible mode hides the map
  },
  'destLines: each portal in the lines with a known destination, once': () => {
    const dest = { '0,0': [50, 60, 'AAA', 'BBB'], '9,9': [1, 2, 'CCC', 'DDD'] };
    assert.deepStrictEqual(hl.destLines([[A, B], [B, A]], dest), [[A, [50, 60]]]);
    assert.deepStrictEqual(hl.destLines([], dest), []);
  }
};
