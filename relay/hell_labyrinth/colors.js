// Endless Hell Labyrinth - IN COLOR: in accessible mode, the links under "Hellish Area to Fight" (#accfight) and
// under the Gem Vein and Giant Vein of Gems groups of the points of interest, in their element's color, with the
// element as the link's title; Default rooms keep the page's own color. The page builds the lists when accessible
// mode opens (and on each switch, and when a group is expanded), so new links are colored as they appear.
var BUILT_FOR = '1.4.3';

hl.start('colors.js', BUILT_FOR, [], function () {
  // The expandable groups whose links are rooms with a vein; each button names its list in aria-controls.
  var VEIN_GROUPS = 'button[data-g="accpoi:Gem Vein"], button[data-g="accpoi:Giant Vein of Gems"]';

  function colorList(list) {
    if (!list) return;
    var links = list.querySelectorAll('a:not([data-element])');
    for (var i = 0; i < links.length; i++) {
      var element = hl.elementOf(links[i].textContent);
      links[i].setAttribute('data-element', element || 'Default');
      if (!element) continue;
      links[i].style.color = hl.ELEMENT_COLORS[element];
      links[i].title = element;
    }
  }
  function colorLinks() {
    colorList(document.getElementById('accfight'));
    var groups = document.querySelectorAll(VEIN_GROUPS);
    for (var i = 0; i < groups.length; i++) colorList(document.getElementById(groups[i].getAttribute('aria-controls')));
  }
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; colorLinks(); }, 100);
  }).observe(document.documentElement, { childList: true, subtree: true });
  colorLinks();
});
