// Endless Hell Labyrinth - IN COLOR: at the dots-only zooms of the map (below zoom 40, where zoomed.js draws
// finds as dots instead of words), a scarlet line around the outside of the open
// rooms, like a wall on a blueprint. Where a "Dig through" leads out of the shape, the wall has a gap,
// marked by a forest green tick on each side, like a door, and a soft green glow wide enough to show past the
// "Dig through" dots at far zoom.
//   Hull:    each closed area (closed rooms joined side to side) that reaches the edge of the map or has at
//            least 100 rooms, and every smaller pocket inside the shape that has a "Dig through" on its border.
//            A pocket with no "Dig through" is a plain void and gets nothing.
//   Zooms:   below 40, wall, ticks and glow; at 40 and up (outline.close), wall and ticks, no glow.
//   Doors:   c26frontierdoors(gx, gy)[0] on a closed room is a mask of the open rooms with a door into it:
//            1 north (gy - 1), 2 east (gx + 1), 4 south (gy + 1), 8 west (gx - 1). It is slow (about 0.7 s
//            over the whole frontier), so the rooms are checked a few hundred per frame.
// The outline is rebuilt every 30 seconds (every second while the map data is still arriving, until the count
// of open rooms holds still); the last one stays on screen meanwhile. It is drawn on its own canvas under the dots, which ignores clicks.
var BUILT_FOR = '1.3.4';

hl.start('outline.js', BUILT_FOR, ['c26roominfo', 'c26roombox', 'c26frontierdoors'], function () {
  if (hl.isHiddenCopy()) return;
  var parts = hl.settings().outline;
  var SPECK_ZOOM = 8, DOT_ZOOM = 40, ROW = 1332, OFFSET = 667, SIZE = 1332, EVERY = 30000, CHECKS_PER_FRAME = 300, HOLE_MIN = 100;
  var WALL = '#ff2400', DOOR = '#228b22', WALL_PX = 2, TICK_PX = 4;
  var GLOW = 'rgba(60, 220, 60, 0.385)', GLOW_SHADOW = 'rgba(51, 255, 51, 0.7)', GLOW_PX = 8.4, GLOW_BLUR = 7;
  var NORTH = 1, EAST = 2, SOUTH = 4, WEST = 8;

  var canvas = null, builtAt = -EVERY, job = null, lastCount = -1, steady = false;
  var walls = null, gaps = [];   // walls: Path2D in room units; gaps: [x1, y1, x2, y2] in room units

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
    var e = hl.hullEdges(j.open, j.areas, j.doors, SIZE, j.box), path = new Path2D();
    for (var w = 0; w < e.walls.length; w++) {
      path.moveTo(e.walls[w][0] - OFFSET, e.walls[w][1] - OFFSET);
      path.lineTo(e.walls[w][2] - OFFSET, e.walls[w][3] - OFFSET);
    }
    walls = path;
    gaps = e.gaps.map(function (g) { return [g[0] - OFFSET, g[1] - OFFSET, g[2] - OFFSET, g[3] - OFFSET]; });
  }

  function frame(now) {
    var map = document.querySelector('#view canvas');
    if (!map || typeof c26roombox !== 'function' || typeof c26frontierdoors !== 'function'
      || typeof c26roominfo !== 'function') return;

    // Rebuild in the background: start one, then a few door checks a frame.
    if (job) {
      if (stepJob(job)) { finishJob(job); job = null; }
    } else if (now - builtAt > (walls && steady ? EVERY : 1000)) {
      builtAt = now;
      job = startJob();
    }

    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:4';
      document.body.appendChild(canvas);
    }
    var r = map.getBoundingClientRect();
    if (canvas.width !== map.width || canvas.height !== map.height) { canvas.width = map.width; canvas.height = map.height; }
    canvas.style.left = r.left + 'px'; canvas.style.top = r.top + 'px';
    canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
    var g = canvas.getContext('2d');
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    var k = hl.pixelScale(map);   // canvas pixels per screen pixel; room boxes are in screen pixels
    var b = c26roombox(roomId(0, 0)), s = b[2];
    var wide = s < DOT_ZOOM;
    if (!walls || (!wide && !parts.close)) return;

    // Walls: the path is in room units, so scale it onto the screen.
    g.setTransform(s * k, 0, 0, s * k, b[0] * k, b[1] * k);
    g.lineWidth = WALL_PX / s;
    g.lineCap = 'square';
    g.strokeStyle = WALL;
    g.stroke(walls);
    g.setTransform(k, 0, 0, k, 0, 0);

    // Doors: a green glow along each gap, wider than the "Dig through" dots drawn over it, so it shows when
    // zoomed far out; and a tick across the wall line at each end of the gap, in screen pixels.
    // Below zoom 8 (where dots become specks) the glow and ticks shrink with the map instead of staying fixed.
    var f = Math.min(1, s / SPECK_ZOOM), glowPx = GLOW_PX * f, glowBlur = GLOW_BLUR * f, tickPx = TICK_PX * f;
    var w = canvas.width / k, h = canvas.height / k, pad = glowPx + glowBlur;
    var glow = new Path2D(), ticks = new Path2D();
    for (var q = 0; q < gaps.length; q++) {
      var x1 = b[0] + gaps[q][0] * s, y1 = b[1] + gaps[q][1] * s, x2 = b[0] + gaps[q][2] * s, y2 = b[1] + gaps[q][3] * s;
      if (Math.max(x1, x2) < -pad || Math.min(x1, x2) > w + pad
        || Math.max(y1, y2) < -pad || Math.min(y1, y2) > h + pad) continue;
      glow.moveTo(x1, y1); glow.lineTo(x2, y2);
      if (y1 === y2) {   // a horizontal wall: vertical ticks
        ticks.moveTo(x1, y1 - tickPx); ticks.lineTo(x1, y1 + tickPx);
        ticks.moveTo(x2, y2 - tickPx); ticks.lineTo(x2, y2 + tickPx);
      } else {           // a vertical wall: horizontal ticks
        ticks.moveTo(x1 - tickPx, y1); ticks.lineTo(x1 + tickPx, y1);
        ticks.moveTo(x2 - tickPx, y2); ticks.lineTo(x2 + tickPx, y2);
      }
    }
    g.save();
    g.strokeStyle = GLOW;
    g.lineWidth = glowPx;
    g.lineCap = 'round';
    g.shadowColor = GLOW_SHADOW;
    g.shadowBlur = glowBlur * k;   // shadow blur ignores the transform
    if (parts.glow && wide) g.stroke(glow);
    g.restore();
    g.strokeStyle = DOOR;
    g.lineWidth = WALL_PX;
    g.lineCap = 'butt';
    if (parts.ticks) g.stroke(ticks);
  }

  hl.safeFrame('outline', frame, function () { if (canvas) canvas.remove(); });
});
