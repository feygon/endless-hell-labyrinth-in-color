const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

// A Path2D and 2D context that only count what is drawn.
global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
function ctx() {
  const c = { fills: [], strokes: 0, texts: 0 };
  ['setTransform', 'clearRect', 'save', 'restore', 'strokeText', 'setLineDash'].forEach(m => { c[m] = () => {}; });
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
    const g = ctx(); hl.drawMarkers(g, { towers: [[1, 1], [5, 5], [9, 1]], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [[[1, 1], [5, 5]], [[5, 5], [9, 1]]] }, view(30));
    assert.ok(g.strokes >= 2);
  },
  'lines: portal-to-portal segments blue, tower and mixed segments red': () => {
    const g = ctx();
    hl.drawMarkers(g, { towers: [[1, 1]], portals: [[3, 3], [5, 5]], towerColor: '#e00', portalColor: '#26f', segs: [[[3, 3], [5, 5]], [[5, 5], [1, 1]]] }, view(30));
    assert.ok(g.styles.includes('#26f') && g.styles.includes('#e00'));
    const h = ctx();
    hl.drawMarkers(h, { towers: [[1, 1], [2, 2]], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [[[1, 1], [2, 2]]] }, view(30));
    assert.ok(!h.styles.includes('#26f'));
  },
  'markers: the loop circle is fixed to the map (radius hullR rooms), so it grows with the zoom': () => {
    let r = 0; global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc(x, y, rr) { this.n++; r = Math.max(r, rr); } };
    const d = { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [[[0, 0], [4, 0]], [[4, 0], [4, 4]], [[4, 4], [0, 4]], [[0, 4], [0, 0]]], hullR: 3 };
    hl.drawMarkers(ctx(), d, view(200)); assert.strictEqual(r, 600);
    r = 0; hl.drawMarkers(ctx(), d, view(2)); assert.strictEqual(r, 6);
    global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
  },
  'markers: the loop ring has a white dot at its exact center: a third of the ring, never over 4 px': () => {
    let radii = [], fills = [];
    global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc(x, y, rr) { this.n++; radii.push(rr); } };
    const d = { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f',
      segs: [[[0, 0], [4, 0]], [[4, 0], [4, 4]], [[4, 4], [0, 4]], [[0, 4], [0, 0]]], hullR: 3 };
    const g = ctx(); g.fill = () => { fills.push(g.fillStyle); };
    hl.drawMarkers(g, d, view(200)); assert.ok(radii.includes(600) && radii.includes(4)); assert.ok(fills.includes('#fff'));
    radii = []; hl.drawMarkers(ctx(), d, view(2)); assert.ok(radii.includes(6) && radii.includes(2));
    global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
  },
  'markers: only the first closed loop in the lines gets a ring': () => {
    let rings = 0; global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc(x, y, rr) { this.n++; if (rr === 600) rings++; } };
    const sq = (o) => [[[o, 0], [o + 4, 0]], [[o + 4, 0], [o + 4, 4]], [[o + 4, 4], [o, 4]], [[o, 4], [o, 0]]];
    hl.drawMarkers(ctx(), { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f', segs: sq(0).concat(sq(10)), hullR: 3 }, view(200));
    assert.strictEqual(rings, 1);
    global.Path2D = class { constructor() { this.n = 0; } moveTo() {} lineTo() {} arc() { this.n++; } };
  },
  'markers: a closed loop gets a circle at its centre, even at zoom 120 and up': () => {
    const d = { towers: [], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [[[0, 0], [4, 0]], [[4, 0], [4, 4]], [[4, 4], [0, 4]], [[0, 4], [0, 0]]], hullR: 3 };
    const g = ctx(); hl.drawMarkers(g, d, view(200)); assert.ok(g.strokes >= 2 && g.styles.includes('#fff'));
    const h = ctx(); hl.drawMarkers(h, Object.assign({}, d, { segs: [[[0, 0], [4, 0]], [[4, 0], [4, 4]]] }), view(200)); assert.strictEqual(h.strokes, 0);
  },
  'lines: a line between two portals stays blue when the portal dots are filtered out': () => {
    const g = ctx();
    hl.drawMarkers(g, { towers: [], portals: [], allPortals: [[3, 3], [5, 5]], towerColor: '#e00', portalColor: '#26f', segs: [[[3, 3], [5, 5]]] }, view(30));
    assert.ok(g.styles.includes('#26f') && !g.styles.includes('#e00'));
  },
  'lines: the hovered line is drawn again in yellow on top': () => {
    const d = { towers: [[1, 1], [5, 5]], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [[[1, 1], [5, 5]]] };
    const g = ctx(); hl.drawMarkers(g, d, view(30)); assert.ok(!g.styles.includes('#ffeb3b'));
    const h = ctx(); hl.drawMarkers(h, Object.assign({ hoverLine: 0 }, d), view(30)); assert.strictEqual(h.styles[h.styles.length - 1], '#ffeb3b');
  },
  'lines: the dot the next line starts from gets a white ring': () => {
    const d = { towers: [[1, 1]], portals: [], towerColor: '#e00', portalColor: '#26f', segs: [] };
    const g = ctx(); hl.drawMarkers(g, d, view(30)); const before = g.strokes;
    const h = ctx(); hl.drawMarkers(h, Object.assign({ end: [1, 1] }, d), view(30));
    assert.strictEqual(h.strokes, before + 2); assert.strictEqual(h.styles[h.styles.length - 1], '#fff');
  },
  'lines: destination lines are dashed blue with a ring where they lead': () => {
    let dashes = [];
    const d = { towers: [], portals: [[3, 3]], towerColor: '#e00', portalColor: '#26f', segs: [] };
    const g = ctx(); g.setLineDash = a => { dashes.push(a.length); }; hl.drawMarkers(g, d, view(30)); assert.strictEqual(g.strokes, 1);
    const h = ctx(); h.setLineDash = a => { dashes.push(a.length); };
    hl.drawMarkers(h, Object.assign({ dests: [[[3, 3], [50, 60]]] }, d), view(30));
    assert.ok(h.strokes >= 3 && h.styles.includes('#26f')); assert.ok(dashes.includes(2) && dashes[dashes.length - 1] === 0);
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
