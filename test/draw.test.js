const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

// A Path2D and 2D context that only count what is drawn.
global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
function ctx() {
  const c = { fills: [], strokes: 0, texts: 0 };
  ['setTransform', 'clearRect', 'save', 'restore', 'strokeText'].forEach(m => { c[m] = () => {}; });
  c.fillText = () => { c.texts++; };
  c.fill = p => { c.fills.push(p.n); };
  c.styles = [];
  c.stroke = () => { c.strokes++; c.styles.push(c.strokeStyle); };
  return c;
}
const view = s => ({ b0: 0, b1: 0, s: s, k: 1, w: 800, h: 600 });
const data = glowDoors => ({ items: [['A Gem Vein', '#00f', 1, 1], ['A Gem Vein', '#00f', 2, 1], ['A Whiteboard', '#080', 3, 1]],
  digs: [[4, 1]], digColor: '#03d', towers: [], towerColor: '#e00', reddots: true, glowDoors: glowDoors });

module.exports = {
  'dots are one fill per color': () => { const g = ctx(); hl.drawFinds(g, data(false), view(20)); assert.deepStrictEqual(g.fills.sort(), [1, 1, 2]); },
  'no Dig through dots under the glow': () => { const g = ctx(); hl.drawFinds(g, data(true), view(20)); assert.deepStrictEqual(g.fills.sort(), [1, 2]); },
  'text at zoom 40 to 120': () => { const g = ctx(); hl.drawFinds(g, data(false), view(60)); assert.strictEqual(g.texts, 4); },
  'clicked rooms are left out until the data catches up': () => {
    const g = ctx(), d = data(false); d.hide = [[1, 1], [4, 1]]; d.towers = [[7, 7]]; d.hide.push([7, 7]);
    hl.drawFinds(g, d, view(20));
    assert.deepStrictEqual(g.fills.sort(), [0, 1, 1]);   // a gem vein and the whiteboard remain; the hidden tower leaves an empty path
  },
  'markers: portals in one blue fill, then towers in one red fill on top, below zoom 120': () => {
    const g = ctx(); hl.drawMarkers(g, { towers: [[1, 1], [9, 9]], portals: [[3, 3], [4, 4], [5, 5]], towerColor: '#e00', portalColor: '#26f' }, view(30));
    assert.deepStrictEqual(g.fills, [3, 2]);   // portals first, towers drawn on top
  },
  'markers: a hovered portal with a known destination adds a line and a ring': () => {
    const g = ctx(); hl.drawMarkers(g, { towers: [], portals: [[3, 3]], towerColor: '#e00', portalColor: '#26f', hover: { from: [3, 3], to: [50, 60] } }, view(30));
    assert.ok(g.strokes >= 2);
  },
  'markers: tower lines join the clicked towers in order, one segment per step': () => {
    const g = ctx(); hl.drawMarkers(g, { towers: [[1, 1], [5, 5], [9, 1]], portals: [], towerColor: '#e00', portalColor: '#26f', path: [[1, 1], [5, 5], [9, 1]] }, view(30));
    assert.ok(g.strokes >= 2);
  },
  'lines: portal-to-portal segments blue, tower and mixed segments red': () => {
    const g = ctx();
    hl.drawMarkers(g, { towers: [[1, 1]], portals: [[3, 3], [5, 5]], towerColor: '#e00', portalColor: '#26f', path: [[3, 3], [5, 5], [1, 1]] }, view(30));
    assert.ok(g.styles.includes('#26f') && g.styles.includes('#e00'));
    const h = ctx();
    hl.drawMarkers(h, { towers: [[1, 1], [2, 2]], portals: [], towerColor: '#e00', portalColor: '#26f', path: [[1, 1], [2, 2]] }, view(30));
    assert.ok(!h.styles.includes('#26f'));
  },
  'closedLoops: each return to an earlier dot closes a loop; an open path has none': () => {
    assert.deepStrictEqual(hl.closedLoops([[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]]), [[[0, 0], [4, 0], [4, 4], [0, 4]]]);
    assert.deepStrictEqual(hl.closedLoops([[0, 0], [4, 0], [4, 4]]), []);
    assert.strictEqual(hl.closedLoops([[0, 0], [2, 0], [2, 2], [0, 0], [5, 5], [6, 5], [5, 6], [5, 5]]).length, 2);
    assert.deepStrictEqual(hl.closedLoops([[0, 0], [3, 3], [0, 0]]), []);   // back and forth encloses nothing
  },
  'polygonCentre: the centre of the enclosed area': () => {
    assert.deepStrictEqual(hl.polygonCentre([[0, 0], [4, 0], [4, 4], [0, 4]]), [2, 2]);
    const c = hl.polygonCentre([[0, 0], [6, 0], [0, 6]]); assert.ok(Math.abs(c[0] - 2) < 1e-9 && Math.abs(c[1] - 2) < 1e-9);
  },
  'markers: the loop circle is fixed to the map (radius hullR rooms), so it grows with the zoom': () => {
    let r = 0; global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc(x, y, rr) { this.n++; r = rr; } };
    const d = { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f', path: [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], hullR: 3 };
    hl.drawMarkers(ctx(), d, view(200)); assert.strictEqual(r, 600);
    hl.drawMarkers(ctx(), d, view(2)); assert.strictEqual(r, 6);
    global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
  },
  'markers: a closed loop gets a circle at its centre, even at zoom 120 and up': () => {
    const d = { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f', path: [[0, 0], [4, 0], [4, 4], [0, 4], [0, 0]], hullR: 3 };
    const g = ctx(); hl.drawMarkers(g, d, view(200)); assert.ok(g.strokes >= 2 && g.styles.includes('#fff'));
    const h = ctx(); hl.drawMarkers(h, Object.assign({}, d, { path: [[0, 0], [4, 0], [4, 4]] }), view(200)); assert.strictEqual(h.strokes, 0);
  },
  'addToPath adds a tower, but not the same one twice in a row': () => {
    assert.deepStrictEqual(hl.addToPath([[1, 1]], [5, 5]), [[1, 1], [5, 5]]);
    assert.deepStrictEqual(hl.addToPath([[1, 1]], [1, 1]), [[1, 1]]);
    assert.deepStrictEqual(hl.addToPath([], [2, 3]), [[2, 3]]);
  },
  'no markers from zoom 120 up, or with no data': () => {
    let g = ctx(); hl.drawMarkers(g, { towers: [[1, 1]], portals: [[2, 2]], towerColor: '#e00', portalColor: '#26f' }, view(120)); assert.strictEqual(g.fills.length, 0);
    g = ctx(); hl.drawMarkers(g, null, view(30)); assert.strictEqual(g.fills.length, 0);
  },
  'markerAt: the nearest marker within reach of the mouse, else null': () => {
    const v = { b0: 0, b1: 0, s: 30 }, list = [{ kind: 'tower', gx: 1, gy: 1 }, { kind: 'portal', gx: 3, gy: 3 }];
    assert.strictEqual(hl.markerAt(list, 46, 44, v).kind, 'tower');
    assert.strictEqual(hl.markerAt(list, 104, 106, v).kind, 'portal');
    assert.strictEqual(hl.markerAt(list, 300, 300, v), null);
  },
  'nothing at zoom 120 and up': () => { const g = ctx(); hl.drawFinds(g, data(false), view(130)); assert.strictEqual(g.texts + g.fills.length, 0); },
  'grid only from zoom 6, and only when switched on': () => {
    const d = (on, grid) => ({ walls: [[0, 0, 1, 0], [], [], []], gaps: [], grid: grid, parts: { glow: false, ticks: false, close: true, grid: on } });
    const n = (dd, s) => { const g = ctx(); hl.drawOutline(g, dd, view(s)); return g.strokes; };
    assert.strictEqual(n(d(true, [0, 1, 1, 1]), 6), n(d(true, []), 6) + 1);
    assert.strictEqual(n(d(true, [0, 1, 1, 1]), 5), n(d(true, []), 5));
    assert.strictEqual(n(d(false, [0, 1, 1, 1]), 20), n(d(false, []), 20));
  },
  'outline only at close zoom when switched on': () => {
    const d = c => ({ walls: [[0, 0, 1, 0], [], [], []], gaps: [], parts: { glow: true, ticks: true, close: c } });
    let g = ctx(); hl.drawOutline(g, d(false), view(60)); assert.strictEqual(g.strokes, 0);
    g = ctx(); hl.drawOutline(g, d(true), view(60)); assert.ok(g.strokes > 0);
  }
};
