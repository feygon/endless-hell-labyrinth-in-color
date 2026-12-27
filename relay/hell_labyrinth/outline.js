// Endless Hell Labyrinth - IN COLOR: at the dots-only zooms of the map (below zoom 40, where zoomed.js draws
// finds as dots instead of words), a scarlet line around the outside of the open
// rooms, like a wall on a blueprint. Where a "Dig through" leads out of the shape, the wall has a gap,
// marked by a forest green tick on each side, like a door, and a soft green glow wide enough to show past the
// "Dig through" dots at far zoom.
//   Hull:    each closed area (closed rooms joined side to side) that reaches the edge of the map or has at
//            least 100 rooms, and every smaller pocket inside the shape that has a "Dig through" on its border.
//            A pocket with no "Dig through" is a plain void and gets nothing.
//   Zooms:   below 40, wall, ticks and glow; at 40 and up (outline.close), wall and ticks, no glow.
//   Grid:    (its own switch, "grid", off unless switched on; works with the outline off) lighter red lines on
//            every side two open rooms share, where rooms are at least 6 px across. With the outline off, only the
//            grid is built: no hull, no door checks.
//   Doors:   c26frontierdoors(gx, gy)[0] on a closed room is a mask of the open rooms with a door into it:
//            1 north (gy - 1), 2 east (gx + 1), 4 south (gy + 1), 8 west (gx - 1). It is slow (about 0.7 s
//            over the whole frontier), so the rooms are checked a few hundred per frame.
// The outline is rebuilt every 30 seconds (every second while the map data is still arriving, until the count
// of open rooms holds still); the last one stays on screen meanwhile. It is drawn on its own canvas under the dots, which ignores clicks, by hl.drawOutline (common.js), on a worker thread where the browser allows it.
var BUILT_FOR = '1.4.17';

hl.start('outline.js', BUILT_FOR, ['c26roominfo', 'c26roombox', 'c26frontierdoors'], function () {
  if (hl.isHiddenCopy()) return;
  var parts = hl.settings().outline, walls = !!parts.on, gridOn = !!(hl.settings().grid && hl.settings().grid.on);
  var ROW = 1332, OFFSET = 667, SIZE = 1332, EVERY = 30000, CHECKS_PER_FRAME = 300, HOLE_MIN = 100;

  var layer = null, built = false, builtAt = -EVERY, job = null, lastCount = -1, steady = false;

  function roomId(gx, gy) { return (gy + OFFSET) * ROW + gx + gy; }

  // Starts a rebuild: which rooms are open, which closed rooms are outside, and which of those to check for doors.
  function startJob() {
    var open = new Uint8Array(SIZE * SIZE), x0 = SIZE, x1 = -1, y0 = SIZE, y1 = -1, count = 0;
    for (var y = 0; y < SIZE; y++) for (var x = 0; x < SIZE; x++) {
      if (c26roominfo(roomId(x - OFFSET, y - OFFSET))) {
        open[y * SIZE + x] = 1; count++;
        if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y;
      }
    }
    if (x1 < 0) return null;
    // The map data arrives in parts: rebuild every second until the count of open rooms stops changing.
    steady = count === lastCount;
    lastCount = count;
    if (!walls) return { open: open, areas: null, frontier: [], next: 0, doors: null, box: [x0, y0, x1, y1] };
    var areas = hl.hullAreas(open, SIZE, HOLE_MIN);
    return { open: open, areas: areas, frontier: areas.frontier, next: 0, doors: new Uint8Array(SIZE * SIZE),
      box: [x0, y0, x1, y1] };
  }

  // Checks the next few frontier rooms for doors; true when all are done.
  function stepJob(j) {
    var stop = Math.min(j.frontier.length, j.next + CHECKS_PER_FRAME);
    for (; j.next < stop; j.next++) {
      var i = j.frontier[j.next], d = c26frontierdoors(i % SIZE - OFFSET, Math.floor(i / SIZE) - OFFSET);
      if (d && d[0] > 0) j.doors[i] = d[0];
    }
    return j.next >= j.frontier.length;
  }

  // The walls as one path, and the gaps, from a finished job, in room units.
  function finishJob(j) {
    var e = walls ? hl.hullEdges(j.open, j.areas, j.doors, SIZE, j.box) : { walls: [], gaps: [] }, wl = [[], [], [], []], gl = [];
    e.walls.forEach(function (w) { wl[w[4]].push(w[0] - OFFSET, w[1] - OFFSET, w[2] - OFFSET, w[3] - OFFSET); });
    e.gaps.forEach(function (w) { gl.push(w[0] - OFFSET, w[1] - OFFSET, w[2] - OFFSET, w[3] - OFFSET); });
    built = true;
    // Share the "Dig through" rooms with zoomed.js, so it doesn't check the doors again.
    var digs = [];
    for (var f = 0; f < j.frontier.length; f++) {
      var fi = j.frontier[f];
      if (j.doors[fi]) digs.push([fi % SIZE - OFFSET, Math.floor(fi / SIZE) - OFFSET]);
    }
    if (walls) { hl.doorRooms = digs; hl.doorRoomsAt = Date.now(); }
    if (!layer) layer = hl.layer('outline', 4, hl.drawOutline);
    var grid = [];
    if (gridOn && typeof hl.gridRuns === 'function') hl.gridRuns(j.open, SIZE, j.box).forEach(function (r) { grid.push(r[0] - OFFSET, r[1] - OFFSET, r[2] - OFFSET, r[3] - OFFSET); });
    layer.data({ walls: walls ? wl : null, gaps: gl, grid: grid, parts: { glow: !!parts.glow, ticks: !!parts.ticks, close: !!parts.close, grid: gridOn } });
  }

  function frame(now) {
    var map = document.querySelector('#view canvas');
    if (!map || typeof c26roombox !== 'function' || typeof c26frontierdoors !== 'function'
      || typeof c26roominfo !== 'function') return;

    // Rebuild in the background: start one, then a few door checks a frame.
    if (job) {
      if (stepJob(job)) { finishJob(job); job = null; }
    } else if (now - builtAt > (built && steady ? EVERY : 1000)) {
      builtAt = now;
      job = startJob();
    }
    // Drawing happens on the layer's worker thread where the browser allows it.
    if (layer) layer.view(layer.place(map, c26roombox(roomId(0, 0))));
  }

  hl.safeFrame('outline', frame, function () { if (layer) layer.remove(); });
});
