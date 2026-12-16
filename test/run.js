// Runs every test/*.test.js. Each exports { 'name': fn }; a test passes if fn returns without throwing.
const fs = require('fs'), path = require('path');
let passed = 0, failed = 0;
for (const file of fs.readdirSync(__dirname).filter(f => f.endsWith('.test.js')).sort()) {
  const tests = require(path.join(__dirname, file));
  for (const [name, fn] of Object.entries(tests)) {
    try { fn(); passed++; console.log('PASS ' + file + ': ' + name); }
    catch (e) { failed++; console.log('FAIL ' + file + ': ' + name + '\n  ' + (e && e.message)); }
  }
}
console.log(passed + ' passed, ' + failed + ' failed');
process.exit(failed ? 1 : 0);
