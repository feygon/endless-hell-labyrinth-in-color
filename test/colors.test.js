const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
const hl = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));

module.exports = {
  'shared Evil settled by a Spooky first word': () => assert.strictEqual(hl.elementOf('The Haunted Evil Theater (1)'), 'Spooky'),
  'Default rooms have no element': () => assert.strictEqual(hl.elementOf('The Evil Culling Museum'), null),
  'shared Grody settled by a Stench second word': () => assert.strictEqual(hl.elementOf('The Grody Gunk Henge'), 'Stench'),
  'shared Ruined with a Default second word is Default': () => assert.strictEqual(hl.elementOf('The Ruined Angst Spire'), null),
  'Stench room': () => assert.strictEqual(hl.elementOf('The Hurl-Inducing Latrine Spire'), 'Stench'),
  'Sleaze room': () => assert.strictEqual(hl.elementOf('The Kinky Kissing Gazebo'), 'Sleaze'),
  "Quisling's is Default": () => assert.strictEqual(hl.elementOf("The Abandoned Quisling's Bordello"), null),
  'Hot room': () => assert.strictEqual(hl.elementOf('The Gas-Fired Napalm Orphanage'), 'Hot'),
  'Cold room with ö': () => assert.strictEqual(hl.elementOf('The Refrigerated Jökulhlaup Henge'), 'Cold'),
  'unknown words have no element': () => assert.strictEqual(hl.elementOf('The Shiny Happy Room'), null)
};
