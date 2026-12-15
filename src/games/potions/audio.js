// Potion Pour — procedural Web Audio sounds (no audio files, no network).
// 3D: when the wall gives us the SDK player's AudioListener, every sound plays
// from where it happens (a three.js PositionalAudio on a small pool of anchors
// in the game's stage), so a pour is heard at the bottle and a clink at the
// glass. The SDK's AudioSource only plays files, so the synth routes into
// PositionalAudio directly (same approach as Flumpkin Catch / Sand Carve).
// Without a listener everything falls back to the shared stereo synth (kit.js).
import { Group, PositionalAudio } from '@iwsdk/core';
import { audioOut, PENTA } from '../kit.js';

const EMITTERS = 6;

export function createPotionAudio({ parent = null, listener = null } = {}) {
  let out = null;        // { ctx, dest(pos) }
  let spatial = null;    // { ctx, noise, emitters: [{anchor, pa, bus}], next }
  let pour = null;
  let beds = null;
  let listenAt = 0, callAt = 7, wingsAt = 2, creakAt = 0;
  let lastSwoosh = 0;
  let disposed = false;

  function getListener() {
    try { return typeof listener === 'function' ? listener() : listener; } catch { return null; }
  }

  function setup() {
    if (out || disposed) return out;
    const L = parent ? getListener() : null;
    if (L && L.context) {
      try {
        const ctx = L.context;
        const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const d = noise.getChannelData(0);
        for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
        const emitters = [];
        for (let i = 0; i < EMITTERS + 3; i++) {
          const anchor = new Group();
          parent.add(anchor);
          const bus = ctx.createGain();
          bus.gain.value = 1.6;
          const pa = new PositionalAudio(L);
          pa.setRefDistance(0.6);
          pa.setRolloffFactor(1.2);
          pa.setNodeSource(bus);
          anchor.add(pa);
          emitters.push({ anchor, pa, bus });
        }
        // 0 for the continuous pour, 1..6 for short sounds, then falls and leaves.
        spatial = { ctx, noise, emitters, next: 1 };
        out = { ctx, noise };
        return out;
      } catch { spatial = null; }
    }
    const k = audioOut();
    if (!k) return null;
    out = { ctx: k.ctx, noise: k.noise, master: k.master };
    return out;
  }

  // Destination node for a one-shot sound at `pos` (stage coordinates), or the stereo master.
  function dest(pos) {
    const o = setup();
    if (!o) return null;
    if (o.ctx.state === 'suspended') o.ctx.resume().catch(() => {});
    if (spatial) {
      const e = spatial.emitters[spatial.next];
      spatial.next = 1 + (spatial.next % EMITTERS);
      if (pos) e.anchor.position.copy(pos);
      return e.bus;
    }
    return o.master;
  }

  function env(g, t, o) {
    const a = o.a ?? 0.005, d = o.d ?? 0.2, peak = o.peak ?? 0.2;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(peak, t + a);
    g.gain.exponentialRampToValueAtTime(0.0001, t + a + d);
    return t + a + d + 0.02;
  }
  function tone(o, node) {
    if (!node) return;
    const c = node.context, t = c.currentTime + (o.at ?? 0);
    const osc = c.createOscillator(), g = c.createGain();
    osc.type = o.type ?? 'sine';
    osc.frequency.setValueAtTime(o.f ?? 440, t);
    if (o.f2) osc.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? 0.005) + (o.d ?? 0.2));
    osc.connect(g).connect(node);
    osc.start(t);
    osc.stop(env(g, t, o));
  }
  function noise(o, node) {
    if (!node || !out) return;
    const c = node.context, t = c.currentTime + (o.at ?? 0);
    const src = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
    src.buffer = out.noise;
    f.type = o.type ?? 'bandpass';
    f.Q.value = o.q ?? 1;
    f.frequency.setValueAtTime(o.f ?? 1500, t);
    if (o.f2) f.frequency.exponentialRampToValueAtTime(o.f2, t + (o.a ?? 0.005) + (o.d ?? 0.2));
    src.connect(f).connect(g).connect(node);
    src.start(t);
    src.stop(env(g, t, o));
  }

  function ensurePour() {
    if (pour) return pour;
    const o = setup();
    if (!o) return null;
    const ctx = o.ctx;
    const src = ctx.createBufferSource();
    src.buffer = o.noise;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 420;
    filter.Q.value = 3.2;
    const osc = ctx.createOscillator();
    osc.type = 'sine';
    osc.frequency.value = 340;
    const lfo = ctx.createOscillator();
    lfo.type = 'sine';
    lfo.frequency.value = 14;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 45;
    lfo.connect(lfoGain).connect(osc.frequency);
    const oscGain = ctx.createGain();
    oscGain.gain.value = 0.04;
    // Splash: extra hiss for pours from high up
    const splashFilter = ctx.createBiquadFilter();
    splashFilter.type = 'highpass';
    splashFilter.frequency.value = 2400;
    const splashGain = ctx.createGain();
    splashGain.gain.value = 0;
    const masterGain = ctx.createGain();
    masterGain.gain.value = 0.0001;
    src.connect(filter).connect(masterGain);
    src.connect(splashFilter).connect(splashGain).connect(masterGain);
    osc.connect(oscGain).connect(masterGain);
    masterGain.connect(spatial ? spatial.emitters[0].bus : o.master);
    src.start();
    osc.start();
    lfo.start();
    pour = { ctx, src, filter, osc, lfo, lfoGain, oscGain, splashGain, masterGain };
    return pour;
  }

  function background(o, index, x, y, z, frequency, rate) {
    const emitter = spatial?.emitters[EMITTERS+index];
    emitter?.anchor.position.set(x,y,z);
    const src = o.ctx.createBufferSource();
    const filter = o.ctx.createBiquadFilter();
    const gain = o.ctx.createGain();
    src.buffer = o.noise;
    src.loop = true;
    src.playbackRate.value = rate;
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = .58;
    gain.gain.value = 0;
    src.connect(filter).connect(gain).connect(emitter?.bus ?? o.master);
    src.start();
    return {
      level(value, hz, now) {
        filter.frequency.setTargetAtTime(hz,now,.24);
        gain.gain.cancelScheduledValues(now);
        gain.gain.setTargetAtTime(value,now,.14);
        // Silence the garden if the XR animation loop pauses.
        gain.gain.setTargetAtTime(0,now+.32,.12);
      },
      stop() { src.stop(); gain.disconnect(); },
    };
  }

  return {
    get spatial() { return !!spatial; },

    ambience(magic, flights) {
      const t = magic.time.value;
      if (t < listenAt || disposed) return;
      listenAt = t+.095;
      const o = setup();
      if (!o || o.ctx.state !== 'running') return;
      const {x:w,y:h} = magic.wallSize.value;
      if (!beds) beds = [
        background(o,1,.39*w,-.18*h,-.34,570,.86),
        background(o,2,-.45*w,.39*h,.22,1760,1.13),
      ];
      const now = o.ctx.currentTime;
      const air = Math.abs(magic.wind.value);
      const k = (1-.8*magic.focus.value)*(1-.64*magic.celebrate.value);
      beds[0].level(k*(.029+.004*Math.sin(.78*t)),510+95*Math.sin(.52*t),now);
      beds[1].level(k*(.001+.022*air),1320+980*air,now);
      if (k<.72) return;
      if (t>callAt) {
        callAt = t+14+Math.random()*17;
        const d = dest({x:-.38*w,y:.26*h,z:-.42});
        const pitch = 1420+Math.random()*420;
        tone({f:pitch,f2:pitch*1.36,a:.046,d:.081,peak:.011},d);
        tone({f:pitch*1.24,f2:pitch*.87,a:.022,d:.14,at:.16,peak:.009},d);
      }
      if (t>wingsAt) for(const f of flights) {
        if (f.size<.42 || f.position.z<.28) continue;
        if (f.alarm<.22 && magic.head.value.distanceTo(f.position)>.68) continue;
        wingsAt = t+2.8;
        const d = dest(f.position);
        for(let j=0;j<3;j++) noise({f:1750,f2:800,a:.024,d:.058,peak:.017,at:.095*j},d);
        break;
      }
    },

    wood(pos) {
      const d = dest(pos);
      if (!d || d.context.currentTime<creakAt) return;
      creakAt = d.context.currentTime+.46;
      noise({f:560,f2:123,q:2.4,a:.006,d:.15,peak:.047},d);
      tone({f:165,f2:116,a:.014,d:.17,peak:.019},d);
    },

    // Continuous pour: `fill01` of the receiving bottle, `flow01` from the tilt,
    // `height01` how far it falls, `pos` where it lands (stage coordinates).
    updatePour(active, fill01 = 0, flow01 = 0.4, height01 = 0, pos = null) {
      if (!active && !pour) return;
      const p = active ? ensurePour() : pour;
      if (!p) return;
      if (pos && spatial) spatial.emitters[0].anchor.position.copy(pos);
      const now = p.ctx.currentTime;
      const fill = Math.max(0, Math.min(1, fill01));
      const flow = Math.max(0, Math.min(1, flow01));
      const hgt = Math.max(0, Math.min(1, height01));
      const baseFreq = 260 + fill * 520;
      p.filter.frequency.setTargetAtTime(baseFreq * 1.35, now, 0.04);
      p.osc.frequency.setTargetAtTime(baseFreq, now, 0.04);
      // Trickle = quick light bubbling; big tip = slow deep glugs, louder
      p.lfo.frequency.setTargetAtTime(14 + fill * 8 - flow * 8, now, 0.06);
      p.lfoGain.gain.setTargetAtTime(30 + flow * 60, now, 0.06);
      p.filter.Q.setTargetAtTime(3.2 - flow * 1.6, now, 0.06);
      p.splashGain.gain.setTargetAtTime(active ? hgt * 0.5 : 0, now, 0.05);
      p.masterGain.gain.setTargetAtTime(active ? 0.08 + flow * 0.12 + hgt * 0.04 : 0.0001, now, active ? 0.035 : 0.05);
    },

    // Short air intake at the source and a softer, higher last drop at
    // the receiver. Both are triggered by the liquid timeline.
    glug(pos, fill) {
      const d = dest(pos);
      const f = 155 + 105 * fill;
      tone({ f, f2: f * 1.8, a: 0.010, d: 0.075, peak: 0.045 }, d);
      noise({ f: 440, f2: 780, q: 2.4, a: 0.008, d: 0.055, peak: 0.032 }, d);
    },

    // A brief glass resonance on a bare foot. Once wet, the softer
    // rising cavity tone carries the attack into the sustained pour.
    landing(pos, power, dry) {
      const d = dest(pos);
      const gain = 0.45 + 0.55 * power;
      if (dry) {
        tone({ f: 1670, f2: 1640, a: 0.0015, d: 0.125, peak: 0.043 * gain }, d);
        tone({ f: 2720, a: 0.001, d: 0.065, peak: 0.018 * gain }, d);
      }
      const f = (dry ? 510 : 345) - 110 * power;
      tone({ f, f2: f * 2.2, at: 0.008, a: 0.004, d: 0.086, peak: 0.065 * gain }, d);
      noise({ f: dry ? 2800 : 1650, f2: 650, q: 1.3, a: 0.003, d: 0.09, peak: 0.08 * gain }, d);
    },

    lastDrop(pos) {
      const d = dest(pos);
      tone({ f: 610, f2: 1080, a: 0.003, d: 0.058, peak: 0.035 }, d);
      noise({ f: 1550, f2: 920, q: 1.5, a: 0.004, d: 0.041, peak: 0.035 }, d);
    },

    clink(pitch = 1.0, volume = 0.07, pos = null) {
      const d = dest(pos);
      const f1 = 1880 * pitch, f2 = 3140 * pitch;
      tone({ type: 'sine', f: f1, f2: f1 * 0.99, a: 0.002, d: 0.14, peak: volume }, d);
      tone({ type: 'sine', f: f2, f2: f2 * 0.99, a: 0.002, d: 0.09, peak: volume * 0.55 }, d);
    },

    slosh(intensity, nowSec, pos = null) {
      if (nowSec - lastSwoosh < 0.18) return;
      lastSwoosh = nowSec;
      const k = Math.min(1, intensity);
      noise({ type: 'bandpass', f: 320 + k * 240, f2: 520 + k * 340, q: 2.2, a: 0.02, d: 0.16, peak: 0.035 * k }, dest(pos));
    },

    assistSnap(pos = null) {
      tone({ type: 'sine', f: 660, f2: 784, a: 0.004, d: 0.08, peak: 0.028 }, dest(pos));
    },

    corkAndChord(motif, pos = null) {
      const d = dest(pos);
      tone({ type: 'sine', f: 190, f2: 560, a: 0.003, d: 0.08, peak: 0.14 }, d);
      noise({ type: 'bandpass', f: 1400, f2: 2600, q: 2.0, a: 0.002, d: 0.055, peak: 0.08 }, d);
      // Start with the rising light and resolve as the stars open.
      motif.forEach((step, k) => {
        const f = PENTA[step];
        const at = 0.065 + k * 0.105;
        tone({ type: 'triangle', f, at, a: 0.006, d: 0.38, peak: 0.078 }, d);
        tone({ type: 'sine', f: f * 2, at, a: 0.004, d: 0.22, peak: 0.024 }, d);
      });
    },

    // The flower answers the final note of the potion from across the room.
    bellflower(pos, step) {
      const d = dest(pos);
      const f = PENTA[step] * 2;
      tone({ type: 'sine', f, a: .012, d: .68, peak: .035 }, d);
      tone({ type: 'sine', f: f*2.01, a: .005, d: .29, peak: .009 }, d);
    },

    // A hidden layer shows its colour
    reveal(pos = null) {
      const d = dest(pos);
      [0, 4, 7].forEach((step, k) => tone({ type: 'sine', f: PENTA[step % PENTA.length], at: k * 0.05, a: 0.004, d: 0.3, peak: 0.05 }, d));
      noise({ type: 'highpass', f: 4000, a: 0.01, d: 0.25, peak: 0.02 }, d);
    },

    toastClink(pos = null) {
      this.clink(1.05, 0.09, pos);
      setTimeout(() => { if (!disposed) this.clink(1.22, 0.08, pos); }, 95);
    },

    finaleNote(i = 0, pos = null) {
      const d = dest(pos);
      const f = PENTA[(i * 2) % PENTA.length];
      tone({ type: 'triangle', f, a: 0.004, d: 0.5, peak: 0.08 }, d);
      tone({ type: 'sine', f: f * 2, a: 0.004, d: 0.3, peak: 0.025 }, d);
    },

    finaleRise(pos = null) {
      noise({ type: 'bandpass', f: 600, f2: 3200, q: 2.5, a: 1.2, d: 0.6, peak: 0.05 }, dest(pos));
    },

    fanfare(pos = null) {
      const d = dest(pos);
      tone({ type: 'sine', f: 110, f2: 55, a: 0.005, d: 0.6, peak: 0.14 }, d);
      noise({ type: 'lowpass', f: 1800, f2: 200, a: 0.004, d: 0.5, peak: 0.08 }, d);
      [0, 2, 4, 5, 7, 9].forEach((step, k) => {
        const f = PENTA[step % PENTA.length];
        tone({ type: 'triangle', f, at: 0.05 + k * 0.07, a: 0.004, d: 0.45, peak: 0.08 }, d);
        tone({ type: 'sine', f: f * 2, at: 0.05 + k * 0.07, a: 0.004, d: 0.3, peak: 0.03 }, d);
      });
    },

    bubblePop(pitch = 1.0, pos = null) {
      tone({ type: 'sine', f: 540 * pitch, f2: 1120 * pitch, a: 0.002, d: 0.06, peak: 0.045 }, dest(pos));
    },

    dispose() {
      disposed = true;
      if (beds) {
        for (const bed of beds) bed.stop();
        beds = null;
      }
      if (pour) {
        try {
          pour.masterGain.gain.value = 0;
          pour.src.stop();
          pour.osc.stop();
          pour.lfo.stop();
          pour.masterGain.disconnect();
        } catch { /* already stopped */ }
        pour = null;
      }
      if (spatial) {
        const em = spatial.emitters;
        spatial = null;
        // let tails finish before tearing the graph down
        setTimeout(() => {
          for (const e of em) {
            try { e.bus.disconnect(); e.pa.disconnect(); } catch { /* gone */ }
            e.anchor.removeFromParent();
          }
        }, 1200);
      }
    },
  };
}
