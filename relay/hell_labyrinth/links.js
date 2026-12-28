// Endless Hell Labyrinth - IN COLOR: "Copy link" copies the relay's local address; copied labyrinth links are
// rewritten to kingdomofloathing.com so other players can open them.
var BUILT_FOR = '1.4.28';

function rewriteLink(text, localOrigin) {
  if (typeof text !== 'string') return text;
  return text.split(localOrigin + '/crimbo26.php').join('https://www.kingdomofloathing.com/crimbo26.php');
}

if (typeof module !== 'undefined') module.exports = { rewriteLink: rewriteLink };
else hl.start('links.js', BUILT_FOR, [], function () {
  if (!navigator.clipboard || !navigator.clipboard.writeText) return;
  hl.patchOnce('clipboard', function () {
    var writeText = navigator.clipboard.writeText.bind(navigator.clipboard);
    navigator.clipboard.writeText = function (text) {
      var on = hl.settings() && hl.settings().links.on;
      return writeText(on ? rewriteLink(text, location.origin) : text);
    };
  });
});
