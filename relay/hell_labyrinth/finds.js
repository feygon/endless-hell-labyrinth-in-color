// Endless Hell Labyrinth - IN COLOR: the map's find labels in their own colors (the page draws them in #3a2408,
// and "Dig through" in the room color), using the player's colors (common.js). A Giant Vein of Gems is red until
// mined today, then burnt orange, unless the player chose other colors.
var BUILT_FOR = '1.4.17';

hl.start('finds.js', BUILT_FOR, [], function () {
  hl.patchOnce('fillText', function () {
    var P = CanvasRenderingContext2D.prototype, fillText = P.fillText;
    P.fillText = function (text) {
      if (!hl.settings().finds.on || (this.fillStyle !== '#3a2408' && text !== 'Dig through')) {
        return fillText.apply(this, arguments);
      }
      var was = this.fillStyle;
      this.fillStyle = hl.findColor(text);
      try { return fillText.apply(this, arguments); } finally { this.fillStyle = was; }
    };
  });
});
