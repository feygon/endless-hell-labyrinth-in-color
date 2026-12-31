// Endless Hell Labyrinth - IN COLOR: an "Initials" link on the map opens a report of the rooms to fight in whose
// three words have a set of initials in any order: the player's own (the first three different letters of their
// name, worked out by the relay override) and any extra sets from the settings. Each room shows its element,
// position (aligned on the comma) and distance from 0,0; a * left of the position marks the farthest of each set.
// It lists the newest Giant Veins of Gems first (5 of each element, with when each was first seen), and can also
// list the farthest tub of each type and the unusual finds.
// The rooms come from the page's accessible-mode list (c26acc().fight). A hidden copy of the page
// (#initials-harvest) switches itself to accessible mode, gives up its list, and switches back; the parent stops
// that copy from saving the page's mode (localStorage "c26acc"), so the player's own page keeps its mode.
// When the settings say showNow (once a day), the report also opens by itself: as a popup if the browser allows
// one without a click, otherwise as a panel on the map.
var BUILT_FOR = '1.5.10';

// The initials of a room name ("The Gas-Fired Napalm Orphanage (1)" -> "GNO").
function initialsOf(name) {
  return String(name).replace(/\s*\(\d+\)\s*$/, '').split(' ').slice(1)
    .map(function (word) { return word.charAt(0).toUpperCase(); }).join('');
}

function sortedLetters(text) { return text.split('').sort().join(''); }

// The rooms whose initials are the letters in any order, with element, position and distance; sorted by
// initials, then name, then distance. A zone set wants its letter after the hyphen as the third initial (the
// room's kind, which sets its item): "AB-Z" with A and B in either order as the other two, "ABC-Z" with any two
// different letters of A, B and C.
function matches(list, letters) {
  var zoned = /^([A-Z]{2,3})-([A-Z])$/.exec(letters);
  var key = sortedLetters(letters);
  function wanted(initials) {
    if (!zoned) return sortedLetters(initials) === key;
    if (initials.length !== 3 || initials.charAt(2) !== zoned[2] || initials.charAt(0) === initials.charAt(1)) return false;
    if (zoned[1].length === 2) return sortedLetters(initials.slice(0, 2)) === sortedLetters(zoned[1]);
    return zoned[1].indexOf(initials.charAt(0)) >= 0 && zoned[1].indexOf(initials.charAt(1)) >= 0;
  }
  return list
    .filter(function (room) { return wanted(initialsOf(room.n)); })
    .map(function (room) {
      var xy = room.xy.split(',').map(Number);
      return { initials: initialsOf(room.n), name: room.n, element: window.hl.elementOf(room.n),
        x: xy[0], y: xy[1], distance: Math.hypot(xy[0], xy[1]) };
    })
    .sort(function (a, b) {
      if (a.initials !== b.initials) return a.initials < b.initials ? -1 : 1;
      if (a.name !== b.name) return a.name < b.name ? -1 : 1;
      return a.distance - b.distance;
    });
}

// Whether a copy of the map shows its accessible-mode lists (the remembered mode), even before they are built.
function copyIsAccessible(doc) {
  try { var acc = doc && doc.getElementById('acc'); return !!acc && acc.hidden === false; } catch (e) { return false; }
}

// The map page's loading line while it is shown ("Loading...", or "Could not load the labyrinth: ..."), else "".
function loadingLine(win) {
  try {
    var el = win.document.getElementById('loading');
    if (!el || (el.style && el.style.display === 'none')) return '';
    return String(el.textContent || '').replace(/\s+/g, ' ').trim();
  } catch (e) { return ''; }
}

// Whether loadRooms stops waiting after tries quarter-seconds: at once if the copy says it could not load; after
// 5 minutes while it is still loading (a first load after a reload downloads every room and can take minutes);
// else after 60 seconds.
function harvestGiveUp(tries, loading) {
  if (/^Could not load/.test(loading || '')) return true;
  return tries > (loading ? 1200 : 240);
}

// What the hidden copy of the map showed when its room list didn't arrive, for the report's timeout message.
function harvestState(win, stage) {
  var doc;
  try { doc = win && win.document; } catch (e) { doc = null; }
  if (!doc) return 'the hidden copy never loaded; stage ' + stage;
  var path = '', title = '', map = false, toggle = false, seen = '';
  try { path = win.location.pathname; } catch (e) { path = '?'; }
  try { title = doc.title; } catch (e) { title = '?'; }
  try { map = typeof win.c26acc === 'function'; } catch (e) { map = false; }
  try { toggle = !!doc.getElementById('acctoggle'); } catch (e) { toggle = false; }
  try { seen = doc.visibilityState || ''; } catch (e) { seen = ''; }
  var where = 'the hidden copy showed ' + path + ' ("' + title + '")';
  var what = path.indexOf('crimbo26.php') >= 0
    ? '; map functions ' + (map ? 'yes' : 'no') + ', Accessible Mode link ' + (toggle ? 'yes' : 'no')
    : ', not the map';
  var built = true;
  try { built = !map || !!win.c26acc(); } catch (e) { built = false; }
  var loading = loadingLine(win);
  if (!built) what += ', list not built' + (loading ? ', its loading line: "' + loading + '"' : '');
  return where + what + '; stage ' + stage + (seen ? '; window ' + seen : '');
}

// Letter sets typed in the report: only sets of three different letters can match a room (a room's three words
// never share a first letter), so others are refused rather than shown as empty lists. Zone sets ("ABC-Z": three
// letters, a hyphen and a zone letter; or "AB-Z") are kept as typed: one set, one list.
function splitSets(text) {
  var kept = [], refused = [];
  function different(letters) {
    return letters.split('').every(function (ch, i) { return letters.indexOf(ch) === i; });
  }
  String(text).toUpperCase().split(/[^A-Z-]+/).filter(function (set) { return set.length > 0; }).forEach(function (set) {
    var three = /^([A-Z]{3})-([A-Z])$/.exec(set), two = /^([A-Z]{2})-([A-Z])$/.exec(set);
    if ((three && different(three[1] + three[2])) || (two && different(two[1] + two[2]))) {
      kept.push(set);
    } else if (/^[A-Z]{3}$/.test(set) && different(set)) {
      kept.push(set);
    } else {
      refused.push(set);
    }
  });
  return { kept: kept, refused: refused };
}

// The Unusual heading's breakdown: portals and active guard towers always, then any other kind found.
function unusualSummary(list) {
  var NAMES = { 'Room to fight': ['room to fight', 'rooms to fight'], 'Place to dig': ['place to dig', 'places to dig'] };
  function count(n, one, many) { return n + ' ' + (n === 1 ? one : many); }
  var portals = 0, towers = 0, others = {}, order = [];
  list.forEach(function (entry) {
    if (entry.kind === 'Portals') portals++;
    else if (entry.tower) { if (entry.active) towers++; }
    else { if (!(entry.kind in others)) { others[entry.kind] = 0; order.push(entry.kind); } others[entry.kind]++; }
  });
  var parts = [count(portals, 'portal', 'portals'), count(towers, 'active guard tower', 'active guard towers')];
  order.forEach(function (kind) {
    var names = NAMES[kind] || [kind.toLowerCase(), kind.toLowerCase()];
    parts.push(count(others[kind], names[0], names[1]));
  });
  return parts.join(', ');
}

// The Giant Veins of Gems by element, in VEIN_ORDER: per element, the `per` latest by first-seen time (seen:
// {"x,y": time}; 0 = there before tracking began, listed after the stamped ones), ties by distance from 0,0.
var VEIN_ORDER = ['Default', 'Cold', 'Hot', 'Sleaze', 'Spooky', 'Stench'];
function newestVeins(list, seen, per) {
  var groups = VEIN_ORDER.map(function (el) { return { element: el, veins: [] }; });
  (list || []).forEach(function (room) {
    var xy = String(room.xy).split(',').map(Number);
    if (xy.length !== 2 || !isFinite(xy[0]) || !isFinite(xy[1])) return;
    var group = groups[VEIN_ORDER.indexOf(window.hl.elementOf(room.n) || 'Default')];
    if (!group) return;
    group.veins.push({ n: room.n, x: xy[0], y: xy[1], t: (seen || {})[xy[0] + ',' + xy[1]] || 0, d: xy[0] * xy[0] + xy[1] * xy[1] });
  });
  groups.forEach(function (group) {
    group.veins.sort(function (a, b) { return (b.t - a.t) || (b.d - a.d); });
    group.veins = group.veins.slice(0, per);
  });
  return groups;
}

// The bookmarklets, as [file beside this script, name, what it does]: listed in the report and at the top of
// accessible mode.
var BOOKMARKLETS = [
  ['bookmarklet_install_gem_words.txt', 'Install gem words', 'run once per browser before Sort & Color: stores the room-word lists it uses to tell each room\u2019s element'],
  ['bookmarklet_sort_color.txt', 'Sort & Color', 'colors each list\u2019s rooms by element (both of a room\u2019s first two words must agree), tags them with element and distance, sorts the farthest first and pins the farthest (keeps doing so while the page is open); leaves the Meat Mound list alone'],
  ['bookmarklet_execute.txt', 'Execute', 'one game action per click: Pick them up, Carve Some Out or Again when offered; on the Meat Mound list, its first entry; otherwise the farthest entry of the open list']
];

if (typeof module !== 'undefined') module.exports = { BOOKMARKLETS: BOOKMARKLETS, initialsOf: initialsOf, matches: matches, splitSets: splitSets, unusualSummary: unusualSummary, newestVeins: newestVeins, harvestState: harvestState, harvestGiveUp: harvestGiveUp, copyIsAccessible: copyIsAccessible };
else hl.start('initials.js', BUILT_FOR, [], function () {
  var settings = hl.settings().initials;
  var POPUP = 'labyrinthInitials';
  var HARVEST = '#initials-harvest';
  var START_ROOM = 667 * 1332; // room (0, 0), always open

  // The tubs' effects (the tub's distance from the centre sets the effect's strength), from the session logs.
  var TUBS = [
    ['Cold Tub', 'Waters of Lethe', 'Stench, Sleaze'],
    ['Hot Tub', 'Waters of Acheron', 'Spooky, Cold'],
    ['Sleaze Tub', 'Waters of Cocytus', 'Stench, Hot'],
    ['Spooky Tub', 'Waters of Styx', 'Sleaze, Cold'],
    ['Stench Tub', 'Waters of Pyriphlegethon', 'Hot, Spooky']
  ];
  // The places whose farthest one is listed: the tubs.
  var FARTHEST = TUBS;
  var GIANT = 'Giant Vein of Gems', SEEN_KEY = 'hellLabyrinth.veinSeen', VEINS_EACH = 5;
  // The item each kind of room gives, by the first letter of the room's third word (its kind).
  var ZONES = [['A', 'Abattoir', 'Hell nostril', 'Abattoirs'], ['B', 'Bordello', 'sinful perfume', 'Bordellos'], ['C', 'Casino', 'abandoned beer', 'Casinos'],
    ['D', 'Dungeon', 'rickety shackles', 'Dungeons'], ['E', 'Edifice', 'desk flask', 'Edifices'], ['F', 'Fortress', 'model fortress', 'Fortresses'],
    ['G', 'Gazebo', 'charred bunting', 'Gazebos'], ['H', 'Henge', 'stophenge', 'Henges'], ['I', 'Igloo', 'ice cube from Hell', 'Igloos'],
    ['J', 'Jail', 'delousing powder', 'Jails'], ['K', 'Kiosk', 'Hell newspaper', 'Kiosks'], ['L', 'Library', 'pamphlet of banishing', 'Libraries'],
    ['M', 'Museum', 'old infernal key', 'Museums'], ['N', 'Nursery', 'accursed fruit', 'Nurseries'], ['O', 'Orphanage', 'unused birthday cupcake', 'Orphanages'],
    ['P', 'Prison', 'warm toilet hooch', 'Prisons'], ['Q', 'Quarry', 'infernal chisel', 'Quarries'], ['R', 'Restaurant', 'tortured egg', 'Restaurants'],
    ['S', 'Spire', 'infernal lightning rod', 'Spires'], ['T', 'Theater', 'slightly-burned popcorn', 'Theaters'], ['U', 'Undercroft', 'twice-burned ashes', 'Undercrofts'],
    ['V', 'Vault', 'old infernal lockbox', 'Vaults'], ['W', 'Windmill', 'accursed flour', 'Windmills'], ['X', 'Xylophone-Store', 'infernal xylophone mallet', 'Xylophone-Stores'],
    ['Y', 'Yurt', 'ultraconcentrated patchouli oil', 'Yurts'], ['Z', 'Ziggurat', 'blood of the damned', 'Ziggurats']];
  function zoneOf(letter) { return ZONES.filter(function (z) { return z[0] === letter; })[0]; }

  // A link holding a bookmarklet's code (fetched from its file). For copying (a click does nothing), or, with run,
  // for clicking: the click runs the bookmarklet on this page (nothing happens until its code has arrived).
  function bookmarkletLink(doc, b, run) {
    var link = element(doc, 'a', b[1]), ready = false;
    link.href = '#';
    link.title = b[2] + (run ? '. Click to run it here.' : '. Right-click (or long-press) and copy link address.');
    link.onclick = function () { return run && ready; };
    fetch(location.origin + '/hell_labyrinth/' + b[0] + '?v=' + BUILT_FOR)
      .then(function (r) { return r.ok ? r.text() : ''; })
      .then(function (code) { if (code.trim().indexOf('javascript:') === 0) { link.href = code.trim(); ready = true; } });
    return link;
  }
  // Bookmarklets players can drag to their bookmarks bar (the code is in text files beside this script).
  function renderBookmarklets(doc, root) {
    root.appendChild(element(doc, 'h3', 'Bookmarklets'));
    root.appendChild(element(doc, 'p', 'Here are a few useful bookmarklets I\u2019ve been using to mine. To use them, right-click (or long-press)'
      + ' and copy link address, then create a new bookmark, copy this into the URL, and set the name to Install gem words, Sort & Color or Execute.'));
    root.appendChild(element(doc, 'p', 'Run Install gem words once in each browser first. Then, open a Pile of <element> gems, and hit Sort & Color to'
      + ' sort & color them, then Execute to autoMAGICally open the top link, then Execute again to pick it up and come back to the list.'
      + ' On a Meat Mound, Execute opens the first entry and carves some out.'));
    var table = element(doc, 'table');
    BOOKMARKLETS.forEach(function (b) {
      var row = element(doc, 'tr'), cell = element(doc, 'td');
      cell.appendChild(bookmarkletLink(doc, b));
      row.appendChild(cell);
      row.appendChild(element(doc, 'td', b[2]));
      table.appendChild(row);
    });
    root.appendChild(table);
    var check = element(doc, 'p', 'To read what a bookmarklet does before you add it, paste its code into ');
    var inspector = element(doc, 'a', 'bookmarklet.io/inspector');
    inspector.href = 'https://bookmarklet.io/inspector';
    inspector.target = '_blank';
    inspector.rel = 'noopener noreferrer';
    check.appendChild(inspector);
    check.appendChild(doc.createTextNode(' (it shows the code without running it and flags what it touches).'));
    root.appendChild(check);
  }

  // Every heading starts a section that folds; the ones the player closed stay closed (by heading, without its
  // counts), so the Giant Veins of Gems can be kept out of the way.
  var CLOSED_KEY = 'hellLabyrinth.initialsClosed';
  function sectionKey(text) { return text.split(':')[0].replace(/\s*\(.*$/, '').trim(); }
  function foldSections(doc, root) {
    var closed = [];
    try { closed = JSON.parse(localStorage.getItem(CLOSED_KEY)) || []; } catch (e) { closed = []; }
    Array.prototype.slice.call(root.children).filter(function (el) { return el.tagName === 'H3'; }).forEach(function (h3) {
      var details = doc.createElement('details'), summary = doc.createElement('summary'), key = sectionKey(h3.textContent);
      details.open = closed.indexOf(key) < 0;
      root.insertBefore(details, h3);
      summary.appendChild(h3);
      details.appendChild(summary);
      while (details.nextSibling && details.nextSibling.tagName !== 'H3') details.appendChild(details.nextSibling);
      details.addEventListener('toggle', function () {
        var now = [];
        try { now = JSON.parse(localStorage.getItem(CLOSED_KEY)) || []; } catch (e) { now = []; }
        now = now.filter(function (k) { return k !== key; });
        if (!details.open) now.push(key);
        try { localStorage.setItem(CLOSED_KEY, JSON.stringify(now)); } catch (e) { /* storage full or blocked */ }
      });
    });
  }

  // The table of the 26 kinds of room and their items, with how to look one up in the "More letters" box.
  function renderZones(doc, root) {
    root.appendChild(element(doc, 'h3', 'Items by kind of room'));
    var mine = settings.letters || 'ALT';
    root.appendChild(element(doc, 'p', 'Each kind of room (the third word of its name) gives one item. To find rooms of a kind,'
      + ' type your three letters, a hyphen and the kind\u2019s letter in "More letters" above: ' + mine + '-O lists the'
      + ' Orphanages (unused birthday cupcake) whose other two words start with two of ' + dotted(mine) + ' ('
      + mine[0] + mine[1] + 'O, ' + mine[0] + mine[2] + 'O and ' + mine[1] + mine[2] + 'O), in one list.'));
    var table = element(doc, 'table');
    ZONES.forEach(function (z) {
      var row = element(doc, 'tr');
      row.appendChild(element(doc, 'td', z[0]));
      row.appendChild(element(doc, 'td', z[1]));
      row.appendChild(element(doc, 'td', z[2]));
      table.appendChild(row);
    });
    root.appendChild(table);
  }

  // Point-of-interest categories that are normal; anything else is listed as unusual.
  var KNOWN_POI = ['Accursed Oven', 'Cardboard Box', 'Cold Tub', 'Damned Elf', 'Doorways', 'Gem Vein',
    'Giant Vein of Gems', 'Helletype Terminal', 'Hot Tub', 'Meat Mound', 'Pile of Cold Gems', 'Pile of Hot Gems',
    'Pile of Sleaze Gems', 'Pile of Spooky Gems', 'Pile of Stench Gems', 'Sleaze Tub', 'Sober Demon',
    'Spooky Tub', 'Stench Tub', 'Whiteboard'];
  // Titles a known category's entries may have besides their room's name.
  var KNOWN_TITLES = { Doorways: ['A Tear in the World'] };

  // The unusual entries in acc, as { kind, text, xy }: a point of interest in a category not in KNOWN_POI,
  // or titled other than its room (its title is the text before ", in "); a room to fight not named
  // "The A B C (1)"; a place to dig not "Dig through, next to ...".
  function unusualIn(acc, win) {
    var out = [];
    // Guard towers count as active until the page marks them spent (fallen).
    function towerMark(entry) {
      if (!/ Tower\b/.test(entry.text)) return entry;
      var xy = entry.xy.split(',').map(Number);
      entry.tower = true;
      entry.active = !(win && typeof win.c26spent === 'function' && win.c26spent(xy[0], xy[1]));
      return entry;
    }
    Object.keys(acc.poi || {}).forEach(function (category) {
      acc.poi[category].forEach(function (spot) {
        var title = spot.t === spot.n ? '' : spot.t.split(', in ')[0];
        var known = KNOWN_POI.indexOf(category) >= 0
          && (title === '' || (KNOWN_TITLES[category] || []).indexOf(title) >= 0);
        if (!known) out.push(towerMark({ kind: category, text: spot.t, xy: spot.xy }));
      });
    });
    Object.keys(acc.fight || {}).forEach(function (letter) {
      acc.fight[letter].forEach(function (room) {
        if (!/^The \S+ \S+ \S+ \(1\)$/.test(room.t)) out.push(towerMark({ kind: 'Room to fight', text: room.t, xy: room.xy }));
      });
    });
    Object.keys(acc.dig || {}).forEach(function (letter) {
      acc.dig[letter].forEach(function (spot) {
        if (spot.t.indexOf('Dig through, next to ') !== 0) out.push({ kind: 'Place to dig', text: spot.t, xy: spot.xy });
      });
    });
    return out;
  }

  // From win's accessible-mode lists: { rooms: every fight room as { n: name, xy: "x, y" },
  // tubs: { "Cold Tub": [{ n, xy }, ...], ... }, unusual: see unusualIn, counted: a summary }, or null.
  function roomsIn(win) {
    var acc;
    try { acc = typeof win.c26acc === 'function' ? win.c26acc() : null; } catch (e) { return null; }
    if (!acc || !acc.fight) return null;
    var out = { rooms: [], tubs: {} };
    Object.keys(acc.fight).forEach(function (letter) {
      acc.fight[letter].forEach(function (room) { out.rooms.push({ n: room.n, xy: room.xy }); });
    });
    FARTHEST.forEach(function (tub) {
      out.tubs[tub[0]] = ((acc.poi && acc.poi[tub[0]]) || []).map(function (spot) { return { n: spot.n, xy: spot.xy }; });
    });
    out.giant = ((acc.poi && acc.poi[GIANT]) || []).map(function (spot) { return { n: spot.n, xy: spot.xy }; });
    out.unusual = unusualIn(acc, win);
    out.counted = countOf(acc.poi) + ' points of interest, ' + countOf(acc.fight) + ' rooms to fight, '
      + countOf(acc.dig) + ' places to dig';
    return out;
  }

  function mapLoaded(win) {
    try { return typeof win.c26roominfo === 'function' && !!win.c26roominfo(START_ROOM); } catch (e) { return false; }
  }

  // The page saves its mode in localStorage ("c26acc"), and every open copy of the page follows that
  // setting. In the hidden copy, writes to it are ignored, so the visible map never changes mode.
  function keepModeToItself(win) {
    try {
      var storage = win.Storage.prototype, setItem = storage.setItem, removeItem = storage.removeItem;
      storage.setItem = function (key, value) { if (key !== 'c26acc') return setItem.call(this, key, value); };
      storage.removeItem = function (key) { if (key !== 'c26acc') return removeItem.call(this, key); };
    } catch (e) {}
  }

  // Calls then(data) with the rooms and tubs (see roomsIn), or then(null) when it gives up (see harvestGiveUp). A fresh hidden
  // copy of the page builds the list each time: a page's own list keeps points of interest already used.
  // A copy that opens in accessible mode gives its list straight away; one that opens on the map switches.
  // The copy goes in host, the window the report is shown in (the popup, or the map page): a window
  // behind the popup counts as hidden to the browser, which slows or stops the copy's map from loading.
  var lastProblem = '';   // why the last loadRooms gave up, for the report
  function loadRooms(then, host) {
    var hostWin = host || window;
    var frame = hostWin.document.createElement('iframe');
    frame.style.cssText = 'position: fixed; left: -10000px; top: 0; width: 800px; height: 600px; border: 0;';
    frame.setAttribute('data-hell-labyrinth-harvest', '1');
    frame.src = location.origin + '/crimbo26.php' + HARVEST;
    hostWin.document.body.appendChild(frame);
    var stage = 0, tries = 0, list = null, switched = false;
    var wait = setInterval(function () {
      if (hostWin.closed) { clearInterval(wait); then(null); return; }
      var win = frame.contentWindow, toggle = win && win.document.getElementById('acctoggle');
      if (stage === 0 && (list = roomsIn(win))) {
        stage = 2; // already in accessible mode (the remembered mode): the list is there, no switching
      } else if (stage === 0 && toggle && mapLoaded(win)) {
        keepModeToItself(win);
        // A copy that opened in accessible mode builds its list once it has loaded: switching it would turn the
        // list off. Only a copy on the map is switched (and switched back afterwards).
        if (!copyIsAccessible(win.document)) { toggle.click(); switched = true; }
        stage = 1;
      } else if (stage === 1 && roomsIn(win)) {
        list = roomsIn(win);
        if (switched) toggle.click(); // back to the map; the remembered mode was never changed
        stage = 2;
      } else if (stage === 2 || harvestGiveUp(++tries, loadingLine(win))) {
        clearInterval(wait);
        lastProblem = list ? '' : harvestState(frame.contentWindow, stage);
        frame.remove();
        then(list);
      }
    }, 250);
  }

  function dotted(letters) { return letters.split('').join('.') + '.'; }

  function padLeft(value, width) {
    var text = String(value);
    while (text.length < width) text = ' ' + text;
    return text;
  }

  function element(doc, tag, text) {
    var node = doc.createElement(tag);
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // The newest Giant Veins of Gems, VEINS_EACH of each element, with when this browser first saw each. Seeing
  // the report's list counts as a look (stamps are shared with the map's own vein pins, colors.js).
  function renderVeins(doc, root, giant) {
    root.appendChild(element(doc, 'h3', 'Newest Giant Veins of Gems'));
    var entries = [];
    (giant || []).forEach(function (room) {
      var xy = String(room.xy).split(',').map(Number);
      if (xy.length === 2 && isFinite(xy[0]) && isFinite(xy[1])) entries.push({ x: xy[0], y: xy[1] });
    });
    var stored = null;
    try { var parsed = JSON.parse(localStorage.getItem(SEEN_KEY)); if (parsed && typeof parsed === 'object') stored = parsed; } catch (e) { stored = null; }
    var tracked = hl.veinSeen(entries, stored, Date.now());
    if (tracked.changed) { try { localStorage.setItem(SEEN_KEY, JSON.stringify(tracked.seen)); } catch (e) { /* storage full or blocked */ } }
    var note = element(doc, 'p', 'Press Refresh (or F5) every so often: a vein that appears since the last look shows the time it'
      + ' was first seen, so you can take the fresh ones. If several have the same time, that\u2019s likely when you first ran'
      + ' this tool. ');
    var patience = element(doc, 'span', 'This tool rewards a little patience.');
    patience.style.color = '#ff6b6b';
    note.appendChild(patience);
    note.appendChild(element(doc, 'br'));
    note.appendChild(doc.createTextNode('Earlier times have been around longer: more players may have used them.'));
    root.appendChild(note);
    if (!entries.length) { root.appendChild(element(doc, 'p', 'None known.')); return; }
    var table = element(doc, 'table');
    newestVeins(giant, tracked.seen, VEINS_EACH).forEach(function (group) {
      group.veins.forEach(function (vein, i) {
        var row = element(doc, 'tr');
        var kind = element(doc, 'td', i === 0 ? group.element : '');
        if (hl.ELEMENT_COLORS[group.element]) kind.style.color = hl.ELEMENT_COLORS[group.element];
        row.appendChild(kind);
        row.appendChild(element(doc, 'td', vein.n));
        var where = element(doc, 'td');
        where.className = 'num';
        where.appendChild(centreLink(doc, vein.x, vein.y, vein.x + ', ' + vein.y));
        row.appendChild(where);
        var when = element(doc, 'td', vein.t > 0 ? hl.timeStamp(vein.t) : 'earlier');
        when.className = 'num';
        row.appendChild(when);
        table.appendChild(row);
      });
    });
    root.appendChild(table);
  }

  // A table of the farthest tub of each type: type (without "Tub"), its effect, room, position, distance.
  function renderTubs(doc, root, tubs) {
    root.appendChild(element(doc, 'h3', 'Farthest tubs'));
    var table = element(doc, 'table');
    FARTHEST.forEach(function (tub) {
      var best = null;
      (tubs[tub[0]] || []).forEach(function (spot) {
        var xy = spot.xy.split(',').map(Number), squared = xy[0] * xy[0] + xy[1] * xy[1];
        if (!best || squared > best.squared) best = { name: spot.n, x: xy[0], y: xy[1], squared: squared };
      });
      if (best) best.distance = Math.sqrt(best.squared);   // compared squared; one root for the winner
      var row = element(doc, 'tr');
      row.appendChild(element(doc, 'td', tub[0].replace(/ Tub$/, '')));
      row.appendChild(element(doc, 'td', tub[1]));
      if (!best) {
        row.appendChild(element(doc, 'td', 'none known'));
      } else {
        row.appendChild(element(doc, 'td', best.name));
        var where = element(doc, 'td');
        where.className = 'num';
        where.appendChild(centreLink(doc, best.x, best.y, best.x + ', ' + best.y));
        row.appendChild(where);
        var distance = element(doc, 'td', best.distance.toFixed(1));
        distance.className = 'num';
        row.appendChild(distance);
      }
      table.appendChild(row);
    });
    root.appendChild(table);
  }

  function countOf(groups) {
    return Object.keys(groups || {}).reduce(function (sum, key) { return sum + groups[key].length; }, 0);
  }

  // The unusual entries, farthest first: kind, text, position, distance.
  function renderUnusual(doc, root, data) {
    root.appendChild(element(doc, 'h3', 'Unusual: ' + data.unusual.length + ' (' + unusualSummary(data.unusual) + ')'));
    if (!data.unusual.length) {
      root.appendChild(element(doc, 'p', 'None right now (checked ' + data.counted + ').'));
      return;
    }
    var table = element(doc, 'table');
    data.unusual
      .map(function (entry) { var xy = entry.xy.split(',').map(Number); return { kind: entry.kind, text: entry.text, x: xy[0], y: xy[1], distance: Math.hypot(xy[0], xy[1]) }; })
      .sort(function (a, b) { return b.distance - a.distance; })
      .forEach(function (entry) {
        var row = element(doc, 'tr');
        row.appendChild(element(doc, 'td', entry.kind));
        row.appendChild(element(doc, 'td', entry.text));
        var where = element(doc, 'td');
        where.className = 'num';
        where.appendChild(centreLink(doc, entry.x, entry.y, entry.x + ', ' + entry.y));
        row.appendChild(where);
        var distance = element(doc, 'td', entry.distance.toFixed(1));
        distance.className = 'num';
        row.appendChild(distance);
        table.appendChild(row);
      });
    root.appendChild(table);
  }

  // A link that centres the map on room (x, y).
  function centreLink(doc, x, y, text) {
    var link = element(doc, 'a', text);
    link.href = '#';
    link.title = 'Centre the map here';
    link.onclick = function () { location.hash = '#' + (x + 0.5) + ',' + (y + 0.5) + ',225'; return false; };
    return link;
  }

  // Fills root (in document doc) with the extras box, the farthest tubs and one table per set of letters.
  function render(doc, root, data, extras) {
    root.textContent = '';
    if (!data) {
      root.appendChild(element(doc, 'p', 'Could not get the room list: the labyrinth map did not load in time.'
        + ' Try the Initials link (next to Accessible Mode) again.'));
      if (lastProblem) root.appendChild(element(doc, 'p', 'What happened: ' + lastProblem + '.'));
      return;
    }
    var list = data.rooms;

    var form = element(doc, 'p');
    form.appendChild(doc.createTextNode('More letters (e.g. ABC XYZ, or ABC-X for a kind of room):'));
    form.appendChild(element(doc, 'br'));
    var input = element(doc, 'input');
    input.value = extras.join(' ');
    input.size = 30;
    var go = element(doc, 'button', 'Go');
    go.onclick = function () { render(doc, root, data, parseExtras(input.value)); };
    input.onkeydown = function (event) { if (event.key === 'Enter') go.onclick(); };
    var rerun = element(doc, 'button', 'Refresh');
    rerun.title = 'Get the labyrinth\u2019s rooms and tubs again, then redraw';
    rerun.onclick = function () {
      var extrasNow = parseExtras(input.value);
      root.textContent = 'Loading the labyrinth\u2019s rooms\u2026';
      loadRooms(function (fresh) { render(doc, root, fresh, extrasNow); }, doc.defaultView);
    };
    form.appendChild(input);
    form.appendChild(go);
    form.appendChild(doc.createTextNode(' '));
    form.appendChild(rerun);
    form.appendChild(element(doc, 'span', '  ' + list.length + ' rooms, ' + new Date().toLocaleTimeString()));
    var refused = splitSets(input.value).refused;
    if (refused.length) form.appendChild(element(doc, 'div', 'Not used (each set needs three different letters, or three letters, a hyphen and a kind letter, e.g. ALT-O): ' + refused.join(' ')));
    root.appendChild(form);
    renderVeins(doc, root, data.giant);
    if (settings.farthest) renderTubs(doc, root, data.tubs);

    var own = settings.letters ? [[settings.letters, 'your name']] : [];
    own.concat(settings.extra.concat(extras).map(function (letters) { return [letters, '']; })).forEach(function (set) {
      var hits = matches(list, set[0]);
      var zoned = /^([A-Z]{2,3})-([A-Z])$/.exec(set[0]), zone = zoned && zoneOf(zoned[2]);
      var label;
      if (zoned) {
        var kinds = zone ? zone[3] : zoned[2] + ' rooms';
        var whose = zoned[1] === settings.letters ? 'your name' : dotted(zoned[1]);
        label = kinds + ' - ' + dotted(zoned[1]) + ' (' + kinds + ' + ' + whose + ')';
      } else {
        label = dotted(set[0]) + (set[1] ? ' (' + set[1] + ')' : '');
      }
      root.appendChild(element(doc, 'h3', label + ': ' + hits.length));
      if (!hits.length) return;
      var farthest = Math.max.apply(null, hits.map(function (hit) { return hit.distance; }));
      var xWidth = Math.max.apply(null, hits.map(function (hit) { return String(hit.x).length; }));
      var yWidth = Math.max.apply(null, hits.map(function (hit) { return String(hit.y).length; }));
      var table = element(doc, 'table');
      hits.forEach(function (hit) {
        var row = element(doc, 'tr');
        row.appendChild(element(doc, 'td', dotted(hit.initials)));
        row.appendChild(element(doc, 'td', hit.name));
        var kind = element(doc, 'td', hit.element || 'Default');
        if (hit.element) kind.style.color = hl.ELEMENT_COLORS[hit.element];
        row.appendChild(kind);
        row.appendChild(element(doc, 'td', hit.distance === farthest ? '*' : ''));
        var where = element(doc, 'td');
        where.appendChild(centreLink(doc, hit.x, hit.y, padLeft(hit.x, xWidth) + ', ' + padLeft(hit.y, yWidth)));
        where.className = 'num';
        row.appendChild(where);
        var distance = element(doc, 'td', hit.distance.toFixed(1));
        distance.className = 'num';
        row.appendChild(distance);
        table.appendChild(row);
      });
      root.appendChild(table);
    });
    if (settings.unusual) renderUnusual(doc, root, data);
    renderZones(doc, root);
    renderBookmarklets(doc, root);
    foldSections(doc, root);
  }

  function parseExtras(text) { return splitSets(text).kept; }


  // The report's look, for everything inside scope (a CSS selector).
  function css(scope) {
    return scope + ' { background: #1a1a1a; color: #dcdcdc; font: 13px monospace; }'
      + ' ' + scope + ' h3 { margin: 16px 0 4px; font-size: 14px; display: inline; }'
      + ' ' + scope + ' summary { cursor: pointer; margin-top: 12px; }'
      + ' ' + scope + ' table { border-collapse: collapse; }'
      + ' ' + scope + ' td { padding: 1px 10px 1px 0; }'
      + ' ' + scope + ' td.num { text-align: right; white-space: pre; }'
      + ' ' + scope + ' a { color: #8ab4f8; }'
      + ' ' + scope + ' input, ' + scope + ' button { background: #333; color: #dcdcdc; border: 1px solid #666; }';
  }

  // Opens (or reuses) the report window and shows "Loading..."; null if the browser blocked it.
  function openPopup() {
    var popup = window.open('', POPUP, 'width=720,height=800,scrollbars=yes,resizable=yes');
    if (!popup) return null;
    var doc = popup.document;
    if (!doc.getElementById('initialsStyle')) {
      doc.title = 'Labyrinth initials';
      var style = element(doc, 'style', css('body') + ' body { margin: 12px; }');
      style.id = 'initialsStyle';
      doc.head.appendChild(style);
    }
    doc.body.textContent = 'Loading the labyrinth’s rooms…';
    // The window has no page of its own, so the browser's reload would leave it blank: F5 and Ctrl+R (Cmd+R)
    // run the report's Refresh instead.
    if (!popup.__hlReloadKeys) {
      popup.__hlReloadKeys = true;
      doc.addEventListener('keydown', function (event) {
        var key = (event.key || '').toLowerCase();
        if (key !== 'f5' && !((event.ctrlKey || event.metaKey) && key === 'r')) return;
        event.preventDefault();
        var refresh = Array.prototype.filter.call(doc.querySelectorAll('button'), function (b) { return b.textContent === 'Refresh'; })[0];
        if (refresh) refresh.click();
      });
    }
    return popup;
  }

  function showInPopup(popup, list) {
    if (popup.closed) return;
    render(popup.document, popup.document.body, list, []);
    popup.focus();
  }

  // The report as a panel on the map, for when it opens by itself and the browser blocks the popup.
  function showPanel(list) {
    if (document.getElementById('initialspanel')) return;
    document.head.appendChild(element(document, 'style', css('#initialspanel')));
    var panel = element(document, 'div');
    panel.id = 'initialspanel';
    panel.style.cssText = 'position: fixed; top: 70px; right: 12px; z-index: 20; max-height: 80vh; overflow: auto;'
      + ' padding: 8px 12px; border: 1px solid #666;';
    var close = element(document, 'button', '✕');
    close.title = 'Close';
    close.style.cssText = 'float: right;';
    close.onclick = function () { panel.remove(); };
    var content = element(document, 'div');
    panel.appendChild(close);
    panel.appendChild(content);
    document.body.appendChild(panel);
    render(document, content, list, []);
  }

  // The "Initials" link: the popup opens at once (a click allows it), and fills in when the rooms arrive.
  function onLinkClick() {
    var popup = openPopup();
    loadRooms(function (list) {
      if (popup) showInPopup(popup, list);
      else showPanel(list);
    }, popup || window);
  }

  // After a login: once this page's map has loaded, gets the rooms, then tries a popup, else a panel.
  function showAfterLogin() {
    var tries = 0;
    var wait = setInterval(function () {
      if (mapLoaded(window) || ++tries > 60) {
        clearInterval(wait);
        loadRooms(function (list) {
          if (!list) { showPanel(null); return; }   // say so, with the link to try again, rather than nothing
          var popup = openPopup();
          if (popup) showInPopup(popup, list);
          else showPanel(list);
        });
      }
    }, 500);
  }

  function addLink() {
    var toggle = document.getElementById('acctoggle');
    if (!toggle || document.getElementById('initialslink')) return;
    var link = document.createElement('a');
    link.id = 'initialslink';
    link.href = '#';
    link.textContent = 'Initials';
    link.style.marginRight = '1em';
    link.style.color = getComputedStyle(toggle).color;   // same as Accessible Mode, whatever the theme
    link.onclick = function () { onLinkClick(); return false; };
    toggle.parentNode.insertBefore(link, toggle);
  }

  // The bookmarklets at the top of accessible mode, under the page's intro (inside #acc, so they hide on the map).
  function addAccBookmarklets() {
    var acc = document.getElementById('acc'), intro = document.getElementById('accintro');
    if (!acc || document.getElementById('hlbookmarklets')) return;
    var row = element(document, 'p');
    row.id = 'hlbookmarklets';
    row.appendChild(element(document, 'b', 'Bookmarklets: '));
    BOOKMARKLETS.forEach(function (b, i) {
      if (i) row.appendChild(document.createTextNode(' \u00b7 '));
      row.appendChild(bookmarkletLink(document, b));
    });
    var note = element(document, 'span', ' (right-click a link, Copy link address, and paste it as a new bookmark\u2019s URL; run Install gem words once per browser first.'
      + ' Execute works on the list you have open: open a list, such as a Pile of gems, and sort it with Sort & Color first.'
      + ' Execute clicks the first entry in it, and clicking it again on the next screen makes the choice (Pick them up, or Carve'
      + ' Some Out on a Meat Mound) and brings you back here)');
    note.style.opacity = '0.75';
    row.appendChild(note);
    // A second line whose links run when clicked, on this page: all but Execute, which takes two clicks in a row while
    // the page moves on to the room, so it only works as a bookmark.
    var runRow = element(document, 'p');
    runRow.id = 'hlbookmarkletsrun';
    runRow.appendChild(element(document, 'b', 'Run them here: '));
    BOOKMARKLETS.filter(function (b) { return b[1] !== 'Execute'; }).forEach(function (b, i) {
      if (i) runRow.appendChild(document.createTextNode(' \u00b7 '));
      runRow.appendChild(bookmarkletLink(document, b, true));
    });
    var runNote = element(document, 'span', ' (click to run)');
    runNote.style.opacity = '0.75';
    runRow.appendChild(runNote);
    acc.insertBefore(row, intro ? intro.nextSibling : acc.firstChild);
    acc.insertBefore(runRow, row.nextSibling);
  }

  function start() {
    if (hl.isHiddenCopy() || location.hash === HARVEST) return; // the hidden copy: no link, no report
    addLink();
    addAccBookmarklets();
    if (settings.showNow) showAfterLogin();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
});
