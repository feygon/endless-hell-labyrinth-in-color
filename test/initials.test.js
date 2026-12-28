const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));
const { initialsOf, matches, splitSets, unusualSummary, newestVeins, harvestState, harvestGiveUp, copyIsAccessible, BOOKMARKLETS } = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'initials.js'));

const rooms = [
  { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '96, 173' },
  { n: 'The Grody Oblivion Nursery (1)', xy: '30, -4' },
  { n: 'The Grody Odor Nursery (1)', xy: '130, 186' },
  { n: 'The Haunted Bone Igloo (1)', xy: '139, -89' }
];

module.exports = {
  'harvest state: a choice page instead of the map': () => {
    const win = { location: { pathname: '/choice.php' }, document: { title: 'Kingdom of Loathing', visibilityState: 'visible', getElementById: () => null } };
    assert.strictEqual(harvestState(win, 1), 'the hidden copy showed /choice.php ("Kingdom of Loathing"), not the map; stage 1; window visible');
  },
  'harvest state: the map without its lists': () => {
    const win = { location: { pathname: '/crimbo26.php' }, document: { title: 'The Hell Labyrinth', visibilityState: 'hidden', getElementById: () => ({}) }, c26acc: () => ({}) };
    assert.strictEqual(harvestState(win, 0), 'the hidden copy showed /crimbo26.php ("The Hell Labyrinth"); map functions yes, Accessible Mode link yes; stage 0; window hidden');
  },
  'harvest state: the map still loading says what its loading line shows': () => {
    const loading = { textContent: 'Could not load the labyrinth: Failed to fetch', style: { display: '' } };
    const win = { location: { pathname: '/crimbo26.php' }, document: { title: 'The Hell Labyrinth', visibilityState: 'visible', getElementById: (id) => id === 'loading' ? loading : ({}) }, c26acc: () => null };
    assert.strictEqual(harvestState(win, 1), 'the hidden copy showed /crimbo26.php ("The Hell Labyrinth"); map functions yes, Accessible Mode link yes, list not built, its loading line: "Could not load the labyrinth: Failed to fetch"; stage 1; window visible');
  },
  'give up: 60 s normally, 5 min while the copy is still loading, at once when it failed': () => {
    assert.strictEqual(harvestGiveUp(240, ''), false);
    assert.strictEqual(harvestGiveUp(241, ''), true);
    assert.strictEqual(harvestGiveUp(241, 'Generating the labyrinth…'), false);
    assert.strictEqual(harvestGiveUp(1200, 'Generating the labyrinth…'), false);
    assert.strictEqual(harvestGiveUp(1201, 'Generating the labyrinth…'), true);
    assert.strictEqual(harvestGiveUp(3, 'Could not load the labyrinth: Failed to fetch'), true);
    assert.strictEqual(harvestGiveUp(3, 'Could not load the maze: x'), true);
  },
  'a copy that opened in accessible mode is not switched (its list comes once it has loaded)': () => {
    const doc = (hidden) => ({ getElementById: (id) => id === 'acc' ? { hidden: hidden } : null });
    assert.strictEqual(copyIsAccessible(doc(false)), true);
    assert.strictEqual(copyIsAccessible(doc(true)), false);
    assert.strictEqual(copyIsAccessible({ getElementById: () => null }), false);
    assert.strictEqual(copyIsAccessible(null), false);
  },
  'harvest state: nothing loaded': () => {
    assert.strictEqual(harvestState(null, 0), 'the hidden copy never loaded; stage 0');
  },
  'initials of a room name': () => assert.strictEqual(initialsOf('The Gas-Fired Napalm Orphanage (1)'), 'GNO'),
  'matches any order of the letters': () => {
    const hits = matches(rooms, 'ONG');
    assert.deepStrictEqual(hits.map(h => h.name).sort(),
      ['The Gas-Fired Napalm Orphanage (1)', 'The Grody Oblivion Nursery (1)', 'The Grody Odor Nursery (1)'].sort());
  },
  'matches carry the element': () => {
    const hits = matches(rooms, 'GNO');
    const byName = Object.fromEntries(hits.map(h => [h.name, h.element]));
    assert.strictEqual(byName['The Gas-Fired Napalm Orphanage (1)'], 'Hot');
    assert.strictEqual(byName['The Grody Odor Nursery (1)'], 'Stench');
    assert.strictEqual(byName['The Grody Oblivion Nursery (1)'], null);
  },
  'extra sets keep only three different letters': () => {
    assert.deepStrictEqual(splitSets('abc AAB abcd xyz ROM'), { kept: ['ABC', 'XYZ', 'ROM'], refused: ['AAB', 'ABCD'] });
  },
  'unusual summary with only portals': () => {
    const four = [1, 2, 3, 4].map(() => ({ kind: 'Portals', text: 'A Tear in the World, in X' }));
    assert.strictEqual(unusualSummary(four), '4 portals, 0 active guard towers');
  },
  'unusual summary counts active towers and adds other kinds': () => {
    const list = [
      { kind: 'Portals', text: 'A Tear in the World' },
      { kind: 'Towers', text: 'The Balor Tower', tower: true, active: true },
      { kind: 'Towers', text: 'The Flesh Tower', tower: true, active: false },
      { kind: 'Room to fight', text: 'The Odd Room' },
      { kind: 'Room to fight', text: 'The Other Room' },
      { kind: 'Place to dig', text: 'Dig here' }
    ];
    assert.strictEqual(unusualSummary(list), '1 portal, 1 active guard tower, 2 rooms to fight, 1 place to dig');
  },
  'other rooms are left out': () => assert.strictEqual(matches(rooms, 'HBI').length, 1),
  'a three-letter hyphen set is kept whole, as one set': () => {
    assert.deepStrictEqual(splitSets('alt-o').kept, ['ALT-O']);
  },
  'a three-letter hyphen set matches any two of its letters, then the zone letter third': () => {
    const zoned = [
      { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '1, 1' },   // GNO
      { n: 'The Raunchy Gas-Fired Orphanage (1)', xy: '2, 2' },  // RGO
      { n: 'The Napalm Raunchy Orphanage (1)', xy: '3, 3' },     // NRO
      { n: 'The Gas-Fired Gas-Fired Orphanage (1)', xy: '4, 4' },// GGO: one letter twice
      { n: 'The Gas-Fired Orphan Napalm (1)', xy: '5, 5' }       // GON: O not third
    ];
    assert.deepStrictEqual(matches(zoned, 'GNR-O').map(h => h.x).sort(), [1, 2, 3]);
  },
  'a two-letter hyphen set is kept as it is (what the input box shows after Go)': () => {
    assert.deepStrictEqual(splitSets('al-o ROM').kept, ['AL-O', 'ROM']);
  },
  'a hyphen set needs different letters': () => {
    assert.deepStrictEqual(splitSets('AAT-O AL-L ALT-').refused, ['AAT-O', 'AL-L', 'ALT-']);
  },
  'a hyphen set matches only rooms whose third word starts with the zone letter': () => {
    const zoned = [
      { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '1, 1' },   // GNO: G and N in any order, O third
      { n: 'The Napalm Gas-Fired Orphanage (1)', xy: '2, 2' },   // NGO
      { n: 'The Gas-Fired Orphan Napalm (1)', xy: '3, 3' }       // GON: O not third
    ];
    assert.deepStrictEqual(matches(zoned, 'GN-O').map(h => h.x).sort(), [1, 2]);
  },
  'newest veins come grouped Default, Cold, Hot, Sleaze, Spooky, Stench': () => {
    const veins = [
      { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '1, 1' },   // Hot
      { n: 'The Grody Oblivion Nursery (1)', xy: '2, 2' },       // Default
      { n: 'The Grody Odor Nursery (1)', xy: '3, 3' }            // Stench
    ];
    const groups = newestVeins(veins, { '1,1': 30, '2,2': 20, '3,3': 10 }, 5);
    assert.deepStrictEqual(groups.map(g => g.element), ['Default', 'Cold', 'Hot', 'Sleaze', 'Spooky', 'Stench']);
    assert.deepStrictEqual(groups.map(g => g.veins.length), [1, 0, 1, 0, 0, 1]);
  },
  'newest veins: latest first-seen time first, at most the count asked for': () => {
    const veins = [1, 2, 3, 4, 5, 6, 7].map(i => ({ n: 'The Gas-Fired Napalm Orphanage (1)', xy: i + ', 0' }));
    const seen = { '1,0': 10, '2,0': 70, '3,0': 30, '4,0': 0, '5,0': 50, '6,0': 60, '7,0': 40 };
    const hot = newestVeins(veins, seen, 5).find(g => g.element === 'Hot').veins;
    assert.deepStrictEqual(hot.map(v => v.x), [2, 6, 5, 7, 3]);
    assert.strictEqual(hot[0].t, 70);
  },
  'newest veins: one never stamped (time 0) comes after stamped ones': () => {
    const veins = [{ n: 'The Gas-Fired Napalm Orphanage (1)', xy: '9, 9' }, { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '1, 1' }];
    const hot = newestVeins(veins, { '9,9': 0, '1,1': 5 }, 5).find(g => g.element === 'Hot').veins;
    assert.deepStrictEqual(hot.map(v => v.x + ',' + v.y), ['1,1', '9,9']);
  },
  'bookmarklets: one list for the report and the top of accessible mode, Install gem words first': () => {
    assert.deepStrictEqual(BOOKMARKLETS.map(b => b[1]), ['Install gem words', 'Sort & Color', 'Execute']);
    BOOKMARKLETS.forEach(b => assert.ok(/^bookmarklet_[a-z_]+\.txt$/.test(b[0]) && b[2].length > 20));
  },
};
