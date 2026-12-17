const assert = require('node:assert');
const path = require('path');

// A fresh fake page and a fresh copy of common.js for each test.
function load(settings, extra) {
  const frames = [], warnings = [];
  global.window = Object.assign({
    hellLabyrinthSettings: settings,
    requestAnimationFrame: fn => frames.push(fn),
    document: { querySelector: () => ({}) }
  }, extra || {});
  window.top = window;
  global.console.warnSaved = global.console.warnSaved || console.warn;
  console.warn = msg => warnings.push(String(msg));
  const file = path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js');
  delete require.cache[require.resolve(file)];
  const hl = require(file);
  return { hl, frames, warnings, restore: () => { console.warn = console.warnSaved; } };
}

module.exports = {
  'start runs fn when version and functions match': () => {
    const t = load({ version: 1 }, { c26roominfo: () => 1 });
    let ran = false;
    t.hl.start('x.js', 1, ['c26roominfo'], () => { ran = true; });
    t.restore();
    assert.strictEqual(ran, true);
  },
  'start skips on version mismatch and warns once naming the file': () => {
    const t = load({ version: 2 });
    let ran = false;
    t.hl.start('outline.js', 1, [], () => { ran = true; });
    t.restore();
    assert.strictEqual(ran, false);
    assert.strictEqual(t.warnings.length, 1);
    assert.match(t.warnings[0], /outline\.js/);
  },
  'start skips when a needed page function is missing': () => {
    const t = load({ version: 1 });
    let ran = false;
    t.hl.start('x.js', 1, ['c26roombox'], () => { ran = true; });
    t.restore();
    assert.strictEqual(ran, false);
  },
  'start skips without settings': () => {
    const t = load(undefined);
    let ran = false;
    t.hl.start('x.js', 1, [], () => { ran = true; });
    t.restore();
    assert.strictEqual(ran, false);
  },
  'safeFrame stops after the first exception and warns once': () => {
    const t = load({ version: 1 });
    let calls = 0;
    t.hl.safeFrame('outline', () => { calls++; throw new Error('boom'); });
    while (t.frames.length) t.frames.shift()(0);
    t.restore();
    assert.strictEqual(calls, 1);
    assert.strictEqual(t.warnings.length, 1);
    assert.match(t.warnings[0], /outline/);
  },
  'safeFrame keeps looping while it works': () => {
    const t = load({ version: 1 });
    let calls = 0;
    t.hl.safeFrame('zoomed', () => { calls++; });
    for (let i = 0; i < 3; i++) t.frames.shift()(0);
    t.restore();
    assert.strictEqual(calls, 3);
  },
  'safeFrame runs the cleanup after an exception': () => {
    const t = load({ version: 1 });
    let cleaned = 0;
    t.hl.safeFrame('outline', () => { throw new Error('boom'); }, () => { cleaned++; });
    while (t.frames.length) t.frames.shift()(0);
    t.restore();
    assert.strictEqual(cleaned, 1);
  },
  'patchOnce runs its function once': () => {
    const t = load({ version: 1 });
    let calls = 0;
    t.hl.patchOnce('fillText', () => { calls++; });
    t.hl.patchOnce('fillText', () => { calls++; });
    t.restore();
    assert.strictEqual(calls, 1);
  },
  'isHiddenCopy is true in the report frame it marked': () => {
    const t = load({ version: 1 });
    window.top = {};
    window.frameElement = { getAttribute: name => name === 'data-hell-labyrinth-harvest' ? '1' : null };
    const hidden = t.hl.isHiddenCopy();
    t.restore();
    assert.strictEqual(hidden, true);
  },
  'isHiddenCopy is false in the game window frame': () => {
    const t = load({ version: 1 });
    window.top = {};
    window.frameElement = { getAttribute: () => null };
    const hidden = t.hl.isHiddenCopy();
    t.restore();
    assert.strictEqual(hidden, false);
  }
};
