// Endless Hell Labyrinth - IN COLOR: below zoom 120, where the page draws no labels, the finds and "Dig through"
// drawn on a canvas over the map: text, then dots below zoom 40, then specks below zoom 8. Standing towers and
// unusual finds are big red dots at any of these zooms (the whole map is searched every 30 seconds).
// A room (gx, gy) has the id (gy + 667) * 1332 + gx + gy, and c26roombox(id) is its on-screen box.
var BUILT_FOR = '1.3.3';

hl.start('zoomed.js', BUILT_FOR, ['c26roominfo', 'c26title', 'c26spent', 'c26roombox', 'c26frontierdoors'], function () {
  if (hl.isHiddenCopy()) return;
  var LABEL_ZOOM = 120, DOT_ZOOM = 40, SPECK_ZOOM = 8, ROW = 1332, OFFSET = 667, MAX = 664;
  var TOWER = / Tower$/, TOWER_EVERY = 30000;
  var NORMAL = {};
  ['A Gem Vein', 'A Meat Mound', 'A Whiteboard', 'A Cardboard Box', 'A Sober Demon', 'A Damned Elf',
    'A Giant Vein of Gems', 'An Accursed Oven', 'A Pile of Spooky Gems', 'A Pile of Sleaze Gems',
    'A Pile of Hot Gems', 'A Pile of Cold Gems', 'A Pile of Stench Gems', 'A Sleaze Tub', 'A Cold Tub',
    'A Stench Tub', 'A Hot Tub', 'A Spooky Tub', 'A Tear in the World', 'The Helletype Terminal']
    .forEach(function (t) { NORMAL[t] = true; });
  var parts = hl.settings().zoomed;
  var overlay = null, labels = [], scannedView = '', scannedAt = 0, towers = [], towersAt = -TOWER_EVERY;

  function roomId(gx, gy) { return (gy + OFFSET) * ROW + gx + gy; }
  function color(text) { return hl.findColor(text); }

  // Standing towers and unspent unusual finds, as [gx, gy]; loaded is false until the map has open rooms.
  function findTowers() {
    var out = []; out.loaded = false;
    for (var gy = -OFFSET; gy <= MAX; gy++) for (var gx = -OFFSET; gx <= MAX; gx++) {
      var id = roomId(gx, gy);
      if (!c26roominfo(id)) continue;
      out.loaded = true;
      var t = c26title(id);
      if (t && (TOWER.test(t) || !NORMAL[t]) && !c26spent(gx, gy)) out.push([gx, gy]);
    }
    return out;
  }

  // The labels of the rooms on screen, as [text, gx, gy]; b is the box of room (0, 0).
  function scan(b, w, h) {
    var s = b[2], out = [];
    var x0 = Math.max(-OFFSET, Math.floor(-b[0] / s) - 1), x1 = Math.min(MAX, Math.ceil((w - b[0]) / s) + 1);
    var y0 = Math.max(-OFFSET, Math.floor(-b[1] / s) - 1), y1 = Math.min(MAX, Math.ceil((h - b[1]) / s) + 1);
    for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
      var id = roomId(gx, gy);
      if (c26roominfo(id)) {
        var t = c26title(id);
        if (t && !TOWER.test(t) && !c26spent(gx, gy) && !hl.findHidden(t)) out.push([t, gx, gy]);
      } else if (parts.digthrough && (c26roominfo(roomId(gx - 1, gy)) || c26roominfo(roomId(gx + 1, gy))
          || c26roominfo(roomId(gx, gy - 1)) || c26roominfo(roomId(gx, gy + 1)))
          && c26frontierdoors(gx, gy)[0] > 0) {
        out.push(['Dig through', gx, gy]);
      }
    }
    return out;
  }

  function placeOverlay(map) {
    if (!overlay) {
      overlay = document.createElement('canvas');
      overlay.style.cssText = 'position:fixed;pointer-events:none;z-index:5';
      document.body.appendChild(overlay);
    }
    var r = map.getBoundingClientRect();
    if (overlay.width !== map.width || overlay.height !== map.height) { overlay.width = map.width; overlay.height = map.height; }
    overlay.style.left = r.left + 'px'; overlay.style.top = r.top + 'px';
    overlay.style.width = r.width + 'px'; overlay.style.height = r.height + 'px';
    var g = overlay.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, overlay.width, overlay.height);
    var k = hl.pixelScale(map);   // canvas pixels per screen pixel; room boxes are in screen pixels
    g.setTransform(k, 0, 0, k, 0, 0);
    return g;
  }

  function drawLabels(g, b, s) {
    g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineJoin = 'round'; g.strokeStyle = '#fff';
    var outline = hl.settings().outline;   // below zoom 40 the outline's green glow marks the doors
    var glowDoors = s < DOT_ZOOM && outline && outline.on && outline.glow;
    for (var i = 0; i < labels.length; i++) {
      var text = labels[i][0], c = color(text);
      if (glowDoors && text === 'Dig through') continue;
      var x = b[0] + (labels[i][1] + 0.5) * s, y = b[1] + (labels[i][2] + 0.5) * s;
      g.beginPath();
      if (s < SPECK_ZOOM) { g.arc(x, y, Math.max(1.2, s / 2), 0, 2 * Math.PI); g.fillStyle = c; g.fill(); continue; }
      if (s < DOT_ZOOM) { g.arc(x, y, 4, 0, 2 * Math.PI); g.fillStyle = c; g.fill(); g.lineWidth = 1.5; g.stroke(); continue; }
      g.lineWidth = 3; g.strokeText(text, x, y); g.fillStyle = c; g.fillText(text, x, y);
    }
  }

  function drawTowers(g, b, s, now) {
    if (now - towersAt > (towers.loaded ? TOWER_EVERY : 1000)) { towers = findTowers(); towersAt = now; }
    g.fillStyle = hl.kindColor('towers'); g.lineWidth = 2;
    for (var j = 0; j < towers.length; j++) {
      g.beginPath();
      g.arc(b[0] + (towers[j][0] + 0.5) * s, b[1] + (towers[j][1] + 0.5) * s, 9, 0, 2 * Math.PI);
      g.fill(); g.stroke();
    }
  }

  hl.safeFrame('zoomed', function (now) {
    var map = document.querySelector('#view canvas');
    if (!map) return;
    var g = placeOverlay(map);
    var b = c26roombox(roomId(0, 0)), s = b[2];
    if (s >= LABEL_ZOOM) return;
    var view = b.map(Math.round).join(',') + ',' + overlay.width + ',' + overlay.height;
    if ((view !== scannedView && now - scannedAt > 150) || now - scannedAt > 2000) {
      var k = hl.pixelScale(map);
      labels = scan(b, overlay.width / k, overlay.height / k); scannedView = view; scannedAt = now;
    }
    drawLabels(g, b, s);
    if (parts.reddots) drawTowers(g, b, s, now);
  }, function () { if (overlay) overlay.remove(); });
});
