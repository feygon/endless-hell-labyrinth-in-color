const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));
const { initialsOf, matches, splitSets } = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'initials.js'));

const rooms = [
  { n: 'The Gas-Fired Napalm Orphanage (1)', xy: '96, 173' },
  { n: 'The Grody Oblivion Nursery (1)', xy: '30, -4' },
  { n: 'The Grody Odor Nursery (1)', xy: '130, 186' },
  { n: 'The Haunted Bone Igloo (1)', xy: '139, -89' }
];

module.exports = {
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
  'other rooms are left out': () => assert.strictEqual(matches(rooms, 'HBI').length, 1)
};
