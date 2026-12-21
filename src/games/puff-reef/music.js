import { audioOut, PENTA } from '../kit.js';
import { clamp } from './dive.js';

// A local bus on PlayWall's synthesizer. All voices, including scheduled
// ones, are stopped on exit. Never suspend or close the wall's context.
export function soundtrack() {
  let ctx, master, bus, noise, wash, air, rubber, hiss, pitch;
  let previous = 0,
    cooldown = 0,
    lastNote = -2,
    phrase = 0,
    amb = 0;
  const live = new Set();
  function source(node) {
    live.add(node);
    node.onended = () => {
      live.delete(node);
      node.disconnect();
    };
    return node;
  }
  function gain(output, volume = 0) {
    const g = ctx.createGain();
    g.gain.value = volume;
    g.connect(output);
    return g;
  }
  function wind(destination, hz, q) {
    const src = source(ctx.createBufferSource()),
      f = ctx.createBiquadFilter();
    src.buffer = noise;
    src.loop = true;
    f.type = 'bandpass';
    f.frequency.value = hz;
    f.Q.value = q;
    src.connect(f).connect(destination);
    src.start();
    return f.frequency;
  }
  function begin() {
    const out = audioOut();
    if (!out) return;
    ({ ctx, master, noise } = out);
    bus = gain(master, 0.68);
    wash = wind(gain(bus, 0.17), 186, 0.67);
    air = gain(bus);
    hiss = wind(air, 530, 1.8);
    rubber = gain(bus);
    const reed = source(ctx.createOscillator());
    reed.type = 'triangle';
    reed.connect(rubber);
    pitch = reed.frequency;
    reed.start();
  }
  function tone(f, end, vol, len, delay = 0, type = 'sine') {
    const t = ctx.currentTime + delay,
      osc = source(ctx.createOscillator()),
      g = gain(bus);
    osc.type = type;
    osc.frequency.setValueAtTime(f, t);
    osc.frequency.exponentialRampToValueAtTime(end, t + len * 0.74);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol, t + 0.009);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    osc.connect(g);
    osc.start(t);
    osc.stop(t + len + 0.02);
  }
  function event(kind) {
    if (!ctx) return;
    if (kind === 'pearl') {
      phrase = ctx.currentTime - lastNote < 1.25 ? (phrase + 1) % 8 : 0;
      lastNote = ctx.currentTime;
      const f = PENTA[phrase];
      tone(f, f, 0.119, 0.89);
      tone(f * 2.002, f * 2, 0.043, 0.38, 0.008);
      tone(f * 0.55, f * 0.99, 0.051, 0.21, 0.12);
    } else if (kind === 'air') {
      const f = 380 + previous * 219;
      tone(f, f * 2.43, 0.041, 0.11);
      tone(f * 0.82, f * 1.91, 0.021, 0.13, 0.091);
    } else if (kind === 'bump') {
      tone(298, 82, 0.111, 0.26, 0, 'triangle');
      tone(436, 753, 0.071, 0.147, 0.19);
      tone(674, 353, 0.066, 0.24, 0.28);
    }
  }
  return {
    event,
    update(p, dt, t, dark) {
      if (!ctx) begin();
      if (!ctx || !dt) return;
      const now = ctx.currentTime;
      const speed = (p - previous) / dt,
        amount = clamp((Math.abs(speed) - 0.15) * 0.44);
      cooldown -= dt;
      if (
        cooldown <= 0 &&
        ((p > 0.065 && previous <= 0.065) || (p > 0.973 && previous <= 0.973) || (p < 0.036 && previous >= 0.036))
      ) {
        tone(162, 64, 0.089, 0.095, 0, 'triangle');
        tone(730, 519, 0.034, 0.087, 0.012);
        cooldown = 0.16;
      }
      previous = p;
      wash.setTargetAtTime(165 + Math.sin(t * 0.66) * 44 - 63 * dark, now, 0.166);
      // Returning to the hub stops updates before disposal, so a final
      // moving stroke must fall quiet on its own.
      air.gain.cancelScheduledValues(now);
      air.gain.setTargetAtTime(0.173 * amount, now, 0.051);
      air.gain.setTargetAtTime(0, now + 0.08, 0.065);
      hiss.setTargetAtTime(620 + 420 * p, now, 0.043);
      rubber.gain.cancelScheduledValues(now);
      rubber.gain.setTargetAtTime(0.048 * amount, now, 0.038);
      rubber.gain.setTargetAtTime(0, now + 0.08, 0.052);
      pitch.setTargetAtTime((speed > 0 ? 149 : 118) + p * 148, now, 0.034);
      amb -= dt;
      if (amb <= 0) {
        amb = 2.43 + Math.random() * 3.34;
        const f = 226 + Math.random() * 142;
        tone(f, f * 2, 0.023, 0.26);
        tone(f * 1.2, f * 2.6, 0.017, 0.25, 0.11);
      }
    },
    dispose() {
      if (!ctx) return;
      for (const v of live) {
        v.stop();
        v.disconnect();
        v.onended = null;
      }
      live.clear();
      bus.disconnect();
    },
  };
}
