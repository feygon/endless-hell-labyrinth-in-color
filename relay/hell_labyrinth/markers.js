// Endless Hell Labyrinth - IN COLOR: guard towers (red) and portals (blue) as big dots below zoom 120, where the page
// draws no labels; each has its own switch ("towers", "portals"). Towers come from the page's own tower table
// (c26locked().towers), which keeps defeated towers. Portals ("A Tear in the World", and any room on the portal list) are found by scanning the map
// a few rows a frame; where one leads comes from portal_data.js (players' list, not complete). Hovering a dot shows
// a tooltip (the tower's room, or the portal's room and destination) and, for a portal, a blue line to where it leads.
// Clicking tower or portal dots joins them with lines in click order (blue between two portals, else red), starting
// from the dot with the white ring (saved in this browser; Undo / Clear / Destinations by the map). Clicking a line
// removes it, and Undo no longer reaches it. Destinations, when on, adds a dashed blue line from each joined portal to
// where it leads. The first closed loop among the lines gets a white circle at the average of its outer convex hull's
// corners: a tower dot's size when the whole map fits on screen, fixed to the map so it grows as the map zooms in,
// and drawn at every zoom (also at 120 and up, where the dots aren't drawn). A click counts only if the mouse barely moved (not the end of a drag).
// The "Show:" buttons by the map limit the dots to rooms of the chosen elements (saved in this browser). "Turn this
// off" switches towers and portals off in KoLmafia and clears the lines, the Undo stack, the dots and the toolbar.
var BUILT_FOR = '1.5.10';

hl.start('markers.js', BUILT_FOR, ['c26locked', 'c26roombox', 'c26open', 'c26poiimage', 'c26title', 'c26roomcode', 'c26elat'], function () {
  if (hl.isHiddenCopy()) return;
  var settings = hl.settings(), showTowers = !!(settings.towers && settings.towers.on), showPortals = !!(settings.portals && settings.portals.on);
  var N = 1333, C = 666, ROOM_00 = 667 * 1332, ROWS_PER_FRAME = 24, RESCAN = 60000, TOWERS_EVERY = 5000;
  var ELN = [null, 'physical', 'hot', 'cold', 'stench', 'spooky', 'sleaze'], PORTAL_IMG = 'poi_teleporter.png';
  var DEST = window.hl.PORTALS || {}, PORTAL_COLOR = '#2a6df4';
  // Lines are kept under LINES_KEY; the 1.4.23 path under OLD_PATH_KEY is read once to start them and left as it was.
  var LINES_KEY = 'hellLabyrinth.lines', OLD_PATH_KEY = 'hellLabyrinth.towerPath', DESTS_KEY = 'hellLabyrinth.lineDestinations';
  var SHOW_KEY = 'hellLabyrinth.dotElements', shownElements = [];
  var lines = { segs: [], end: null }, showDests = false;
  try {
    var saved = JSON.parse(localStorage.getItem(LINES_KEY));
    if (saved && Array.isArray(saved.segs)) lines = { segs: saved.segs, end: saved.end || null };
    else lines = hl.linesFromPath(JSON.parse(localStorage.getItem(OLD_PATH_KEY)));
    showDests = localStorage.getItem(DESTS_KEY) === '1';
    var el = JSON.parse(localStorage.getItem(SHOW_KEY));
    if (Array.isArray(el)) shownElements = el.filter(function (n) { return n >= 1 && n <= 6; });
  } catch (e) { lines = { segs: [], end: null }; }
  var layer = null, towers = [], portals = [], scan = null, scannedAt = -RESCAN, towersAt = -TOWERS_EVERY, sent = '', hover = null, hoverLine = -1;

  // The page's word lists, read once from its script, for room names.
  var WORDS = (function () {
    var src = Array.prototype.map.call(document.scripts, function (s) { return s.textContent; }).filter(function (t) { return t.indexOf('var WORDS = ') >= 0; })[0];
    try { return JSON.parse(src.match(/var WORDS = (\{.*?\});\n/)[1]); } catch (e) { return null; }
  })();
  function roomId(gx, gy) { return (gy + C) * N + gx + C; }
  function nameAt(gx, gy) { return hl.roomName(WORDS, ELN[c26elat(gx, gy)], c26roomcode(gx, gy)); }
  // A room's name, position and element for a portal tooltip, e.g. "The Fiery Oven Jail (3, 4), Hot".
  function placeText(gx, gy, fallback) {
    var el = hl.elementName(c26elat(gx, gy));
    return (nameAt(gx, gy) || fallback) + ' (' + gx + ', ' + gy + ')' + (el ? ', ' + el : '');
  }

  // One step of the portal scan: a few rows of the map, the rooms whose point of interest is a portal.
  function scanStep() {
    for (var stop = Math.min(C, scan.gy + ROWS_PER_FRAME - 1); scan.gy <= stop; scan.gy++) {
      for (var gx = -C; gx <= C; gx++) {
        var i = roomId(gx, scan.gy);
        if (c26open(i) && hl.isPortalRoom(c26poiimage(gx, scan.gy), gx + ',' + scan.gy, DEST)) scan.found.push([gx, scan.gy]);
      }
    }
    if (scan.gy > C) { portals = scan.found; scan = null; }
  }

  // The tower and portal dots shown: switched on, and in rooms of the chosen elements.
  function elementAt(c) { return c26elat(c[0], c[1]); }
  function shownTowers() { return showTowers ? hl.byElement(towers, elementAt, shownElements) : []; }
  function shownPortals() { return showPortals ? hl.byElement(portals, elementAt, shownElements) : []; }
  function list() {
    var out = [];
    shownTowers().forEach(function (t) { out.push({ kind: 'tower', gx: t[0], gy: t[1] }); });
    shownPortals().forEach(function (p) { out.push({ kind: 'portal', gx: p[0], gy: p[1] }); });
    return out;
  }
  // The ring's radius in rooms: a tower dot's 9 px at the zoom where the whole map fits on screen.
  function hullRadius() {
    var map = document.querySelector('#view canvas');
    if (!map || typeof c26mapbox !== 'function') return 0;
    var mb = c26mapbox(), r = map.getBoundingClientRect(), b = mb && mb.box;
    if (!b || !(b[2] > b[0]) || !(b[3] > b[1]) || !(r.width > 0)) return 0;
    return 9 / Math.min(r.width / (b[2] - b[0]), r.height / (b[3] - b[1]));
  }
  function send() {
    var h = hover && hover.kind === 'portal' && DEST[hover.gx + ',' + hover.gy];
    var d = { towers: shownTowers(), portals: shownPortals(), allPortals: portals, towerColor: hl.kindColor('towers'),
      portalColor: PORTAL_COLOR, segs: lines.segs, end: lines.end, hoverLine: hoverLine, dests: showDests ? hl.destLines(lines.segs, DEST) : [],
      hullR: hullRadius(), hover: h ? { from: [hover.gx, hover.gy], to: [h[0], h[1]] } : null };
    var key = JSON.stringify(d);
    if (key !== sent) { sent = key; layer.data(d); }
  }

  // The tooltip: a small dark box by the mouse.
  var tip = document.createElement('div');
  tip.style.cssText = 'position:fixed;z-index:30;display:none;pointer-events:none;background:#1a1a1a;color:#dcdcdc;'
    + 'border:1px solid #666;padding:4px 8px;font:12px Arial,sans-serif;max-width:360px;white-space:normal';
  document.body.appendChild(tip);
  function line(text, color) { var el = document.createElement('div'); el.textContent = text; if (color) el.style.color = color; return el; }
  function showTip(m, x, y) {
    tip.textContent = '';
    if (m.kind === 'line') {
      tip.appendChild(line('Line (' + m.seg[0].join(', ') + ') to (' + m.seg[1].join(', ') + ')'));
      tip.appendChild(line('Click to remove this line', '#9e9e9e'));
    } else if (m.kind === 'tower') {
      tip.appendChild(line(c26title(roomId(m.gx, m.gy)) || 'Guard tower', '#ff8a80'));
      tip.appendChild(line('in ' + (nameAt(m.gx, m.gy) || 'an unknown room') + ' (' + m.gx + ', ' + m.gy + ')'));
    } else {
      var dst = DEST[m.gx + ',' + m.gy];
      tip.appendChild(line(c26title(roomId(m.gx, m.gy)) || 'A Tear in the World', '#8ab4f8'));
      tip.appendChild(line('in ' + placeText(m.gx, m.gy, 'an unknown room')));
      if (dst) tip.appendChild(line('leads to ' + placeText(dst[0], dst[1], dst[3].split('').join('.') + '.')));
      else tip.appendChild(line('destination unknown (not on the players’ list yet)', '#9e9e9e'));
    }
    tip.style.left = (x + 14) + 'px'; tip.style.top = (y + 14) + 'px'; tip.style.display = 'block';
  }
  document.addEventListener('mousemove', function (ev) {
    var map = document.querySelector('#view canvas');
    if (!map || !layer) return;
    var b = c26roombox(ROOM_00), m = null, ln = -1;
    if (ev.target === map && b[2] < 120) {
      var r = map.getBoundingClientRect(), v = { b0: b[0], b1: b[1], s: b[2] }, px = ev.clientX - r.left, py = ev.clientY - r.top;
      m = hl.markerAt(list(), px, py, v);
      if (!m) ln = hl.lineAt(lines.segs, px, py, v);
    }
    hover = m; hoverLine = ln;
    if (m) showTip(m, ev.clientX, ev.clientY);
    else if (ln >= 0) showTip({ kind: 'line', seg: lines.segs[ln] }, ev.clientX, ev.clientY);
    else tip.style.display = 'none';
    send();
  }, true);

  // Joining dots: a click on a tower or portal dot (below zoom 120) adds a line to it, and a click on a line removes it;
  // Undo, Clear and Destinations sit by the map.
  var bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;z-index:30;display:none;background:#1a1a1a;color:#dcdcdc;border:1px solid #666;'
    + 'padding:3px 6px;font:12px Arial,sans-serif';
  var showRow = document.createElement('div'), lineRow = document.createElement('div'), offRow = document.createElement('div');
  // One narrow column at the map's left edge: a label, then its buttons one per line.
  lineRow.style.marginTop = '6px';
  showRow.appendChild(document.createTextNode('Show:'));
  lineRow.appendChild(document.createTextNode('Lines:'));
  offRow.style.marginTop = '6px';
  bar.appendChild(showRow); bar.appendChild(lineRow); bar.appendChild(offRow);
  function button(text, fn, row) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.style.cssText = 'display:block;width:100%;margin-top:3px;text-align:left;background:#333;color:#dcdcdc;border:1px solid #666;cursor:pointer';
    b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); });
    (row || lineRow).appendChild(b);
    return b;
  }
  // Show: All, then one toggle per element, in that element's color (brighter shades for the dark box).
  var EL_TEXT = ['', '#dcdcdc', '#ff6b6b', '#7aa7ff', '#6fd36f', '#c8c8c8', '#d38cff'], elButtons = [];
  var allButton = button('All', function () { setShown([]); }, showRow);
  allButton.title = 'Show the dots in every element';
  [1, 2, 3, 4, 5, 6].forEach(function (n) {
    var b = button(hl.elementName(n), function () {
      var i = shownElements.indexOf(n);
      setShown(i >= 0 ? shownElements.filter(function (x) { return x !== n; }) : shownElements.concat([n]));
    }, showRow);
    b.style.color = EL_TEXT[n];
    b.title = 'Show or hide the tower and portal dots in ' + hl.elementName(n) + ' rooms';
    elButtons[n] = b;
  });
  function showShownButtons() {
    allButton.setAttribute('aria-pressed', shownElements.length ? 'false' : 'true');
    allButton.style.background = shownElements.length ? '#333' : '#555';
    elButtons.forEach(function (b, n) {
      var on = shownElements.indexOf(n) >= 0;
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      b.style.background = on ? '#555' : '#333';
      b.style.borderColor = on ? EL_TEXT[n] : '#666';
    });
  }
  function setShown(next) {
    shownElements = next;
    try { localStorage.setItem(SHOW_KEY, JSON.stringify(shownElements)); } catch (e) {}
    hover = null; tip.style.display = 'none';
    showShownButtons(); send();
  }
  showShownButtons();
  function saveLines(next) {
    lines = next; hoverLine = -1; tip.style.display = 'none';
    try { localStorage.setItem(LINES_KEY, JSON.stringify(lines)); } catch (e) {}
    send();
  }
  button('Undo', function () { saveLines(hl.undoLine(lines)); });
  button('Clear', function () { saveLines({ segs: [], end: null }); });
  var destButton = button('', function () {
    showDests = !showDests;
    try { localStorage.setItem(DESTS_KEY, showDests ? '1' : '0'); } catch (e) {}
    showDestButton(); send();
  });
  destButton.title = 'Show where each portal in the lines leads';
  function showDestButton() {
    destButton.textContent = 'Destinations: ' + (showDests ? 'on' : 'off');
    destButton.setAttribute('aria-pressed', showDests ? 'true' : 'false');
    destButton.style.background = showDests ? '#1e3a6e' : '#333';
  }
  showDestButton();
  // Turn this off: towers and portals off in KoLmafia (the settings page turns them back on), and nothing left here.
  var offButton = button('Turn this off', function () {
    showTowers = showPortals = false; towers = []; portals = []; scan = null; hover = null;
    showDests = false; shownElements = [];
    try { localStorage.setItem(DESTS_KEY, '0'); localStorage.setItem(SHOW_KEY, '[]'); } catch (e) {}
    showDestButton(); showShownButtons();
    saveLines({ segs: [], end: null });
    var body = new URLSearchParams();
    body.set('off', 'towers portals'); body.set('pwd', window.hellLabyrinthPwd || '');
    fetch('/relay_HellLabyrinth.ash', { method: 'POST', body: body, credentials: 'same-origin' }).catch(function () {});
  }, offRow);
  offButton.style.borderColor = '#c0392b';
  offButton.title = 'Turns off the tower and portal dots (in the HellLabyrinth settings too) and clears your lines';
  document.body.appendChild(bar);
  // Where the mouse went down on the map: a click that ends a drag (panning the map) is not a click on a dot or line.
  var down = null;
  document.addEventListener('mousedown', function (ev) { down = [ev.clientX, ev.clientY]; }, true);
  document.addEventListener('click', function (ev) {
    var map = document.querySelector('#view canvas');
    if (!map || ev.target !== map) return;
    if (down && Math.abs(ev.clientX - down[0]) + Math.abs(ev.clientY - down[1]) > 4) return;
    var b = c26roombox(ROOM_00);
    if (b[2] >= 120) return;
    var r = map.getBoundingClientRect(), v = { b0: b[0], b1: b[1], s: b[2] }, px = ev.clientX - r.left, py = ev.clientY - r.top;
    var m = hl.markerAt(list(), px, py, v);
    if (m) { saveLines(hl.addLine(lines, [m.gx, m.gy])); return; }
    var ln = hl.lineAt(lines.segs, px, py, v);
    if (ln >= 0) saveLines(hl.removeLine(lines, ln));
  }, true);

  hl.safeFrame('markers', function (now) {
    var map = document.querySelector('#view canvas');
    if (!map) return;
    if (!layer) layer = hl.layer('markers', 6, hl.drawMarkers);
    if (showTowers && now - towersAt > TOWERS_EVERY) { towersAt = now; towers = hl.towerCells((c26locked() || {}).towers); }
    if (showPortals) {
      if (scan) scanStep();
      else if (now - scannedAt > RESCAN && c26open(roomId(0, 0))) { scannedAt = now; scan = { gy: -C, found: [] }; }
    }
    send();
    var rr = map.getBoundingClientRect();
    var rows = hl.toolbarRows(rr, c26roombox(ROOM_00)[2], !!(lines.segs.length || lines.end), showTowers || showPortals);
    bar.style.display = rows.bar ? 'block' : 'none';
    showRow.style.display = rows.show ? 'block' : 'none';
    lineRow.style.display = rows.lines ? 'block' : 'none';
    offRow.style.display = rows.bar ? 'block' : 'none';
    bar.style.left = (rr.left + 8) + 'px'; bar.style.top = (rr.top + 8) + 'px';
    layer.view(layer.place(map, c26roombox(ROOM_00)));
  }, function () { if (layer) layer.remove(); tip.remove(); bar.remove(); });
});
