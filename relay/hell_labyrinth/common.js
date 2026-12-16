// Endless Hell Labyrinth - IN COLOR: the helper every feature script uses. It starts a feature only if the
// settings match this version and the page still has what the feature needs, keeps animation loops from
// breaking the map, and applies global patches once.
(function (root) {
  var hl = root.hl || {};
  hl.status = hl.status || {};

  hl.settings = function () { return root.hellLabyrinthSettings || null; };

  hl.isHiddenCopy = function () { return root.top !== root; };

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

  // Calls fn(now) every animation frame until it throws once.
  hl.safeFrame = function (feature, fn) {
    function loop(now) {
      try { fn(now); }
      catch (e) { console.warn('hell_labyrinth: ' + feature + ' stopped: ' + e); return; }
      root.requestAnimationFrame(loop);
    }
    root.requestAnimationFrame(loop);
  };

  hl.patchOnce = function (key, fn) {
    var done = root.__hellLabyrinthPatched = root.__hellLabyrinthPatched || {};
    if (done[key]) return;
    done[key] = true;
    fn();
  };

  root.hl = hl;
  if (typeof module !== 'undefined') module.exports = hl;
})(typeof window !== 'undefined' ? window : globalThis);
