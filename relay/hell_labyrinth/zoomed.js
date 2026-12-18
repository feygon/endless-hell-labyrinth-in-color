// Endless Hell Labyrinth - IN COLOR: below zoom 120, where the page draws no labels, the finds and "Dig through"
// drawn on a canvas over the map: text, then dots below zoom 40, then specks below zoom 8. Standing towers and
// unusual finds are big red dots at any of these zooms. The whole map is indexed in the background, a few rows
// a frame, every 5 seconds; each frame only draws the indexed items that are on screen, so zooming never waits
// on a scan. "Dig through" rooms come from outline.js when it's on, else from this script's own door checks.
// A room (gx, gy) has the id (gy + 667) * 1332 + gx + gy, and c26roombox(id) is its on-screen box.
var BUILT_FOR = '1.4.1';

hl.start('zoomed.js', BUILT_FOR, ['c26roominfo', 'c26title', 'c26spent', 'c26roombox', 'c26frontierdoors'], function () {
  if (hl.isHiddenCopy()) return;
  var ROW = 1332, OFFSET = 667, MAX = 664;
  var TOWER = / Tower$/, TOWER_EVERY = 30000;
  var NORMAL = {};
  ['A Gem Vein', 'A Meat Mound', 'A Whiteboard', 'A Cardboard Box', 'A Sober Demon', 'A Damned Elf',
    'A Giant Vein of Gems', 'An Accursed Oven', 'A Pile of Spooky Gems', 'A Pile of Sleaze Gems',
    'A Pile of Hot Gems', 'A Pile of Cold Gems', 'A Pile of Stench Gems', 'A Sleaze Tub', 'A Cold Tub',
    'A Stench Tub', 'A Hot Tub', 'A Spooky Tub', 'A Tear in the World', 'The Helletype Terminal']
    .forEach(function (t) { NORMAL[t] = true; });
  var parts = hl.settings().zoomed;
  var ROWS_PER_FRAME = 24, CHECKS_PER_FRAME = 300, REINDEX = 5000, SIZE = 1332;
  var index = null, job = null, indexedAt = -REINDEX;

  function roomId(gx, gy) { return (gy + OFFSET) * ROW + gx + gy; }
  function color(text) { return hl.findColor(text); }

  // A background index of the map: finds as [text, gx, gy], towers and unusual finds as [gx, gy], and (only when
  // outline.js is off) the "Dig through" rooms. Rows first, then the door checks, a few per frame.
  function startIndex() {
    return { gy: -OFFSET, finds: [], towers: [], loaded: false, near: parts.digthrough && !outlineOn()
      ? new Uint8Array(SIZE * SIZE) : null, candidates: [], next: 0, digs: [] };
  }
  function stepIndex(j) {
    if (j.gy <= MAX) {
      var stop = Math.min(MAX, j.gy + ROWS_PER_FRAME - 1);
      for (; j.gy <= stop; j.gy++) for (var gx = -OFFSET; gx <= MAX; gx++) {
        var id = roomId(gx, j.gy);
        if (!c26roominfo(id)) continue;
        j.loaded = true;
        if (j.near) markNear(j, gx, j.gy);
        var t = c26title(id);
        if (!t || c26spent(gx, j.gy)) continue;
        if (TOWER.test(t) || !NORMAL[t]) j.towers.push([gx, j.gy]);
        if (!TOWER.test(t)) j.finds.push([t, gx, j.gy]);
      }
      return false;
    }
    var end = Math.min(j.candidates.length, j.next + CHECKS_PER_FRAME);
    for (; j.next < end; j.next++) {
      var c = j.candidates[j.next], d = c26frontierdoors(c[0], c[1]);
      if (d && d[0] > 0) j.digs.push(c);
    }
    return j.next >= j.candidates.length;
  }
  // Closed rooms next to the open room (gx, gy) become door candidates, once each.
  function markNear(j, gx, gy) {
    [[gx - 1, gy], [gx + 1, gy], [gx, gy - 1], [gx, gy + 1]].forEach(function (p) {
      if (p[0] < -OFFSET || p[0] > MAX || p[1] < -OFFSET || p[1] > MAX) return;
      var i = (p[1] + OFFSET) * SIZE + p[0] + OFFSET;
      if (j.near[i] || c26roominfo(roomId(p[0], p[1]))) return;
      j.near[i] = 1; j.candidates.push(p);
    });
  }
  function outlineOn() { var o = hl.settings().outline; return !!(o && o.on); }
  function digRooms() { return outlineOn() ? (hl.doorRooms || []) : (index ? index.digs : []); }

  // Send the drawing data when the index or the shared doors change: hidden kinds left out, colors resolved.
  function send() {
    var outline = hl.settings().outline, items = [];
    index.finds.forEach(function (f) { if (!hl.findHidden(f[0])) items.push([f[0], color(f[0]), f[1], f[2]]); });
    layer.data({ items: items, digs: parts.digthrough ? digRooms() : null, digColor: color('Dig through'),
      towers: index.towers, towerColor: hl.kindColor('towers'), reddots: !!parts.reddots,
      glowDoors: !!(outline && outline.on && outline.glow) });
  }

  var layer = null, sentIndex = null, sentDoors = -1;
  hl.safeFrame('zoomed', function (now) {
    var map = document.querySelector('#view canvas');
    if (!map) return;
    if (job) { if (stepIndex(job)) { index = job; job = null; } }
    else if (now - indexedAt > (index && index.loaded ? REINDEX : 1000)) { indexedAt = now; job = startIndex(); }
    if (!index) return;
    if (!layer) layer = hl.layer('zoomed', 5, hl.drawFinds);
    var doorsAt = hl.doorRoomsAt || 0;
    if (index !== sentIndex || doorsAt !== sentDoors) { sentIndex = index; sentDoors = doorsAt; send(); }
    // Drawing happens on the layer's worker thread where the browser allows it.
    layer.view(layer.place(map, c26roombox(roomId(0, 0))));
  }, function () { if (layer) layer.remove(); });
});
