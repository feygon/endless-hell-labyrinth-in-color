// Release check: every relay/hell_labyrinth/*.js must carry the package version from the ASH library.
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..');
const lib = fs.readFileSync(path.join(root, 'scripts', 'hell_labyrinth', 'hell_labyrinth_lib.ash'), 'utf8');
const version = (lib.match(/string HL_VERSION = "([\d.]+)";/) || [])[1];
const dir = path.join(root, 'relay', 'hell_labyrinth');
let bad = 0;
for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.js'))) {
  const m = fs.readFileSync(path.join(dir, file), 'utf8').match(/var BUILT_FOR = '([\d.]+)';/);
  if (!m) {
    if (file === 'common.js' || file === 'ready.js' || file === 'grid_bookmarklet_src.js') continue; // these serve every version (the bookmarklet source isn't served)
    bad++; console.log('MISSING ' + file + ': no BUILT_FOR in the expected form'); continue;
  }
  if (m[1] !== version) { bad++; console.log('MISMATCH ' + file + ': BUILT_FOR ' + m[1] + ', HL_VERSION ' + version); }
}
console.log(bad ? bad + ' file(s) out of step' : 'all files at version ' + version);
process.exit(bad ? 1 : 0);
