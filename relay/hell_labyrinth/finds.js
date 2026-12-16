// Endless Hell Labyrinth - IN COLOR: the map's find labels in their own colors (the page draws them in #3a2408,
// and "Dig through" in the room color). A Giant Vein of Gems is red until mined today, then burnt orange.
var BUILT_FOR = 1;

hl.start('finds.js', BUILT_FOR, [], function () {
  var settings = hl.settings();
  var colors = {
    'A Gem Vein': '#0000ff', 'A Meat Mound': '#0000ff', 'A Damned Elf': '#0000ff',
    'A Whiteboard': '#008000', 'A Cardboard Box': '#008000', 'Dig through': '#0033dd',
    'A Sober Demon': '#c45500', 'An Accursed Oven': '#c45500',
    'A Giant Vein of Gems': settings.finds.giantVeinUsed ? '#c45500' : '#ff0000'
  };
  hl.findColor = function (text) { return colors[text] || '#ff0000'; };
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
