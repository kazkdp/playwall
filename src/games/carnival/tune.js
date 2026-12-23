// A soft fairground waltz, played note by note a moment ahead. Nothing loops:
// when the board is parked or closed, no more notes are booked.
import { audioOut } from '../kit.js';

const BEAT = .36, HZ = n => 440 * 2 ** ((n - 69) / 12);
const CHORDS = [[48, 64, 67], [53, 65, 69], [43, 62, 65], [48, 64, 67], [45, 60, 64], [50, 62, 65], [43, 59, 65], [48, 64, 67]];
const SONG = [[79, 0, 76], [81, 0, 77], [79, 77, 74], [76, 0, 0], [72, 76, 81], [77, 0, 74], [71, 74, 77], [72, 0, 0]];

export function tune() {
  let next = 0, beat = 0;
  const note = (A, f, at, d, peak, type) => {
    const o = A.ctx.createOscillator(), g = A.ctx.createGain();
    o.type = type; o.frequency.value = f;
    g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + .012); g.gain.exponentialRampToValueAtTime(.0001, at + d);
    o.connect(g).connect(A.master); o.start(at); o.stop(at + d + .02);
    o.onended = () => g.disconnect();
  };
  return {
    rest() { next = 0; },
    update() {
      const A = audioOut();
      if (!A || A.ctx.state !== 'running') return;
      const now = A.ctx.currentTime;
      if (next < now - .3) { next = now + .1; beat = 0; }
      while (next < now + .25) {
        const bar = Math.floor(beat / 3) % 8, b = beat % 3, [low, mid, high] = CHORDS[bar], top = SONG[bar][b];
        if (!b) note(A, HZ(low), next, .5, .035, 'triangle');
        else { note(A, HZ(mid), next, .16, .012, 'triangle'); note(A, HZ(high), next, .16, .012, 'triangle'); }
        if (top) { note(A, HZ(top), next, .7, .03, 'sine'); note(A, HZ(top + 12), next, .3, .008, 'sine'); }
        next += BEAT; beat++;
      }
    },
  };
}
