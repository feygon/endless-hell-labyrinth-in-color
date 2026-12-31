const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'portal_data.js'));
const P = window.hl.PORTALS;

module.exports = {
  'portal data: every community portal, keyed by its start': () => {
    assert.strictEqual(Object.keys(P).length, 57);
    assert.deepStrictEqual(P['118,-381'], [494, 575, 'FEP', 'BHK']);   // Feculent Effluent Prison -> Burlesque Hookup Kiosk (2026-12-28)
    assert.deepStrictEqual(P['-471,-350'], [484, 561, 'UEO', 'YIE']);
    assert.deepStrictEqual(P['-596,-372'], [357, 607, 'PWM', 'UOJ']);
    assert.deepStrictEqual(P['498,-267'], [375, 592, 'DWL', 'GUL']);   // the players' list had 498, 264
    assert.strictEqual(P['498,264'], undefined);
    assert.deepStrictEqual(P['-634,277'], [390, 606, 'CFI', 'ADC']);
    assert.deepStrictEqual(P['-105,-238'], [-109, -231, 'VOF', 'CQA']);
  },
  'portal data: the 2026-12-30 finds (the braille three, the wizard set, IVD)': () => {
    assert.deepStrictEqual(P['-75,292'], [591, 520, 'CJI', 'FAE']);
    assert.deepStrictEqual(P['599,-431'], [530, 469, 'PTN', 'ASF']);
    assert.deepStrictEqual(P['-325,347'], [344, 632, 'ZPJ', 'APO']);
    assert.deepStrictEqual(P['539,-125'], [536, -119, 'EGJ', 'CFL']);  // A Magical Portal: into the wizard hub
    assert.deepStrictEqual(P['537,-119'], [489, -128, 'QEA', 'BLZ']);  // A Shadow Doorway: Wizard Head
    assert.deepStrictEqual(P['537,-120'], [486, -152, 'VKP', 'JWL']);  // A Shining Portal: Wizard Hat
    assert.deepStrictEqual(P['537,-118'], [489, -91, 'DAE', 'JVK']);   // Wizard Body
    assert.deepStrictEqual(P['477,-148'], [532, -119, 'KVC', 'XJS']);  // hat portal: Wizard Staff
    assert.deepStrictEqual(P['478,-149'], [491, -159, 'CJQ', 'LXM']);
    assert.deepStrictEqual(P['491,-158'], [477, -148, 'HGX', 'KVC']);
    assert.deepStrictEqual(P['-94,-578'], [-228, -557, 'IVD', 'KYU']); // a two-room island
    assert.deepStrictEqual(P['532,-118'], [530, -65, 'VUE', 'EXF']);
    assert.deepStrictEqual(P['480,-63'], [478, 591, 'SAT', 'QVN']);    // Snowy Avalanche Theater -> braille island   // the last hat portal, beside the staff landing
  },
  'portal rooms: the Tear picture, or any room on the list (a Shadow Doorway has its own picture)': () => {
    assert.strictEqual(window.hl.isPortalRoom('poi_teleporter.png', '1,1', {}), true);
    assert.strictEqual(window.hl.isPortalRoom('poi_other.png', '537,-119', P), true);
    assert.strictEqual(window.hl.isPortalRoom('poi_other.png', '1,1', P), false);
    assert.strictEqual(window.hl.isPortalRoom('', '1,1', {}), false);
  },
  'portal data: the codes are three capital letters': () => {
    Object.keys(P).forEach(k => { assert.ok(/^[A-Z]{3}$/.test(P[k][2]) && /^[A-Z]{3}$/.test(P[k][3]), k); });
  }
};
