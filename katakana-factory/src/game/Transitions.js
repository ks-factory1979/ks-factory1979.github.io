// A Phaser transition is queued until the next frame. Lock synchronously so
// pointer/keyboard repeats cannot create a second session or save a second result.
export function transitionOnce(scene, action) {
  if (scene.transitioning) return false;
  scene.transitioning = true;
  try { if (action() === false) { scene.transitioning = false; return false; } }
  catch (error) { scene.transitioning = false; throw error; }
  return true;
}
export function acknowledgeIntro(app) {
  if (app.debug) app.dev.tutorialSeen = true;
  else app.storage.write({ tutorialSeen: true });
}
