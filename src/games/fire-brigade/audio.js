import { PositionalAudio, Vector3 } from '@iwsdk/core';
import { clamp } from './flight.js';

const tones = { brick: 985, roof: 1460, stone: 810, metal: 3410, glass: 2300, wood: 503, canal: 382, fire: 5200, cloth: 630 };

// All sources belong to the game's group and use the SDK's listener.
// Fixed voice counts, smoothed filter targets, no timer or sound file loads.
export function soundscape(parent, listener) {
  let ctx,
    tick = 0,
    nozzle,
    spray,
    impact,
    foam,
    crackle,
    steam,
    river,
    rumble;
  let seen = 0,
    heat = 0,
    boiling = 0,
    pitch = 800,
    pressure = 0,
    drip = 0,
    lastMaterial = '';
  const spatial = [],
    nodes = [],
    sources = [],
    voices = [];
  const point = new Vector3(),
    hearth = new Vector3(),
    vapour = new Vector3();
  const track = (node) => {
    nodes.push(node);
    return node;
  };
  function start(l) {
    ctx = l.context;
    const data = ctx.createBuffer(1, ctx.sampleRate * 3, ctx.sampleRate);
    const values = data.getChannelData(0);
    for (let i = 0; i < values.length; i++) values[i] = Math.random() * 2 - 1;
    function emitter() {
      const p = new PositionalAudio(l);
      p.panner.panningModel = 'equalpower';
      p.setRefDistance(0.95);
      p.setRolloffFactor(0.66);
      parent.add(p);
      const gain = track(ctx.createGain());
      gain.gain.value = 0;
      p.setNodeSource(gain);
      spatial.push(p);
      return { p, gain };
    }
    function noise(freq, q, rate) {
      const bus = emitter(),
        n = track(ctx.createBufferSource()),
        f = track(ctx.createBiquadFilter());
      f.type = 'bandpass';
      f.frequency.value = freq;
      f.Q.value = q;
      n.buffer = data;
      n.loop = true;
      n.playbackRate.value = rate;
      n.connect(f).connect(bus.gain);
      n.start(0, Math.random() * 2);
      sources.push(n);
      bus.filter = f;
      return bus;
    }
    nozzle = noise(470, 0.58, 0.71);
    spray = noise(4080, 0.76, 0.93);
    impact = noise(840, 1.65, 1.11);
    foam = noise(2990, 0.74, 0.88);
    crackle = noise(1120, 1.2, 0.69);
    steam = noise(6420, 0.92, 1.01);
    river = noise(550, 0.85, 0.42);
    rumble = noise(98, 1.01, 0.49);
    river.p.position.set(-0.8, -0.42, -1.1);
    for (let i = 0; i < 10; i++) {
      const voice = emitter(),
        osc = track(ctx.createOscillator());
      osc.type = i < 7 ? 'sine' : 'triangle';
      osc.connect(voice.gain);
      osc.start();
      sources.push(osc);
      voice.osc = osc;
      voice.until = 0;
      voices.push(voice);
    }
  }
  function note(p, f, d = 0.3, v = 0.043, type = 'sine') {
    if (!ctx) return;
    const now = ctx.currentTime;
    for (const voice of voices) {
      if (voice.osc.type !== type || voice.until > now) continue;
      voice.p.position.copy(p);
      voice.osc.frequency.setValueAtTime(f, now);
      const g = voice.gain.gain;
      g.cancelScheduledValues(now);
      g.setValueAtTime(0, now);
      g.linearRampToValueAtTime(v, now + 0.009);
      g.exponentialRampToValueAtTime(0.0001, now + d);
      g.linearRampToValueAtTime(0, now + d + 0.01);
      voice.until = now + d + 0.012;
      break;
    }
  }
  function bell(p, f) {
    note(p, f, 1.17, 0.082);
    note(p, f * 2.01, 0.79, 0.04);
    note(p, f * 2.69, 0.34, 0.013);
  }
  function contact(h, power) {
    const m = h.target.material;
    point.copy(h.p);
    seen = 0.066;
    pressure = clamp(power * 137);
    pitch = tones[m] || 950;
    if (m !== lastMaterial && (m === 'metal' || m === 'glass')) note(point, m === 'metal' ? 764 : 1011, 0.13, 0.018);
    if (m === 'canal' && drip <= 0) {
      note(point, 240 + Math.random() * 220, 0.08, 0.022);
      drip = 0.093;
    }
    if (m === 'roof' && drip <= 0) {
      note(h.target.eave ?? point, 624 + Math.random() * 340, 0.119, 0.026);
      drip = 0.18;
    }
    lastMaterial = m;
  }
  function play(bus, p, gain, freq) {
    if (p) bus.p.position.copy(p);
    // Keep a short release scheduled even when the entire wall is
    // suspended on loss of tracking and no more updates arrive.
    const g = bus.gain.gain,
      now = ctx.currentTime;
    g.cancelScheduledValues(now);
    g.setTargetAtTime(gain, now, 0.034);
    g.setTargetAtTime(0, now + 0.19, 0.065);
    if (freq) bus.filter.frequency.setTargetAtTime(freq, ctx.currentTime, 0.052);
  }
  function update(dt, t, lip, drive) {
    if (!ctx) {
      const l = listener?.();
      if (!l?.context) return;
      start(l);
    }
    seen -= dt;
    boiling -= dt;
    drip -= dt;
    if ((tick -= dt) > 0) return;
    tick = 0.022;
    const force = seen > 0 ? pressure : 0;
    play(nozzle, lip, 0.147 * drive, 239 + drive * 397 + Math.sin(19 * t) * 24);
    play(spray, lip, 0.048 * drive);
    play(rumble, lip, 0.17 * drive);
    play(impact, point, 0.186 * force, pitch);
    play(foam, point, (lastMaterial === 'canal' ? 0.083 : 0.039) * force);
    play(steam, vapour, boiling > 0 ? 0.12 : 0);
    play(crackle, hearth, heat * (0.024 + Math.random() ** 5 * 0.134), 908 + Math.random() * 1700);
    play(river, null, 0.032 + 0.006 * Math.sin(t * 0.69));
  }
  return {
    update,
    contact,
    note,
    bell,
    fire(p, f) {
      hearth.copy(p);
      heat = f;
    },
    hiss(p) {
      vapour.copy(p);
      boiling = 0.102;
    },
    dispose() {
      for (const s of sources) s.stop();
      for (const p of spatial) {
        p.disconnect();
        p.gain.disconnect();
        p.removeFromParent();
      }
      for (const n of nodes) n.disconnect();
      sources.length = spatial.length = nodes.length = voices.length = 0;
    },
  };
}
