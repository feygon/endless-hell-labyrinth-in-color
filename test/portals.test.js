const assert = require('node:assert');
const path = require('path');
global.window = global.window || {};
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'common.js'));
require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'portal_data.js'));
const P = window.hl.PORTALS;

module.exports = {
  'portal data: every community portal, keyed by its start': () => {
    assert.strictEqual(Object.keys(P).length, 44);
    assert.deepStrictEqual(P['118,-381'], [494, 575, 'FEP', 'BHK']);   // Feculent Effluent Prison -> Burlesque Hookup Kiosk (2026-12-28)
    assert.deepStrictEqual(P['-471,-350'], [484, 561, 'UEO', 'YIE']);
    assert.deepStrictEqual(P['-596,-372'], [357, 607, 'PWM', 'UOJ']);
    assert.deepStrictEqual(P['498,-267'], [375, 592, 'DWL', 'GUL']);   // the players' list had 498, 264
    assert.strictEqual(P['498,264'], undefined);
    assert.deepStrictEqual(P['-634,277'], [390, 606, 'CFI', 'ADC']);
    assert.deepStrictEqual(P['-105,-238'], [-109, -231, 'VOF', 'CQA']);
  },
  'portal data: the codes are three capital letters': () => {
    Object.keys(P).forEach(k => { assert.ok(/^[A-Z]{3}$/.test(P[k][2]) && /^[A-Z]{3}$/.test(P[k][3]), k); });
  }
};
