// Endless Hell Labyrinth - IN COLOR: in accessible mode, the links under "Hellish Area to Fight" (#accfight) and
// under the Gem Vein and Giant Vein of Gems groups of the points of interest, in their element's color, with the
// element as the link's title; Default rooms keep the page's own color. The page builds the lists when accessible
// mode opens (and on each switch, and when a group is expanded), so new links are colored as they appear.
// The "Hellish Area to Fight" list folds: a button in its heading hides or shows it, and the choice is kept in this
// browser, so the list comes back folded after a fight or a choice adventure.
var BUILT_FOR = '1.5.11';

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
  // ---- Giant Vein of Gems: pinned at the top of the open group, the newest vein of each element (stamped with
  // when this browser first saw it) and the furthest from 0,0. The page keeps the list in memory, so new veins
  // are noticed on every update, open group or not. ----
  var GIANT = 'Giant Vein of Gems', SEEN_KEY = 'hellLabyrinth.veinSeen';
  var ORDER = ['Hot', 'Cold', 'Spooky', 'Stench', 'Sleaze', 'Default'], seen = null, pinSig = '';
  try { var stored = JSON.parse(localStorage.getItem(SEEN_KEY)); if (stored && typeof stored === 'object') seen = stored; } catch (e) { seen = null; }

  function veinEntries() {
    var acc = typeof c26acc === 'function' ? c26acc() : null, list = acc && acc.poi && acc.poi[GIANT];
    if (!list) return null;
    var out = [];
    list.forEach(function (r) {
      var xy = String(r.xy).split(',').map(Number);
      if (xy.length === 2 && isFinite(xy[0]) && isFinite(xy[1])) out.push({ n: r.n, x: xy[0], y: xy[1], el: hl.elementOf(r.n) || 'Default' });
    });
    return out;
  }
  function stamp(t) { return hl.timeStamp(t); }
  function trackVeins() {
    if (hl.isHiddenCopy()) return;
    var entries = veinEntries();
    if (!entries) return;
    var r = hl.veinSeen(entries, seen, Date.now());
    seen = r.seen;
    if (r.changed) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(seen)); } catch (e) { /* storage full or blocked */ } }
    pinVeins(entries);
  }
  function pinVeins(entries) {
    var button = document.querySelector('button[data-g="accpoi:' + GIANT + '"]');
    var list = button && document.getElementById(button.getAttribute('aria-controls'));
    if (!list || list.hidden || button.getAttribute('aria-expanded') !== 'true') return;
    var pins = hl.veinPins(entries, seen), sig = [], existing = list.querySelector('[data-hl-pins]');
    ORDER.forEach(function (el) {
      sig.push(el, pins.newest[el] ? pins.newest[el].t : 0, pins.furthest[el] ? pins.furthest[el].d : 0);
    });
    sig = sig.join(',');
    if (existing && existing.getAttribute('data-sig') === sig) return;
    if (existing) existing.remove();
    var rows = {};
    Array.prototype.forEach.call(list.children, function (li) {
      var m = /(-?\d+),\s*(-?\d+)/.exec((li.querySelector('.xy') || {}).textContent || '');
      if (m) rows[Number(m[1]) + ',' + Number(m[2])] = li;
    });
    var block = document.createElement('li');
    block.setAttribute('data-hl-pins', '1'); block.setAttribute('data-sig', sig);
    function section(title, picks, note) {
      var head = document.createElement('strong'), ul = document.createElement('ul'), any = false;
      head.textContent = title; block.appendChild(head); block.appendChild(ul);
      picks.forEach(function (p) {
        var src = p && rows[p.e.x + ',' + p.e.y];
        if (!src) return;
        var li = src.cloneNode(true), tag = document.createElement('span');
        tag.textContent = ' \u00B7 ' + p.e.el + ' \u00B7 ' + note(p);
        li.appendChild(tag); ul.appendChild(li); any = true;
      });
      if (!any) { var none = document.createElement('li'); none.textContent = 'none yet'; ul.appendChild(none); }
    }
    var newest = ORDER.map(function (el) { return pins.newest[el]; }).filter(Boolean).sort(function (a, b) { return b.t - a.t; });
    section('Newest of each element (first seen in this browser)', newest, function (p) { return 'seen ' + stamp(p.t); });
    section('Furthest from 0,0, by element', ORDER.map(function (el) { return pins.furthest[el]; }),
      function (p) { return Math.round(Math.sqrt(p.d)).toLocaleString() + ' away'; });
    list.insertBefore(block, list.firstChild);
  }

  var pending = false;
  new MutationObserver(function () {
    if (pending) return;
    pending = true;
    setTimeout(function () { pending = false; colorLinks(); trackVeins(); }, 100);
  }).observe(document.documentElement, { childList: true, subtree: true });
  // A Hide/Show button in the "Hellish Area to Fight" heading; folded or not is remembered (localStorage).
  function foldFightList() {
    if (hl.isHiddenCopy()) return;
    var head = document.getElementById('accfighth'), list = document.getElementById('accfight');
    if (!head || !list || document.getElementById('hlfightfold')) return;
    var KEY = 'hellLabyrinth.fightFolded', button = document.createElement('button');
    button.type = 'button';
    button.id = 'hlfightfold';
    button.setAttribute('aria-controls', 'accfight');
    button.style.cssText = 'margin-left:10px;font-size:12px;vertical-align:middle;cursor:pointer';
    function show(folded) {
      list.style.display = folded ? 'none' : '';
      button.textContent = folded ? '\u25b8 Show list' : '\u25be Hide list';
      button.setAttribute('aria-expanded', folded ? 'false' : 'true');
    }
    button.addEventListener('click', function () {
      var folded = list.style.display !== 'none';
      try { localStorage.setItem(KEY, folded ? '1' : '0'); } catch (e) {}
      show(folded);
    });
    head.appendChild(button);
    var saved = false;
    try { saved = localStorage.getItem(KEY) === '1'; } catch (e) {}
    show(saved);
  }

  foldFightList();
  colorLinks();
  trackVeins();
});
