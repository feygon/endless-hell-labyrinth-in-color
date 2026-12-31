// Endless Hell Labyrinth - IN COLOR: the helper every feature script uses. It starts a feature only if the
// settings match this version and the page still has what the feature needs, keeps animation loops from
// breaking the map, and applies global patches once.
(function (root) {
  var hl = root.hl || {};
  hl.status = hl.status || {};

  hl.settings = function () { return root.hellLabyrinthSettings || null; };

  // The Initials report's hidden copy of the map: its frame carries data-hell-labyrinth-harvest. (The map itself
  // usually sits in the game window's main frame, so being in a frame alone means nothing.)
  hl.isHiddenCopy = function () {
    try { var f = root.frameElement; return !!(f && f.getAttribute && f.getAttribute('data-hell-labyrinth-harvest')); }
    catch (e) { return false; }
  };

  // Runs fn if the settings exist, were written for builtFor, and every needed page function exists.
  hl.start = function (file, builtFor, needs, fn) {
    var settings = hl.settings();
    if (!settings) return;
    if (settings.version !== builtFor) {
      console.warn('hell_labyrinth: ' + file + ' is built for version ' + builtFor + ', not ' + settings.version + '; skipped');
      hl.status[file] = 'failed';
      return;
    }
    for (var i = 0; i < needs.length; i++) {
      var ok = needs[i].charAt(0) === '#' ? !!root.document.querySelector(needs[i]) : typeof root[needs[i]] === 'function';
      if (!ok) { hl.status[file] = 'failed'; return; }
    }
    try { fn(); hl.status[file] = 'started'; }
    catch (e) { hl.status[file] = 'failed'; console.warn('hell_labyrinth: ' + file + ' failed: ' + e); }
  };

  // Calls fn(now) every animation frame until it throws once; then cleanup() (e.g. clearing the feature's
  // canvas) so nothing stale stays on the map.
  hl.safeFrame = function (feature, fn, cleanup) {
    function loop(now) {
      try { fn(now); }
      catch (e) {
        console.warn('hell_labyrinth: ' + feature + ' stopped: ' + e);
        if (cleanup) { try { cleanup(); } catch (ignored) {} }
        return;
      }
      root.requestAnimationFrame(loop);
    }
    root.requestAnimationFrame(loop);
  };

  // Canvas pixels per screen pixel for the map, measured from the canvas itself every time it's needed: display
  // scaling, browser zoom and other scripts that change the layout all change it, so it is never assumed.
  // The map's closed areas (closed rooms joined side to side), on a size x size grid where open[i] is 1 for an
  // open room. outside: areas that reach the edge or have at least holeMin rooms. area: an id (from 1) for every
  // other closed area, the pockets. frontier: closed rooms of either kind next to an open room, the only places
  // a door can be.
  hl.hullAreas = function (open, size, holeMin) {
    var n = size * size, outside = new Uint8Array(n), area = new Int32Array(n);
    var seen = new Uint8Array(n), queue = new Int32Array(n), pockets = 0;
    for (var start = 0; start < n; start++) {
      if (open[start] || seen[start]) continue;
      var head = 0, tail = 0, edge = false;
      seen[start] = 1; queue[tail++] = start;
      while (head < tail) {
        var i = queue[head++], cx = i % size;
        if (cx === 0 || cx === size - 1 || i < size || i >= n - size) edge = true;
        if (cx > 0 && !open[i - 1] && !seen[i - 1]) { seen[i - 1] = 1; queue[tail++] = i - 1; }
        if (cx < size - 1 && !open[i + 1] && !seen[i + 1]) { seen[i + 1] = 1; queue[tail++] = i + 1; }
        if (i >= size && !open[i - size] && !seen[i - size]) { seen[i - size] = 1; queue[tail++] = i - size; }
        if (i < n - size && !open[i + size] && !seen[i + size]) { seen[i + size] = 1; queue[tail++] = i + size; }
      }
      var q;
      if (edge || tail >= holeMin) for (q = 0; q < tail; q++) outside[queue[q]] = 1;
      else { pockets++; for (q = 0; q < tail; q++) area[queue[q]] = pockets; }
    }
    var frontier = [];
    for (var j = 0; j < n; j++) {
      if (open[j]) continue;
      var jx = j % size;
      if ((jx > 0 && open[j - 1]) || (jx < size - 1 && open[j + 1])
        || (j >= size && open[j - size]) || (j < n - size && open[j + size])) frontier.push(j);
    }
    return { outside: outside, area: area, pockets: pockets, frontier: frontier };
  };

  // The hull's walls and door gaps, in grid units ([x1, y1, x2, y2]; room i covers [x, x + 1] x [y, y + 1]).
  // Each wall also carries the side its closed room is on: 0 north, 1 south, 2 west, 3 east.
  // A side of an open room is hull if the closed room there is outside, or is in a pocket with at least one door
  // (a "Dig through"); a pocket with no door is a plain void and gets nothing. doors[i] is the mask of open
  // rooms with a door into closed room i: 1 north, 2 east, 4 south, 8 west. box: [x0, y0, x1, y1] of open rooms.
  hl.hullEdges = function (open, areas, doors, size, box) {
    var outside = areas.outside, area = areas.area, breached = new Uint8Array(areas.pockets + 1);
    for (var f = 0; f < areas.frontier.length; f++) {
      var fi = areas.frontier[f];
      if (area[fi] && doors[fi]) breached[area[fi]] = 1;
    }
    function hull(m) { return outside[m] || (area[m] && breached[area[m]]); }
    var walls = [], gaps = [];
    // [neighbour offset, its door bit for this room, x or y step of the edge, horizontal edge?]
    var sides = [[-size, 4, 0, true], [size, 1, 1, true], [-1, 2, 0, false], [1, 8, 1, false]];
    for (var s = 0; s < sides.length; s++) {
      var d = sides[s], horiz = d[3];
      var outer0 = horiz ? box[1] : box[0], outer1 = horiz ? box[3] : box[2];
      var inner0 = horiz ? box[0] : box[1], inner1 = horiz ? box[2] : box[3];
      for (var a = outer0; a <= outer1; a++) {
        var start = null;
        for (var b = inner0; b <= inner1 + 1; b++) {
          var x = horiz ? b : a, y = horiz ? a : b, i = y * size + x, m = i + d[0];
          var inMap = b <= inner1 && m >= 0 && m < size * size
            && (horiz || (d[0] < 0 ? x > 0 : x < size - 1));
          var edge = inMap && open[i] && hull(m), door = edge && (doors[m] & d[1]);
          if (door) gaps.push(horiz ? [x, y + d[2], x + 1, y + d[2]] : [x + d[2], y, x + d[2], y + 1]);
          var wall = edge && !door;
          if (wall && start === null) start = b;
          if (!wall && start !== null) {
            walls.push(horiz ? [start, a + d[2], b, a + d[2], s] : [a + d[2], start, a + d[2], b, s]);
            start = null;
          }
        }
      }
    }
    return { walls: walls, gaps: gaps };
  };

  // The grid: every side two open rooms share, merged into straight runs, as [x1, y1, x2, y2] in room units
  // (horizontal runs first). The outline already draws the outer sides. box: [x0, y0, x1, y1] of open rooms.
  hl.gridRuns = function (open, size, box) {
    var runs = [];
    for (var y = box[1] + 1; y <= box[3]; y++) {
      var start = null;
      for (var x = box[0]; x <= box[2] + 1; x++) {
        var shared = x <= box[2] && open[(y - 1) * size + x] && open[y * size + x];
        if (shared && start === null) start = x;
        if (!shared && start !== null) { runs.push([start, y, x, y]); start = null; }
      }
    }
    for (var vx = box[0] + 1; vx <= box[2]; vx++) {
      var vstart = null;
      for (var vy = box[1]; vy <= box[3] + 1; vy++) {
        var vshared = vy <= box[3] && open[vy * size + vx - 1] && open[vy * size + vx];
        if (vshared && vstart === null) vstart = vy;
        if (!vshared && vstart !== null) { runs.push([vx, vstart, vx, vy]); vstart = null; }
      }
    }
    return runs;
  };

  // Drawing, shared by the render worker and the main-thread fallback. v is the view: b0, b1 (screen position of
  // room (0, 0)'s corner), s (room size in screen px), k (canvas px per screen px), w and h (canvas size).
  // Outline data d: walls as four flat [x1, y1, x2, y2, ...] lists in room units, one per outward side (north,
  // south, west, east), gaps as one flat list, plus parts {glow, ticks, close}.
  hl.drawOutline = function (g, d, v) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, v.w, v.h);
    var s = v.s, k = v.k, wide = s < 40;
    // The grid (lighter red, 1 px) only where rooms are at least 6 px across; under the wall, and also at close
    // zoom when the outline itself is off there.
    if (d && d.parts && d.parts.grid && d.grid && d.grid.length && s >= 6) {
      if (!d.gridPath) {
        d.gridPath = new Path2D();
        for (var gi = 0; gi < d.grid.length; gi += 4) { d.gridPath.moveTo(d.grid[gi], d.grid[gi + 1]); d.gridPath.lineTo(d.grid[gi + 2], d.grid[gi + 3]); }
      }
      g.setTransform(s * k, 0, 0, s * k, v.b0 * k, v.b1 * k);
      g.lineWidth = 1 / s; g.lineCap = 'butt'; g.strokeStyle = 'rgba(255, 128, 110, 0.55)';
      g.stroke(d.gridPath);
    }
    if (!d || !d.walls || (!wide && !d.parts.close)) return;
    if (!d.paths) d.paths = d.walls.map(function (list) {
      var p = new Path2D();
      for (var i = 0; i < list.length; i += 4) { p.moveTo(list[i], list[i + 1]); p.lineTo(list[i + 2], list[i + 3]); }
      return p;
    });
    // Below zoom 8 (where dots become specks) the wall, glow and ticks shrink with the map; the wall never goes
    // under 1 px. Each wall is pushed outward by half its width, so it sits just outside the rooms.
    var f = Math.min(1, s / 8), wallPx = Math.max(1, 2 * f), out = wallPx / 2;
    var outward = [[0, -1], [0, 1], [-1, 0], [1, 0]];
    g.lineWidth = wallPx / s; g.lineCap = 'square'; g.strokeStyle = '#ff2400';
    for (var side = 0; side < 4; side++) {
      g.setTransform(s * k, 0, 0, s * k, (v.b0 + outward[side][0] * out) * k, (v.b1 + outward[side][1] * out) * k);
      g.stroke(d.paths[side]);
    }
    g.setTransform(k, 0, 0, k, 0, 0);
    var glowPx = 8.4 * f, glowBlur = 7 * f, tickPx = 4 * f;
    var w = v.w / k, h = v.h / k, pad = glowPx + glowBlur, glow = new Path2D(), ticks = new Path2D(), gp = d.gaps;
    for (var q = 0; q < gp.length; q += 4) {
      var x1 = v.b0 + gp[q] * s, y1 = v.b1 + gp[q + 1] * s, x2 = v.b0 + gp[q + 2] * s, y2 = v.b1 + gp[q + 3] * s;
      if (Math.max(x1, x2) < -pad || Math.min(x1, x2) > w + pad || Math.max(y1, y2) < -pad || Math.min(y1, y2) > h + pad) continue;
      glow.moveTo(x1, y1); glow.lineTo(x2, y2);
      if (y1 === y2) { ticks.moveTo(x1, y1 - tickPx); ticks.lineTo(x1, y1 + tickPx); ticks.moveTo(x2, y2 - tickPx); ticks.lineTo(x2, y2 + tickPx); }
      else { ticks.moveTo(x1 - tickPx, y1); ticks.lineTo(x1 + tickPx, y1); ticks.moveTo(x2 - tickPx, y2); ticks.lineTo(x2 + tickPx, y2); }
    }
    if (d.parts.glow && wide) {
      g.save();
      g.strokeStyle = 'rgba(60, 220, 60, 0.385)'; g.lineWidth = glowPx; g.lineCap = 'round';
      g.shadowColor = 'rgba(51, 255, 51, 0.7)'; g.shadowBlur = glowBlur * k;   // shadow blur ignores the transform
      g.stroke(glow);
      g.restore();
    }
    g.strokeStyle = '#228b22'; g.lineWidth = 2; g.lineCap = 'butt';
    if (d.parts.ticks) g.stroke(ticks);
  };

  // Every guard tower's map position, defeated ones included, from the page's tower table (c26locked().towers:
  // room number -> [guarding tower, defeated flag]); a room number i is (gy + 666) * 1333 + gx + 666.
  hl.towerCells = function (table) {
    return Object.keys(table || {}).map(function (k) { var i = +k; return [i % 1333 - 666, Math.floor(i / 1333) - 666]; });
  };

  // Finds data d: items as [text, color, gx, gy] (hidden kinds already left out), digs as [gx, gy], digColor,
  // towers as [gx, gy], towerColor, reddots, glowDoors (the outline's glow marks doors below zoom 40).
  // Text at zoom 40-120; dots and specks below, batched into one path per color.
  hl.drawFinds = function (g, d, v) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, v.w, v.h);
    var s = v.s;
    if (!d || s >= 120) return;
    g.setTransform(v.k, 0, 0, v.k, 0, 0);
    var w = v.w / v.k, h = v.h / v.k, pad = 60, paths = {}, dots = s < 40, gone = {};
    (d.hide || []).forEach(function (p) { gone[p[0] + ',' + p[1]] = true; });   // clicked, waiting for the page to catch up
    g.font = 'bold 11px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    function put(text, c, gx, gy) {
      if (gone[gx + ',' + gy]) return;
      var x = v.b0 + (gx + 0.5) * s, y = v.b1 + (gy + 0.5) * s;
      if (x < -pad || y < -pad || x > w + pad || y > h + pad) return;
      if (dots) {
        var p = paths[c] || (paths[c] = new Path2D()), r = s < 8 ? Math.max(1.2, s / 2) : 4;
        p.moveTo(x + r, y); p.arc(x, y, r, 0, 2 * Math.PI);
        return;
      }
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.strokeText(text, x, y); g.fillStyle = c; g.fillText(text, x, y);
    }
    for (var i = 0; i < d.items.length; i++) put(d.items[i][0], d.items[i][1], d.items[i][2], d.items[i][3]);
    if (d.digs && !(dots && d.glowDoors)) for (var j = 0; j < d.digs.length; j++) put('Dig through', d.digColor, d.digs[j][0], d.digs[j][1]);
    g.strokeStyle = '#fff'; g.lineWidth = 1.5;
    for (var c in paths) { g.fillStyle = c; g.fill(paths[c]); if (s >= 8) g.stroke(paths[c]); }
    if (d.reddots && d.towers.length) {
      var t = new Path2D();
      for (var n = 0; n < d.towers.length; n++) {
        if (gone[d.towers[n][0] + ',' + d.towers[n][1]]) continue;
        var tx = v.b0 + (d.towers[n][0] + 0.5) * s, ty = v.b1 + (d.towers[n][1] + 0.5) * s;
        t.moveTo(tx + 9, ty); t.arc(tx, ty, 9, 0, 2 * Math.PI);
      }
      g.fillStyle = d.towerColor; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fill(t); g.stroke(t);
    }
  };

  // Marker data d: towers and portals as [gx, gy], towerColor, portalColor, hover { from: [gx, gy], to: [gx, gy] } for a
  // hovered portal with a known destination, allPortals: every portal, shown or not (for line colors), segs: the lines the player joined ([[gx, gy], [gx, gy]] each), end: the dot
  // the next line starts from, hoverLine: the index in segs under the mouse (or -1), dests: [[portal], [destination]]
  // for portal destination lines, and hullR: the radius in rooms of the white ring drawn at the centre of the first
  // closed loop in segs (the average of its outer convex hull's corners). The ring is fixed to the map, so it grows as the map zooms in, and is drawn at every zoom. Everything
  // else only below zoom 120 (where the page draws no labels): towers in one red fill, portals in one blue fill; a
  // hovered portal adds a line to its destination and a ring there.
  hl.drawMarkers = function (g, d, v) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, v.w, v.h);
    if (!d) return;
    g.setTransform(v.k, 0, 0, v.k, 0, 0);
    var s = v.s, segs = d.segs || [];
    function at(c) { return [v.b0 + (c[0] + 0.5) * s, v.b1 + (c[1] + 0.5) * s]; }
    function ringAt(p, c, r) { p.moveTo(c[0] + r, c[1]); p.arc(c[0], c[1], r, 0, 2 * Math.PI); }
    function hullCircles() {
      if (!segs.length || !d.hullR) return;
      var loop = hl.lineLoops(segs)[0], ring = new Path2D(), r = Math.max(3, d.hullR * s);
      if (!loop) return;
      var c = at(hl.hullCentre(loop)), dot = new Path2D();
      ringAt(ring, c, r);
      g.strokeStyle = '#222'; g.lineWidth = 4; g.stroke(ring);
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(ring);
      // The exact center: a white dot a third of the ring's size, never over 4 px, so it stays a pin when zoomed in.
      ringAt(dot, c, Math.min(r / 3, 4));
      g.fillStyle = '#fff'; g.strokeStyle = '#222'; g.lineWidth = 1; g.fill(dot); g.stroke(dot);
    }
    if (s >= 120) { hullCircles(); return; }
    function dots(list, color) {
      if (!list || !list.length) return;
      var p = new Path2D();
      for (var n = 0; n < list.length; n++) ringAt(p, at(list[n]), 9);
      g.fillStyle = color; g.strokeStyle = '#fff'; g.lineWidth = 2; g.fill(p); g.stroke(p);
    }
    g.lineJoin = 'round'; g.lineCap = 'round';
    if (d.hover && d.hover.to) {
      var a = at(d.hover.from), z = at(d.hover.to), line = new Path2D(), ring = new Path2D();
      line.moveTo(a[0], a[1]); line.lineTo(z[0], z[1]);
      ringAt(ring, z, 13);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(line);
      g.strokeStyle = d.portalColor; g.lineWidth = 3; g.stroke(line); g.stroke(ring);
    }
    if (d.dests && d.dests.length) {
      // Where the joined portals lead: dashed blue, with a ring at each destination.
      var dl = new Path2D(), dr = new Path2D();
      d.dests.forEach(function (pair) {
        var p0 = at(pair[0]), p1 = at(pair[1]);
        dl.moveTo(p0[0], p0[1]); dl.lineTo(p1[0], p1[1]); ringAt(dr, p1, 13);
      });
      g.setLineDash([8, 6]);
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(dl);
      g.strokeStyle = d.portalColor; g.lineWidth = 3; g.stroke(dl);
      g.setLineDash([]);
      g.stroke(dr);
    }
    if (segs.length) {
      // Portal-to-portal lines in the portal blue; any line touching a tower in the tower red.
      var isPortal = {}, red = new Path2D(), blue = new Path2D(), all = new Path2D(), reds = 0, blues = 0;
      (d.allPortals || d.portals || []).forEach(function (c) { isPortal[c[0] + ',' + c[1]] = true; });
      segs.forEach(function (sg) {
        var q0 = at(sg[0]), q1 = at(sg[1]);
        var both = isPortal[sg[0][0] + ',' + sg[0][1]] && isPortal[sg[1][0] + ',' + sg[1][1]], seg = both ? blue : red;
        if (both) blues++; else reds++;
        seg.moveTo(q0[0], q0[1]); seg.lineTo(q1[0], q1[1]);
        all.moveTo(q0[0], q0[1]); all.lineTo(q1[0], q1[1]);
      });
      g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(all);
      g.lineWidth = 3;
      if (reds) { g.strokeStyle = d.towerColor; g.stroke(red); }
      if (blues) { g.strokeStyle = d.portalColor; g.stroke(blue); }
    }
    dots(d.portals, d.portalColor);
    dots(d.towers, d.towerColor);
    if (d.end) {
      // The dot the next line starts from.
      var e = new Path2D(); ringAt(e, at(d.end), 13);
      g.strokeStyle = '#222'; g.lineWidth = 4; g.stroke(e);
      g.strokeStyle = '#fff'; g.lineWidth = 2; g.stroke(e);
    }
    hullCircles();
    var hv = d.hoverLine >= 0 && segs[d.hoverLine];
    if (hv) {
      // The line under the mouse (a click removes it).
      var h0 = at(hv[0]), h1 = at(hv[1]), hp = new Path2D();
      hp.moveTo(h0[0], h0[1]); hp.lineTo(h1[0], h1[1]);
      g.strokeStyle = '#ffeb3b'; g.lineWidth = 5; g.stroke(hp);
    }
  };

  // The closed loops among the lines ([[gx, gy], [gx, gy]] each), as dot lists: each line that joins two dots already
  // connected by earlier lines closes the shortest loop through them. The same line twice, back and forth, or dots in
  // a row enclose nothing, but a loop whose lines cross is still a loop.
  hl.lineLoops = function (segs) {
    var adj = {}, pt = {}, seen = {}, out = [];
    function key(c) { return c[0] + ',' + c[1]; }
    function route(a, b) {
      var prev = {}, q = [a];
      prev[a] = null;
      while (q.length) {
        var u = q.shift();
        if (u === b) break;
        (adj[u] || []).forEach(function (w) { if (!(w in prev)) { prev[w] = u; q.push(w); } });
      }
      if (!(b in prev)) return null;
      var r = [];
      for (var k = b; k !== null; k = prev[k]) r.push(pt[k]);
      return r;
    }
    segs.forEach(function (sg) {
      var a = key(sg[0]), b = key(sg[1]), e = a < b ? a + '|' + b : b + '|' + a;
      if (a === b || seen[e]) return;
      seen[e] = true; pt[a] = sg[0]; pt[b] = sg[1];
      var loop = route(a, b);
      if (loop && hl.convexHull(loop).length >= 3) out.push(loop);
      (adj[a] = adj[a] || []).push(b); (adj[b] = adj[b] || []).push(a);
    });
    return out;
  };
  // The corners of the convex hull around [x, y] points, anticlockwise on screen (points on a side are not corners).
  hl.convexHull = function (pts) {
    var p = pts.slice().sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; }), lower = [], upper = [];
    function cross(o, a, b) { return (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]); }
    p.forEach(function (q) {
      while (lower.length >= 2 && cross(lower[lower.length - 2], lower[lower.length - 1], q) <= 0) lower.pop();
      lower.push(q);
    });
    for (var i = p.length - 1; i >= 0; i--) {
      while (upper.length >= 2 && cross(upper[upper.length - 2], upper[upper.length - 1], p[i]) <= 0) upper.pop();
      upper.push(p[i]);
    }
    return lower.slice(0, -1).concat(upper.slice(0, -1));
  };
  // Where a loop's ring goes: the average of its outer convex hull's corners, whether or not its lines cross.
  hl.hullCentre = function (pts) {
    var h = hl.convexHull(pts), x = 0, y = 0;
    h.forEach(function (p) { x += p[0]; y += p[1]; });
    return [x / h.length, y / h.length];
  };
  // The joined lines: { segs: [[[gx, gy], [gx, gy]], ...] in the order they were drawn, end: the dot the next line
  // starts from, or null }. These helpers return a new value and leave the one given alone.
  function same(p, q) { return !!p && !!q && p[0] === q[0] && p[1] === q[1]; }
  // Lines from the 1.4.23 saved path (the dots in click order).
  hl.linesFromPath = function (path) {
    var out = { segs: [], end: null };
    (Array.isArray(path) ? path : []).forEach(function (c) { out = hl.addLine(out, c); });
    return out;
  };
  // A click on a dot: a line from the last dot to it (the first click only sets where lines start).
  hl.addLine = function (lines, cell) {
    if (same(lines.end, cell)) return { segs: lines.segs.slice(), end: lines.end };
    return { segs: lines.end ? lines.segs.concat([[lines.end, cell]]) : lines.segs.slice(), end: cell };
  };
  // Undo: the newest line left goes, and the next line starts from its first dot.
  hl.undoLine = function (lines) {
    var last = lines.segs[lines.segs.length - 1];
    return { segs: lines.segs.slice(0, -1), end: last ? last[0] : null };
  };
  // A click on a line: that line goes; the next line still starts from the last dot clicked.
  hl.removeLine = function (lines, i) {
    return { segs: lines.segs.filter(function (sg, j) { return j !== i; }), end: lines.end };
  };
  // The line (index in segs) within 6 px of the mouse at (px, py) in the map's CSS pixels, else -1. v as for markerAt.
  hl.lineAt = function (segs, px, py, v) {
    var best = -1, bestD = 36;
    (segs || []).forEach(function (sg, i) {
      var ax = v.b0 + (sg[0][0] + 0.5) * v.s, ay = v.b1 + (sg[0][1] + 0.5) * v.s;
      var dx = (sg[1][0] - sg[0][0]) * v.s, dy = (sg[1][1] - sg[0][1]) * v.s, len = dx * dx + dy * dy;
      var t = len ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len)) : 0;
      var ex = ax + t * dx - px, ey = ay + t * dy - py, dd = ex * ex + ey * ey;
      if (dd <= bestD) { bestD = dd; best = i; }
    });
    return best;
  };
  // The dots ([gx, gy]) whose room's element, elementOf(dot), is one of wanted; all of them when wanted is empty.
  hl.byElement = function (cells, elementOf, wanted) {
    if (!wanted.length) return cells;
    return cells.filter(function (c) { return wanted.indexOf(elementOf(c)) >= 0; });
  };
  // Which parts of the map's toolbar show: only while the map is on screen (mapRect has a size; accessible mode hides
  // it) and zoomed out (below 120); the Show row when there are dots, the Lines row when there are lines.
  hl.toolbarRows = function (mapRect, zoom, hasLines, hasDots) {
    var on = !!mapRect && mapRect.width > 0 && mapRect.height > 0 && zoom < 120;
    return { bar: on && (hasLines || hasDots), show: on && hasDots, lines: on && hasLines };
  };
  // Destination lines for the joined portals: [[portal], [destination]] for each dot in the lines that dest (portal
  // "gx,gy" -> [ex, ey, ...], as hl.PORTALS) knows, once each, in the order the lines reach them.
  hl.destLines = function (segs, dest) {
    var out = [], done = {};
    segs.forEach(function (sg) {
      sg.forEach(function (c) {
        var k = c[0] + ',' + c[1], to = dest[k];
        if (to && !done[k]) { done[k] = true; out.push([c, [to[0], to[1]]]); }
      });
    });
    return out;
  };

  // The marker (from list, { kind, gx, gy }) nearest the mouse at (px, py) in the map's CSS pixels, within reach of
  // its dot, else null. v: { b0, b1, s } as from c26roombox (room (0, 0)'s top left and the room size).
  hl.markerAt = function (list, px, py, v) {
    var reach = Math.max(11, v.s / 2), best = null, bestD = reach * reach;
    (list || []).forEach(function (m) {
      var dx = v.b0 + (m.gx + 0.5) * v.s - px, dy = v.b1 + (m.gy + 0.5) * v.s - py, dd = dx * dx + dy * dy;
      if (dd <= bestD) { bestD = dd; best = m; }
    });
    return best;
  };

  // An element as the room-word master list names it, from the page's element number (c26elat): "" for none.
  hl.elementName = function (n) { return ['', 'Default', 'Hot', 'Cold', 'Stench', 'Spooky', 'Sleaze'][n] || ''; };

  // A room's name as the page builds it: its element's first and second word lists and the kind list, picked by the
  // three letters of its code; "" without a code.
  hl.roomName = function (words, el, code) {
    if (!code || !words) return '';
    var lists = [words[el + '_1'], words[el + '_2'], words.all_3], out = [];
    for (var k = 0; k < 3; k++) {
      var w = lists[k] && lists[k][code.charCodeAt(k) - 97];
      out.push(w ? w.charAt(0).toUpperCase() + w.slice(1) : '?');
    }
    return 'The ' + out.join(' ');
  };

  // Clear view: one button over the map hides every overlay (outline, finds, tower and portal markers) for a look at
  // the bare map; the next click shows them again. Not kept: each page load starts with the marks shown.
  hl.clearView = false;
  hl.clearViewLabel = function (hidden) { return hidden ? 'Show marks' : 'Hide marks'; };
  hl.toggleClearView = function () {
    hl.clearView = !hl.clearView;
    (hl.overlayCanvases || []).forEach(function (c) { c.style.visibility = hl.clearView ? 'hidden' : ''; });
    if (hl.clearViewButton) hl.clearViewButton.textContent = hl.clearViewLabel(hl.clearView);
    return hl.clearView;
  };
  // The button sits in the map's top-right corner, made the first time an overlay is placed.
  hl.placeClearViewButton = function (r) {
    var b = hl.clearViewButton;
    if (!b) {
      b = hl.clearViewButton = document.createElement('button');
      b.type = 'button';
      b.textContent = hl.clearViewLabel(hl.clearView);
      b.title = 'Hide or show the IN COLOR marks on the map (outline, finds, towers and portals)';
      b.style.cssText = 'position:fixed;z-index:31;font-size:11px;padding:2px 8px;background:#1a1a1a;color:#dcdcdc;'
        + 'border:1px solid #666;border-radius:4px;cursor:pointer;opacity:0.85;';
      b.addEventListener('click', function () { hl.toggleClearView(); });
      document.body.appendChild(b);
    }
    b.style.left = (r.right - b.offsetWidth - 6) + 'px';
    b.style.top = (r.top + 6) + 'px';
  };

  // An overlay canvas over the map, drawn by a worker thread where the browser can hand a canvas to one, and by
  // draw(g, data, view) on the main thread otherwise. place(map) keeps it on the map and returns the view;
  // data(d) and view(v) redraw only when something changed.
  hl.layer = function (kind, z, draw) {
    var canvas = document.createElement('canvas'), worker = null, data = null, lastKey = '', dirty = true, hideList = [];
    canvas.style.cssText = 'position:fixed;pointer-events:none;z-index:' + z;
    if (hl.clearView) canvas.style.visibility = 'hidden';
    (hl.overlayCanvases = hl.overlayCanvases || []).push(canvas);
    document.body.appendChild(canvas);
    if (canvas.transferControlToOffscreen && typeof Worker === 'function') {
      try {
        var off = canvas.transferControlToOffscreen();
        worker = new Worker((hl.renderUrl || '/hell_labyrinth/render.js') + '?v=' + (hl.settings() || {}).version);
        worker.postMessage({ init: kind, canvas: off }, [off]);
      } catch (e) { worker = null; }
    }
    return {
      remove: function () {
        if (worker) worker.terminate();
        canvas.remove();
        hl.overlayCanvases = (hl.overlayCanvases || []).filter(function (c) { return c !== canvas; });
      },
      place: function (map, b) {
        var r = map.getBoundingClientRect();
        hl.placeClearViewButton(r);
        canvas.style.left = r.left + 'px'; canvas.style.top = r.top + 'px';
        canvas.style.width = r.width + 'px'; canvas.style.height = r.height + 'px';
        return { b0: b[0], b1: b[1], s: b[2], k: hl.pixelScale(map), w: map.width, h: map.height };
      },
      data: function (d) { d.hide = hideList; data = d; dirty = true; if (worker) worker.postMessage({ data: d }); },
      // Rooms to leave out of the drawing at once, as [gx, gy] pairs, until the data catches up.
      hide: function (list) { hideList = list; if (data) data.hide = list; dirty = true; if (worker) worker.postMessage({ hide: list }); },
      view: function (v) {
        var key = [v.b0, v.b1, v.s, v.k, v.w, v.h].join(',');
        if (key === lastKey && !dirty) return;
        lastKey = key; dirty = false;
        if (worker) { worker.postMessage({ view: v }); return; }
        if (canvas.width !== v.w || canvas.height !== v.h) { canvas.width = v.w; canvas.height = v.h; }
        draw(canvas.getContext('2d'), data, v);
      }
    };
  };

  // Giant Vein of Gems tracking. entries: [{n, x, y, el}] from the page's list; seen: {"x,y": time} or null before
  // the first look. The first look only records what is already there (time 0); after that a vein not yet seen
  // is stamped with `now`. Returns {seen, changed}.
  hl.veinSeen = function (entries, seen, now) {
    if (!entries.length) return { seen: seen, changed: false };
    var base = seen === null || seen === undefined, out = base ? {} : seen, changed = base;
    entries.forEach(function (e) {
      var k = e.x + ',' + e.y;
      if (!(k in out)) { out[k] = base ? 0 : now; changed = true; }
    });
    return { seen: out, changed: changed };
  };

  // The veins to pin, by element: newest (stamped after the first look, latest wins) and furthest from 0,0.
  hl.veinPins = function (entries, seen) {
    var newest = {}, furthest = {};
    entries.forEach(function (e) {
      var t = (seen || {})[e.x + ',' + e.y] || 0, d = e.x * e.x + e.y * e.y;
      if (t > 0 && (!newest[e.el] || t >= newest[e.el].t)) newest[e.el] = { e: e, t: t };
      if (!furthest[e.el] || d > furthest[e.el].d) furthest[e.el] = { e: e, d: d };
    });
    return { newest: newest, furthest: furthest };
  };

  // A first-seen time as the clock time (today) or month/day and time (earlier days).
  hl.timeStamp = function (t) {
    var d = new Date(t), text = d.toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' });
    return d.toDateString() === new Date().toDateString() ? text : (d.getMonth() + 1) + '/' + d.getDate() + ' ' + text;
  };

  // A room whose point of interest is a portal: the Tear's picture, or any room on the portal list (a Shadow Doorway,
  // a Shining Portal and the like have pictures of their own). key: "x,y"; dest: hl.PORTALS.
  hl.isPortalRoom = function (image, key, dest) {
    return image === 'poi_teleporter.png' || !!(dest && dest[key]);
  };

  hl.pixelScale = function (map) {
    return map && map.clientWidth > 0 ? map.width / map.clientWidth : 1;
  };

  hl.patchOnce = function (key, fn) {
    var done = root.__hellLabyrinthPatched = root.__hellLabyrinthPatched || {};
    if (done[key]) return;
    done[key] = true;
    fn();
  };


  // Element of a room, from its two descriptors (1st and 2nd word after "The"): the one category both belong
  // to. Grody, Ruined, Yawning (1st) and Evil (2nd) belong to two, so the other word decides. Default rooms
  // and unknown words give null.
  hl.ELEMENT_COLORS = { Hot: '#d00000', Cold: '#0050ff', Spooky: '#555555', Stench: '#2e9e2e', Sleaze: '#8000a0' };
  var FIRST = {
    Default: 'Awful Bestial Calamitous Detestable Evil Fiendish Grody Horrible Insufferable Junk-Cluttered Karmic Loathsome Malignant Nasty Obscene Pernicious Quiet Ruined Scary Terrible Uninviting Vexatious Wretched X-Shaped Yawning Zero-Fun',
    Cold: 'Arctic Boreal Chilling Deep-Frozen Endothermic Frigid Glacial Hypothermic Icy Jökulhlaupian Klondikesque Low-Temperature Mid-Winter Nippy Overcooled Polar Quite-Cold Refrigerated Snowy Tundral Unheated Very-Cold Winter Xenon-Cooled Yakhchāl-Temperature Zero-Degree',
    Spooky: 'Abandoned Bloodstained Creepy Dreadful Eldritch Frightening Ghoulish Haunted Ill-omened Jinxed Keening Lightless Macabre Nightmarish Ominous Paranormal Quaking Ruined Sinister Terrifying Uncanny Voodoo Witchy X-Rayed-Bones Yawning Zombie',
    Sleaze: 'Adulterous Burlesque Clandestine Deviant Embarrassing Fetishistic Greasy Hedonistic Indecent Juicy Kinky Lurid Moist Naughty Oleaginous Profane Quasi-Pornographic Raunchy Sordid Tawdry Unwholesome Venal Wanton X-Rated Yielding Zipperless',
    Stench: 'Acrid Bilious Contaminated Dirty Effluvious Feculent Grody Hurl-Inducing Impure Jungle-Scented Kimchi-Scented Leprous Miasmatic Noisome Odoriferous Putrescent Queasiness-Inducing Rancid Stinking Toxic Unclean Vile Worm-Ridden Xylene-Stinking Yeasty Zoo-Scented',
    Hot: 'Ashen Blazing Charred Diabolical Exothermic Fiery Gas-Fired Hot Ignited Jungle-Hot Kindled Lava-Soaked Molten Nuclear Overheated Pyroclastic Qibli-Temperature Red-Hot Scalding Tandoori Unquenchable Volcanic White-Hot Xerothermic Yellow-Hot Zoroastrian'
  };
  var SECOND = {
    Default: "Angst Blood Culling Demon Evil Flensing Ghoul Horror Injustice Judgment Kitsch Ligament Murder Non-pleasant Oblivion Prison Quisling's Rending Sacrifice Torture Ugliness Vivisection Wasting X-Ray Yucky-Looking Zealot's",
    Cold: 'Avalanche Bone-Chilling Cryogenics Dry-Ice Evaporative-Cooling Frost Glacier Hoarfrost Ice Jökulhlaup Kelvin(0) Leg-Freezing Mistral Numbing Overcooling Permafrost Quick-Freeze Refrigerator Snow Torpor Unwarming Vein-Freezing Winter Xylophone-Chilling Yeti\'s Zamboni',
    Spooky: "Apparition Bone Corpse Death Evil Funeral Grave Hag's Idolatry Jack-O-Lantern Knucklebone Lich's Mortuary Necromancer's Occult Poltergeist Quiet(Eerily) Revenant's Shadow Terror Undead Vampire's Wraith Xenoglossia Yellowed-Bone Zombie",
    Sleaze: "Aphrodisiac Butter Courtesan's Debauchery Exploitation Fishnet Grease Hookup Innuendo Jiggle Kissing Lubrication Makeout Nudity Oleomargarine Pomade Quivering Reprobate's Sebum Triglyceride Underwear Va-Va-Va-Voom Waterbed Xenophile's Yak-Butter Zoot-Suit",
    Stench: 'Armpit Belch Crud Dung Effluent Flatus Gunk Halitosis Ichor Jenkem Kitchen-Waste Latrine Manure Nausea Odor Putrefaction Queasiness Rot Stink Trash Urine Vomit Waste Xenocoprophagy Yuckiness Zymurgy',
    Hot: 'Arson Blaze Conflagration Dutch-Oven Eruption Flame Gasoline Heatstroke Ignition Jet-Fuel Kerosene Lava Magma Napalm Oven Pyre Quicklime Radiation Sauna Thermite Uranium Volcano Woodfire Xylophone-Burning Yule-Log Zinc-Smelting'
  };
  function wordIndex(lists) {
    var out = {};
    Object.keys(lists).forEach(function (cat) {
      lists[cat].split(' ').forEach(function (word) { (out[word.toLowerCase()] = out[word.toLowerCase()] || []).push(cat); });
    });
    return out;
  }
  var firstWords = wordIndex(FIRST), secondWords = wordIndex(SECOND);

  hl.elementOf = function (name) {
    var words = String(name).replace(/\s*\(\d+\)\s*$/, '').split(' ');
    var a = firstWords[(words[1] || '').toLowerCase()] || [], b = secondWords[(words[2] || '').toLowerCase()] || [];
    var both = a.filter(function (cat) { return b.indexOf(cat) >= 0; });
    return both.length === 1 && hl.ELEMENT_COLORS[both[0]] ? both[0] : null;
  };


  // Kinds of find on the map, by the label the page draws; anything else is "unusual". The default colors match
  // the settings page; the player's choices come in settings.finds.colors.
  var KIND_OF_LABEL = {
    'A Gem Vein': 'gemvein', 'A Meat Mound': 'meatmound', 'A Damned Elf': 'elf', 'A Whiteboard': 'whiteboard',
    'A Cardboard Box': 'cardboard', 'A Sober Demon': 'demon', 'An Accursed Oven': 'oven',
    'A Giant Vein of Gems': 'vein', 'Dig through': 'digthrough'
  };
  var KIND_COLORS = {
    gemvein: '#0000ff', meatmound: '#0000ff', elf: '#0000ff', whiteboard: '#008000', cardboard: '#008000',
    demon: '#c45500', oven: '#c45500', vein: '#ff0000', veinmined: '#c45500', digthrough: '#0033dd',
    unusual: '#ff0000', towers: '#e00000'
  };
  function finds() { var s = hl.settings(); return (s && s.finds) || {}; }

  hl.findKind = function (text) {
    var kind = KIND_OF_LABEL[text] || 'unusual';
    return kind === 'vein' && finds().giantVeinUsed ? 'veinmined' : kind;
  };

  hl.kindColor = function (kind) {
    var chosen = finds().colors || {};
    return chosen[kind] || KIND_COLORS[kind] || '#ff0000';
  };

  // A label's color; with colored finds off, everything is plain red.
  hl.findColor = function (text) {
    return finds().on ? hl.kindColor(hl.findKind(text)) : '#ff0000';
  };

  // Hidden at wide zoom only (the page's own labels still show when zoomed in). Hiding the vein hides both states.
  hl.findHidden = function (text) {
    var hidden = finds().hidden || [], kind = hl.findKind(text);
    return hidden.indexOf(kind) >= 0 || (kind === 'veinmined' && hidden.indexOf('vein') >= 0);
  };

  root.hl = hl;
  if (typeof module !== 'undefined') module.exports = hl;
})(typeof window !== 'undefined' ? window : globalThis);
