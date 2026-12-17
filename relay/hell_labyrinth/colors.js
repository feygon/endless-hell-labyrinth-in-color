// Endless Hell Labyrinth - IN COLOR: in accessible mode, the links under "Hellish Area to Fight" (#accfight) in
// their element's color, with the element as the link's title; Default rooms keep the page's own color. The
// page builds the lists when accessible mode opens (and on each switch), so new links are colored as they appear.
var BUILT_FOR = '1.3.2';

hl.start('colors.js', BUILT_FOR, [], function () {
  function colorLinks() {
    var list = document.getElementById('accfight');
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
  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; colorLinks(); }, 100);
  }).observe(document.documentElement, { childList: true, subtree: true });
  colorLinks();
});
