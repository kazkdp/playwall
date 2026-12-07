// One bad frame must never stop the app. three.js asks the headset for the
// next frame only after the current one finishes, so a single error thrown by
// any system (the wall, a game, an SDK system) used to end the frame loop for
// good: on Quest the picture froze or the wall vanished until a reload. This
// runs each system on its own, reports an error once, and keeps going.
// (Same loop as elics' World.update, which IWSDK's World.update calls.)
export function guardFrames(world, report = () => {}) {
  const seen = new Set();
  world.update = function update(delta, time) {
    for (const system of this.systems) {
      if (system.isPaused) continue;
      try { system.update(delta, time); }
      catch (error) {
        const key = `${system.constructor?.name}: ${error?.message}`;
        if (seen.has(key)) continue;
        seen.add(key);
        console.error('[PlayWall] frame error in', system.constructor?.name, error);
        report(key, error);
      }
    }
  };
}
