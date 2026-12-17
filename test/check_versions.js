// Release check: every relay/hell_labyrinth/*.js must carry the package version from the ASH library.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const lib = fs.readFileSync(path.join(root, 'scripts', 'hell_labyrinth', 'hell_labyrinth_lib.ash'), 'utf8');
const version = Number((lib.match(/int HL_VERSION = (\d+);/) || [])[1]);
const dir = path.join(root, 'relay', 'hell_labyrinth');
let bad = 0;
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const m = fs.readFileSync(path.join(dir, file), 'utf8').match(/var BUILT_FOR = (\d+);/);
  if (!m) continue; // common.js and ready.js serve every version
  if (Number(m[1]) !== version) { bad++; console.log('MISMATCH ' + file + ': BUILT_FOR ' + m[1] + ', HL_VERSION ' + version); }
}
console.log(bad ? bad + ' file(s) out of step' : 'all files at version ' + version);
process.exit(bad ? 1 : 0);
