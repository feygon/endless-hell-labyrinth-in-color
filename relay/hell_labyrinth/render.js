// Endless Hell Labyrinth - IN COLOR: a worker thread that draws one overlay (the outline, the finds or the tower and portal markers) on a
// canvas the page hands over, so the drawing runs off the page's main thread while the map zooms. The page sends
// the data when it changes and the view (where the map is, and its zoom) when it moves; the drawing code is
// common.js's, the same the page uses where a browser can't hand a canvas to a worker.
var BUILT_FOR = '1.4.17';

importScripts('common.js?v=' + BUILT_FOR);
var kind = null, canvas = null, g = null, data = null, view = null, queued = false;

function render() {
  queued = false;
  if (!g || !view) return;
  if (canvas.width !== view.w || canvas.height !== view.h) { canvas.width = view.w; canvas.height = view.h; }
  (kind === 'outline' ? hl.drawOutline : kind === 'markers' ? hl.drawMarkers : hl.drawFinds)(g, data, view);
}

onmessage = function (e) {
  var m = e.data;
  if (m.init) { kind = m.init; canvas = m.canvas; g = canvas.getContext('2d'); }
  if (m.data) data = m.data;
  if (m.hide && data) data.hide = m.hide;
  if (m.view) view = m.view;
  // Draw once per animation frame at most, with the latest view.
  if (!queued) { queued = true; (self.requestAnimationFrame || setTimeout)(render); }
};
