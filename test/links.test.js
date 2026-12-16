const assert = require('node:assert');
const path = require('path');
global.window = global.window || { top: null };
const { rewriteLink } = require(path.join(__dirname, '..', 'relay', 'hell_labyrinth', 'links.js'));
const local = 'http://127.0.0.1:60080';

module.exports = {
  'rewrites a local labyrinth link to KoL': () => {
    assert.strictEqual(rewriteLink(local + '/crimbo26.php#1,2,450', local),
      'https://www.kingdomofloathing.com/crimbo26.php#1,2,450');
  },
  'leaves other text alone': () => {
    assert.strictEqual(rewriteLink('hello ' + local + '/main.php', local), 'hello ' + local + '/main.php');
  },
  'passes non-strings through': () => {
    const blob = { a: 1 };
    assert.strictEqual(rewriteLink(blob, local), blob);
  }
};
