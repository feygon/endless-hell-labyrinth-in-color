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
            walls.push(horiz ? [start, a + d[2], b, a + d[2]] : [a + d[2], start, a + d[2], b]);
            start = null;
          }
        }
      }
    }
    return { walls: walls, gaps: gaps };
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
