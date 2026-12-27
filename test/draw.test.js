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
  c.stroke = () => { c.strokes++; };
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
  'tower dots: one per tower below zoom 120, in one fill': () => { const g = ctx(); hl.drawTowers(g, { towers: [[1, 1], [9, 9], [-3, 2]], towerColor: '#e00' }, view(30)); assert.deepStrictEqual(g.fills, [3]); },
  'no tower dots from zoom 120 up, or with no towers': () => {
    let g = ctx(); hl.drawTowers(g, { towers: [[1, 1]], towerColor: '#e00' }, view(120)); assert.strictEqual(g.fills.length, 0);
    g = ctx(); hl.drawTowers(g, { towers: [], towerColor: '#e00' }, view(30)); assert.strictEqual(g.fills.length, 0);
    g = ctx(); hl.drawTowers(g, null, view(30)); assert.strictEqual(g.fills.length, 0);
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
