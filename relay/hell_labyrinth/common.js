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
