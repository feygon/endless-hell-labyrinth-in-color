// Builds relay/hell_labyrinth/bookmarklet_grid.txt from grid_bookmarklet_src.js: comments dropped, one line,
// "#" written as %23 (a javascript: link is URL-decoded before it runs). Run: node test/build_grid_bookmarklet.js
const fs = require('fs'), path = require('path');
const dir = path.join(__dirname, '..', 'relay', 'hell_labyrinth');
function build() {
  const src = fs.readFileSync(path.join(dir, 'grid_bookmarklet_src.js'), 'utf8')
    .split(/\r?\n/).filter(l => !/^\s*\/\//.test(l) && !/^if \(typeof module/.test(l)).map(l => l.trim()).filter(Boolean).join(' ');
  return 'javascript:void((function(){' + src.replace(/%/g, '%25').replace(/#/g, '%23') + ' gridBookmarklet();})())';
}
if (require.main === module) { fs.writeFileSync(path.join(dir, 'bookmarklet_grid.txt'), build()); console.log('wrote bookmarklet_grid.txt'); }
module.exports = { build };
