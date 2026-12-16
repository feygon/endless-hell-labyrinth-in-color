// Endless Hell Labyrinth - IN COLOR: loaded last. Tells other scripts the features have started.
(function () {
  if (!window.hl || window.hl.isHiddenCopy() || window.__hellLabyrinthReady) return;
  window.__hellLabyrinthReady = true;
  window.dispatchEvent(new CustomEvent('hellLabyrinth:ready', { detail: window.hl.settings() }));
})();
