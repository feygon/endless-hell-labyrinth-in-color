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
  'clear view: off at first, one click hides the marks, the next shows them again': () => {
    const t = load({ version: 1 });
    t.restore();
    assert.strictEqual(t.hl.clearView, false);
    assert.strictEqual(t.hl.toggleClearView(), true);
    assert.strictEqual(t.hl.clearView, true);
    assert.strictEqual(t.hl.toggleClearView(), false);
  },
  'clear view: the button names what a click does': () => {
    const t = load({ version: 1 });
    t.restore();
    assert.strictEqual(t.hl.clearViewLabel(false), 'Hide marks');
    assert.strictEqual(t.hl.clearViewLabel(true), 'Show marks');
  },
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
  'find kinds from map labels': () => {
    const t = load({ version: 1, finds: { on: true, giantVeinUsed: false, hidden: [], colors: {} } });
    const k = t.hl.findKind;
    t.restore();
    assert.strictEqual(k('A Meat Mound'), 'meatmound');
    assert.strictEqual(k('A Giant Vein of Gems'), 'vein');
    assert.strictEqual(k('Dig through'), 'digthrough');
    assert.strictEqual(k('A Strange Portal'), 'unusual');
  },
  'mined Giant Vein is its own kind': () => {
    const t = load({ version: 1, finds: { on: true, giantVeinUsed: true, hidden: [], colors: {} } });
    const kind = t.hl.findKind('A Giant Vein of Gems');
    t.restore();
    assert.strictEqual(kind, 'veinmined');
  },
  'player colors win, defaults otherwise': () => {
    const t = load({ version: 1, finds: { on: true, giantVeinUsed: false, hidden: [], colors: { meatmound: '#112233' } } });
    const a = t.hl.findColor('A Meat Mound'), b = t.hl.findColor('A Gem Vein'), c = t.hl.kindColor('towers');
    t.restore();
    assert.deepStrictEqual([a, b, c], ['#112233', '#0000ff', '#e00000']);
  },
  'colored finds off means plain red': () => {
    const t = load({ version: 1, finds: { on: false, giantVeinUsed: false, hidden: [], colors: { meatmound: '#112233' } } });
    const a = t.hl.findColor('A Meat Mound');
    t.restore();
    assert.strictEqual(a, '#ff0000');
  },
  'hidden kinds, with a hidden vein hiding the mined one too': () => {
    const t = load({ version: 1, finds: { on: true, giantVeinUsed: true, hidden: ['meatmound', 'vein'], colors: {} } });
    const r = [t.hl.findHidden('A Meat Mound'), t.hl.findHidden('A Giant Vein of Gems'), t.hl.findHidden('A Gem Vein')];
    t.restore();
    assert.deepStrictEqual(r, [true, true, false]);
  },
  'pixel scale from the map canvas, measured each time': () => {
    const t = load({ version: 1 });
    const r = [t.hl.pixelScale({ width: 2880, clientWidth: 1920 }), t.hl.pixelScale({ width: 1920, clientWidth: 1920 }),
      t.hl.pixelScale({ width: 1920, clientWidth: 0 })];
    t.restore();
    assert.deepStrictEqual(r, [1.5, 1, 1]);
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
  ,'towerCells turns the page tower table into map positions, defeated towers included': () => {
    const t = load({ version: 1 });
    const cells = t.hl.towerCells({ '880422': [0, 1], '696936': [0, 0], '884468': [5, 1] });
    t.restore();
    assert.deepStrictEqual(cells.map(String).sort(), ['-24,-6', '23,-3', '444,-144']);
  },
  'towerCells of nothing is empty': () => {
    const t = load({ version: 1 });
    const a = t.hl.towerCells(null), b = t.hl.towerCells({});
    t.restore();
    assert.deepStrictEqual([a, b], [[], []]);
  }
  ,'roomName builds a room name from its element words and three-letter code, like the page': () => {
    const t = load({ version: 1 });
    const words = { physical_1: ['awful', 'bestial'], physical_2: ['angst', 'blood'], all_3: ['abattoir', 'bordello', 'casino'], cold_1: ['arctic'], cold_2: ['avalanche'] };
    const a = t.hl.roomName(words, 'physical', 'bac'), b = t.hl.roomName(words, 'cold', 'aaa'), c = t.hl.roomName(words, 'physical', '');
    t.restore();
    assert.deepStrictEqual([a, b, c], ['The Bestial Angst Casino', 'The Arctic Avalanche Abattoir', '']);
  }
  ,'elementName: the page element number as the master list names it': () => {
    const t = load({ version: 1 });
    const names = [0, 1, 2, 3, 4, 5, 6, 9].map(n => t.hl.elementName(n));
    t.restore();
    assert.deepStrictEqual(names, ['', 'Default', 'Hot', 'Cold', 'Stench', 'Spooky', 'Sleaze', '']);
  }
};
