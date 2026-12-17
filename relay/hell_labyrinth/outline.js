// Endless Hell Labyrinth - IN COLOR: at the dots-only zooms of the map (below zoom 40, where zoomed.js draws
// finds as dots instead of words), a scarlet line around the outside of the open
// rooms, like a wall on a blueprint. Where a "Dig through" leads out of the shape, the wall has a gap,
// marked by a forest green tick on each side, like a door, and a soft green glow wide enough to show past the
// "Dig through" dots at far zoom.
//   Outside: each closed area (closed rooms joined side to side) that reaches the edge of the map or has at
//            least 100 rooms; smaller closed pockets inside the shape get no wall.
//   Doors:   c26frontierdoors(gx, gy)[0] on a closed room is a mask of the open rooms with a door into it:
//            1 north (gy - 1), 2 east (gx + 1), 4 south (gy + 1), 8 west (gx - 1). It is slow (about 0.7 s
//            over the whole frontier), so the rooms are checked a few hundred per frame.
// The outline is rebuilt every 30 seconds (every second while the map data is still arriving, until the count
// of open rooms holds still); the last one stays on screen meanwhile. It is drawn on its own canvas under the dots, which ignores clicks.
var BUILT_FOR = '1.3.2';

hl.start('outline.js', BUILT_FOR, ['c26roominfo', 'c26roombox', 'c26frontierdoors'], function () {
  if (hl.isHiddenCopy()) return;
  var parts = hl.settings().outline;
  var DOT_ZOOM = 40, ROW = 1332, OFFSET = 667, SIZE = 1332, EVERY = 30000, CHECKS_PER_FRAME = 300, HOLE_MIN = 100;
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
    // Each closed area (rooms joined side to side) is outside if it reaches the edge of the map or has at
    // least HOLE_MIN rooms; smaller ones are pockets inside the shape.
    var outside = new Uint8Array(SIZE * SIZE), seen = new Uint8Array(SIZE * SIZE), queue = new Int32Array(SIZE * SIZE);
    for (var start = 0; start < SIZE * SIZE; start++) {
      if (open[start] || seen[start]) continue;
      var head = 0, tail = 0, edge = false;
      seen[start] = 1; queue[tail++] = start;
      while (head < tail) {
        var i = queue[head++], cx = i % SIZE;
        if (cx === 0 || cx === SIZE - 1 || i < SIZE || i >= (SIZE - 1) * SIZE) edge = true;
        if (cx > 0 && !open[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; queue[tail++] = i - 1; }
        if (cx < SIZE - 1 && !open[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; queue[tail++] = i + 1; }
        if (i >= SIZE && !open[i - SIZE] && !seen[i - SIZE]) { seen[i - SIZE] = 1; queue[tail++] = i - SIZE; }
        if (i < (SIZE - 1) * SIZE && !open[i + SIZE] && !seen[i + SIZE]) { seen[i + SIZE] = 1; queue[tail++] = i + SIZE; }
      }
      if (edge || tail >= HOLE_MIN) for (var q = 0; q < tail; q++) outside[queue[q]] = 1;
    }
    // Outside rooms next to an open one: the only places a door out of the shape can be.
    var frontier = [];
    for (var j = 0; j < SIZE * SIZE; j++) {
      if (!outside[j]) continue;
      var jx = j % SIZE;
      if ((jx > 0 && open[j - 1]) || (jx < SIZE - 1 && open[j + 1])
        || (j >= SIZE && open[j - SIZE]) || (j < (SIZE - 1) * SIZE && open[j + SIZE])) frontier.push(j);
    }
    return { open: open, outside: outside, frontier: frontier, next: 0, doors: new Uint8Array(SIZE * SIZE),
      x0: x0, x1: x1, y0: y0, y1: y1 };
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

  // The walls as one path of straight runs, and the gaps, from a finished job. Room (gx, gy) covers
  // [gx, gx + 1] x [gy, gy + 1] in room units.
  function finishJob(j) {
    var open = j.open, outside = j.outside, doors = j.doors, path = new Path2D(), found = [];
    // A wall on side `side` of open room i, whose neighbour there is n; the neighbour's door bit `back`
    // says the door is from room i.
    function wallAt(i, n, back) { return open[i] && outside[n] && !(doors[n] & back); }
    function gapAt(i, n, back) { return open[i] && outside[n] && (doors[n] & back); }
    // Only the box around the open rooms can have walls.
    for (var y = j.y0; y <= j.y1; y++) {
      var gy = y - OFFSET;
      // North and south sides: horizontal runs along this row.
      [[-SIZE, SOUTH, 0], [SIZE, NORTH, 1]].forEach(function (side) {
        var start = null;
        for (var x = j.x0; x <= j.x1 + 1; x++) {
          var i = y * SIZE + x, n = i + side[0], inMap = x <= j.x1 && n >= 0 && n < SIZE * SIZE;
          var wall = inMap && wallAt(i, n, side[1]);
          if (inMap && gapAt(i, n, side[1])) found.push([x - OFFSET, gy + side[2], x - OFFSET + 1, gy + side[2]]);
          if (wall && start === null) start = x;
          if (!wall && start !== null) { path.moveTo(start - OFFSET, gy + side[2]); path.lineTo(x - OFFSET, gy + side[2]); start = null; }
        }
      });
    }
    for (var x = j.x0; x <= j.x1; x++) {
      var gx = x - OFFSET;
      // West and east sides: vertical runs down this column.
      [[-1, EAST, 0, x > 0], [1, WEST, 1, x < SIZE - 1]].forEach(function (side) {
        var start = null;
        for (var y = j.y0; y <= j.y1 + 1; y++) {
          var i = y * SIZE + x, inMap = y <= j.y1 && side[3];
          var wall = inMap && wallAt(i, i + side[0], side[1]);
          if (inMap && gapAt(i, i + side[0], side[1])) found.push([gx + side[2], y - OFFSET, gx + side[2], y - OFFSET + 1]);
          if (wall && start === null) start = y;
          if (!wall && start !== null) { path.moveTo(gx + side[2], start - OFFSET); path.lineTo(gx + side[2], y - OFFSET); start = null; }
        }
      });
    }
    walls = path;
    gaps = found;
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
    if (s >= DOT_ZOOM || !walls) return;

    // Walls: the path is in room units, so scale it onto the screen.
    g.setTransform(s * k, 0, 0, s * k, b[0] * k, b[1] * k);
    g.lineWidth = WALL_PX / s;
    g.lineCap = 'square';
    g.strokeStyle = WALL;
    g.stroke(walls);
    g.setTransform(k, 0, 0, k, 0, 0);

    // Doors: a green glow along each gap, wider than the "Dig through" dots drawn over it, so it shows when
    // zoomed far out; and a tick across the wall line at each end of the gap, in screen pixels.
    var w = canvas.width / k, h = canvas.height / k, pad = GLOW_PX + GLOW_BLUR;
    var glow = new Path2D(), ticks = new Path2D();
    for (var k = 0; k < gaps.length; k++) {
      var x1 = b[0] + gaps[k][0] * s, y1 = b[1] + gaps[k][1] * s, x2 = b[0] + gaps[k][2] * s, y2 = b[1] + gaps[k][3] * s;
      if (Math.max(x1, x2) < -pad || Math.min(x1, x2) > w + pad
        || Math.max(y1, y2) < -pad || Math.min(y1, y2) > h + pad) continue;
      glow.moveTo(x1, y1); glow.lineTo(x2, y2);
      if (y1 === y2) {   // a horizontal wall: vertical ticks
        ticks.moveTo(x1, y1 - TICK_PX); ticks.lineTo(x1, y1 + TICK_PX);
        ticks.moveTo(x2, y2 - TICK_PX); ticks.lineTo(x2, y2 + TICK_PX);
      } else {           // a vertical wall: horizontal ticks
        ticks.moveTo(x1 - TICK_PX, y1); ticks.lineTo(x1 + TICK_PX, y1);
        ticks.moveTo(x2 - TICK_PX, y2); ticks.lineTo(x2 + TICK_PX, y2);
      }
    }
    g.save();
    g.strokeStyle = GLOW;
    g.lineWidth = GLOW_PX;
    g.lineCap = 'round';
    g.shadowColor = GLOW_SHADOW;
    g.shadowBlur = GLOW_BLUR * k;   // shadow blur ignores the transform
    if (parts.glow) g.stroke(glow);
    g.restore();
    g.strokeStyle = DOOR;
    g.lineWidth = WALL_PX;
    g.lineCap = 'butt';
    if (parts.ticks) g.stroke(ticks);
  }

  hl.safeFrame('outline', frame, function () { if (canvas) canvas.remove(); });
});
