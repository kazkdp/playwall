// Opt in on device with ?balloonStats=1. Local aggregate timings only.
// Cadence reveals missed frames. JS update time alone cannot establish GPU headroom.
export function createProfile() {
  const phases = new Map();
  let last = 0,
    previous;
  return {
    sample(state, start, end, hz) {
      const id = state.level * 3 + (state.phase === 'play' ? 1 : state.phase === 'intro' ? 0 : 2);
      let row = phases.get(id);
      if (!row) {
        row = {
          level: state.level + 1,
          phase: state.phase,
          frames: 0,
          missed: 0,
          maxUpdateMs: 0,
          totalUpdateMs: 0,
        };
        phases.set(id, row);
      }
      if (previous === row && hz && start - last > 1500 / hz) row.missed++;
      row.frames++;
      row.hz = hz || null;
      row.totalUpdateMs += end - start;
      row.maxUpdateMs = Math.max(row.maxUpdateMs, end - start);
      previous = row;
      last = start;
    },
    report() {
      return Array.from(phases.values(), (r) => ({
        ...r,
        meanUpdateMs: r.totalUpdateMs / r.frames,
        budget90Ms: r.hz ? 900 / r.hz : null,
      }));
    },
  };
}
