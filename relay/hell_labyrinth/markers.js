// Endless Hell Labyrinth - IN COLOR: guard towers (red) and portals (blue) as big dots below zoom 120, where the page
// draws no labels; each has its own switch ("towers", "portals"). Towers come from the page's own tower table
// (c26locked().towers), which keeps defeated towers. Portals ("A Tear in the World") are found by scanning the map
// a few rows a frame; where one leads comes from portal_data.js (players' list, not complete). Hovering a dot shows
// a tooltip (the tower's room, or the portal's room and destination) and, for a portal, a blue line to where it leads.
// Clicking tower or portal dots joins them with red lines in click order, towers and portals in one path (saved in
// this browser; Undo / Clear by the map). A loop that closes (back to a dot already in it) gets a white circle at
// the centre of its area: a tower dot's size when the whole map fits on screen, fixed to the map so it grows as the
// map zooms in, and drawn at every zoom (also at 120 and up, where the dots aren't drawn).
var BUILT_FOR = '1.4.23';

hl.start('markers.js', BUILT_FOR, ['c26locked', 'c26roombox', 'c26open', 'c26poiimage', 'c26title', 'c26roomcode', 'c26elat'], function () {
  if (hl.isHiddenCopy()) return;
  var settings = hl.settings(), showTowers = !!(settings.towers && settings.towers.on), showPortals = !!(settings.portals && settings.portals.on);
  var N = 1333, C = 666, ROOM_00 = 667 * 1332, ROWS_PER_FRAME = 24, RESCAN = 60000, TOWERS_EVERY = 5000;
  var ELN = [null, 'physical', 'hot', 'cold', 'stench', 'spooky', 'sleaze'], PORTAL_IMG = 'poi_teleporter.png';
  var DEST = window.hl.PORTALS || {}, PORTAL_COLOR = '#2a6df4';
  var PATH_KEY = 'hellLabyrinth.towerPath', path = [];
  try { var saved = JSON.parse(localStorage.getItem(PATH_KEY)); if (Array.isArray(saved)) path = saved; } catch (e) { path = []; }
  var layer = null, towers = [], portals = [], scan = null, scannedAt = -RESCAN, towersAt = -TOWERS_EVERY, sent = '', hover = null;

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
        if (c26open(i) && c26poiimage(gx, scan.gy) === PORTAL_IMG) scan.found.push([gx, scan.gy]);
      }
    }
    if (scan.gy > C) { portals = scan.found; scan = null; }
  }

  function list() {
    var out = [];
    if (showTowers) towers.forEach(function (t) { out.push({ kind: 'tower', gx: t[0], gy: t[1] }); });
    if (showPortals) portals.forEach(function (p) { out.push({ kind: 'portal', gx: p[0], gy: p[1] }); });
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
    var d = { towers: showTowers ? towers : [], portals: showPortals ? portals : [], towerColor: hl.kindColor('towers'),
      portalColor: PORTAL_COLOR, path: path, hullR: hullRadius(), hover: h ? { from: [hover.gx, hover.gy], to: [h[0], h[1]] } : null };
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
    if (m.kind === 'tower') {
      tip.appendChild(line(c26title(roomId(m.gx, m.gy)) || 'Guard tower', '#ff8a80'));
      tip.appendChild(line('in ' + (nameAt(m.gx, m.gy) || 'an unknown room') + ' (' + m.gx + ', ' + m.gy + ')'));
    } else {
      var dst = DEST[m.gx + ',' + m.gy];
      tip.appendChild(line('A Tear in the World', '#8ab4f8'));
      tip.appendChild(line('in ' + placeText(m.gx, m.gy, 'an unknown room')));
      if (dst) tip.appendChild(line('leads to ' + placeText(dst[0], dst[1], dst[3].split('').join('.') + '.')));
      else tip.appendChild(line('destination unknown (not on the players’ list yet)', '#9e9e9e'));
    }
    tip.style.left = (x + 14) + 'px'; tip.style.top = (y + 14) + 'px'; tip.style.display = 'block';
  }
  document.addEventListener('mousemove', function (ev) {
    var map = document.querySelector('#view canvas');
    if (!map || !layer) return;
    var b = c26roombox(ROOM_00), m = null;
    if (ev.target === map && b[2] < 120) {
      var r = map.getBoundingClientRect();
      m = hl.markerAt(list(), ev.clientX - r.left, ev.clientY - r.top, { b0: b[0], b1: b[1], s: b[2] });
    }
    hover = m;
    if (m) showTip(m, ev.clientX, ev.clientY); else tip.style.display = 'none';
    send();
  }, true);

  // Joining dots: a click on a tower or portal dot (below zoom 120) adds it to the lines; Undo and Clear sit by the map.
  var bar = document.createElement('div');
  bar.style.cssText = 'position:fixed;z-index:30;display:none;background:#1a1a1a;color:#dcdcdc;border:1px solid #666;'
    + 'padding:3px 6px;font:12px Arial,sans-serif';
  bar.appendChild(document.createTextNode('Lines: '));
  function button(text, fn) {
    var b = document.createElement('button'); b.type = 'button'; b.textContent = text;
    b.style.cssText = 'margin-left:4px;background:#333;color:#dcdcdc;border:1px solid #666;cursor:pointer';
    b.addEventListener('click', function (ev) { ev.stopPropagation(); fn(); });
    bar.appendChild(b);
  }
  function savePath() { try { localStorage.setItem(PATH_KEY, JSON.stringify(path)); } catch (e) {} send(); }
  button('Undo', function () { path = path.slice(0, -1); savePath(); });
  button('Clear', function () { path = []; savePath(); });
  document.body.appendChild(bar);
  document.addEventListener('click', function (ev) {
    var map = document.querySelector('#view canvas');
    if (!map || ev.target !== map) return;
    var b = c26roombox(ROOM_00);
    if (b[2] >= 120) return;
    var r = map.getBoundingClientRect(), m = hl.markerAt(list(), ev.clientX - r.left, ev.clientY - r.top, { b0: b[0], b1: b[1], s: b[2] });
    if (!m) return;
    path = hl.addToPath(path, [m.gx, m.gy]);
    savePath();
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
    bar.style.display = path.length && c26roombox(ROOM_00)[2] < 120 ? 'block' : 'none';
    bar.style.left = (rr.left + 8) + 'px'; bar.style.top = (rr.top + 8) + 'px';
    layer.view(layer.place(map, c26roombox(ROOM_00)));
  }, function () { if (layer) layer.remove(); tip.remove(); bar.remove(); });
});
