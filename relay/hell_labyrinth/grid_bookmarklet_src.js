// Source of bookmarklet_grid.txt: the map's gridlines as an overlay, for browsers without KoLmafia (phones, tablets).
// Draws the same lighter-red 1 px lines as the package's grid (every side two open rooms share, where rooms are at
// least 6 px across) on its own canvas over the map, which ignores taps. Only the rooms on screen are checked, and
// only when the map moves or zooms. Run it again to remove it. Reads the page's own c26roombox and c26roominfo; it
// changes nothing on the page and stores nothing.
// Build: node test/build_grid_bookmarklet.js (writes bookmarklet_grid.txt from this file).

// Shared sides between open rooms on screen, as [x1, y1, x2, y2] in CSS px relative to the map.
// b0, b1: room (0, 0)'s top left; s: room size; w, h: the map's CSS size; open(gx, gy): is the room open.
function gridSegments(b0, b1, s, w, h, open) {
  var out = [];
  if (!(s >= 6)) return out;
  var MIN = -667, MAX = 664;
  var x0 = Math.max(MIN, Math.floor(-b0 / s) - 1), x1 = Math.min(MAX, Math.ceil((w - b0) / s));
  var y0 = Math.max(MIN, Math.floor(-b1 / s) - 1), y1 = Math.min(MAX, Math.ceil((h - b1) / s));
  var cache = {};
  function o(gx, gy) { var k = gx + ',' + gy; if (!(k in cache)) cache[k] = !!open(gx, gy); return cache[k]; }
  for (var gy = y0; gy <= y1; gy++) for (var gx = x0; gx <= x1; gx++) {
    if (!o(gx, gy)) continue;
    var x = b0 + gx * s, y = b1 + gy * s;
    if (gx < MAX && o(gx + 1, gy)) out.push([x + s, y, x + s, y + s]);
    if (gy < MAX && o(gx, gy + 1)) out.push([x, y + s, x + s, y + s]);
  }
  return out;
}

function gridBookmarklet() {
  var T = window.top, wins = [window, T];
  try { if (T.frames && T.frames.mainpane) wins.push(T.frames.mainpane); } catch (e) {}
  var W = null;
  for (var i = 0; i < wins.length; i++) try { if (wins[i] && typeof wins[i].c26roombox === 'function') { W = wins[i]; break; } } catch (e) {}
  if (!W) { alert('Gridlines: open the Endless Hell Labyrinth map first.'); return; }
  if (W.__hlGridOverlay) { W.__hlGridOverlay.stop(); return; }
  var D = W.document, cv = D.createElement('canvas'), key = '', live = true;
  cv.style.cssText = 'position:fixed;pointer-events:none;z-index:5;left:0;top:0';
  D.body.appendChild(cv);
  function id(gx, gy) { return (gy + 667) * 1332 + gx + gy; }
  function frame() {
    if (!live) return;
    var map = D.querySelector('#view canvas');
    if (map) {
      var r = map.getBoundingClientRect(), b = W.c26roombox(id(0, 0)), k = map.clientWidth > 0 ? map.width / map.clientWidth : 1;
      var nk = [r.left, r.top, r.width, r.height, b[0], b[1], b[2], k].join(',');
      if (nk !== key) {
        key = nk;
        cv.style.left = r.left + 'px'; cv.style.top = r.top + 'px'; cv.style.width = r.width + 'px'; cv.style.height = r.height + 'px';
        if (cv.width !== map.width || cv.height !== map.height) { cv.width = map.width; cv.height = map.height; }
        var g = cv.getContext('2d');
        g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, cv.width, cv.height);
        var segs = gridSegments(b[0], b[1], b[2], r.width, r.height, function (gx, gy) { return W.c26roominfo(id(gx, gy)); });
        g.setTransform(k, 0, 0, k, 0, 0); g.lineWidth = 1; g.strokeStyle = 'rgba(255, 128, 110, 0.55)';
        g.beginPath();
        segs.forEach(function (sg) { g.moveTo(sg[0], sg[1]); g.lineTo(sg[2], sg[3]); });
        g.stroke();
      }
    }
    W.requestAnimationFrame(frame);
  }
  W.__hlGridOverlay = { stop: function () { live = false; cv.remove(); delete W.__hlGridOverlay; } };
  frame();
}

if (typeof module !== 'undefined') module.exports = { gridSegments: gridSegments, gridBookmarklet: gridBookmarklet };
