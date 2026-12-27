// Endless Hell Labyrinth - IN COLOR: every guard tower, defeated ones too, as a big red dot below zoom 120 (where
// the page draws no labels). The towers come from the page's own tower table (c26locked().towers), which keeps
// defeated towers; accessible mode drops them. Its own switch ("towers"), apart from the zoomed-out finds.
var BUILT_FOR = '1.4.11';

hl.start('towers.js', BUILT_FOR, ['c26locked', 'c26roombox'], function () {
  if (hl.isHiddenCopy()) return;
  var ROOM_00 = 667 * 1332, EVERY = 5000, layer = null, sent = '', readAt = -EVERY;
  hl.safeFrame('towers', function (now) {
    var map = document.querySelector('#view canvas');
    if (!map) return;
    if (!layer) layer = hl.layer('towers', 6, hl.drawTowers);
    if (now - readAt > EVERY) {
      readAt = now;
      var cells = hl.towerCells((c26locked() || {}).towers), key = cells.join(';');
      if (key !== sent) { sent = key; layer.data({ towers: cells, towerColor: hl.kindColor('towers') }); }
    }
    layer.view(layer.place(map, c26roombox(ROOM_00)));
  }, function () { if (layer) layer.remove(); });
});
