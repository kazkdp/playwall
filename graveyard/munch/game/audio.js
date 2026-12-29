// Short Web Audio effects on the SDK listener. No transport or wall timers.
// The SDK AudioSource plays files. Here each voice has a pitch envelope.
import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

export function sound(parent, listener) {
  const pool = [];
  let ctx,
    noise,
    closed = false;
  function init() {
    const ear = listener?.();
    const fallback = ear ? null : audioOut();
    ctx = ear?.context ?? fallback?.ctx;
    if (!ctx) return;
    noise = ctx.createBuffer(1, Math.floor(ctx.sampleRate * 0.52), ctx.sampleRate);
    const wave = noise.getChannelData(0);
    for (let i = 0; i < wave.length; i++) wave[i] = Math.random() * 2 - 1;
    for (let i = 0; i < 7; i++) {
      const gain = ctx.createGain(),
        emitter = ear ? new PositionalAudio(ear) : null;
      if (emitter) {
        emitter.setRefDistance(0.94);
        emitter.setRolloffFactor(0.62);
        emitter.setNodeSource(gain);
        parent.add(emitter);
      } else gain.connect(fallback.master);
      pool.push({ gain, emitter, end: 0 });
    }
  }
  function play(type, a, g) {
    if (closed || (typeof window === 'undefined' && !listener?.())) return;
    if (!ctx) init();
    if (!ctx) return;
    const now = ctx.currentTime;
    function note(hz, to, len, vol, wave = 'sine', delay = 0, priority = 1) {
      let v;
      for (const voice of pool) {
        if (voice.end <= now) {
          v = voice;
          break;
        }
        if (voice.priority < priority && (!v || voice.end < v.end)) v = voice;
      }
      if (!v) return;
      if (v.node) {
        v.node.stop();
        v.node.disconnect();
        v.filter?.disconnect();
      }
      const hiss = wave === 'noise',
        n = hiss ? ctx.createBufferSource() : ctx.createOscillator();
      const start = now + delay;
      v.node = n;
      v.filter = null;
      v.end = start + len;
      v.priority = priority;
      if (hiss) {
        n.buffer = noise;
        v.filter = ctx.createBiquadFilter();
        v.filter.type = 'bandpass';
        n.connect(v.filter);
        v.filter.connect(v.gain);
      } else {
        n.type = wave;
        n.connect(v.gain);
      }
      const f = (v.filter ?? n).frequency;
      f.setValueAtTime(hz, start);
      f.exponentialRampToValueAtTime(to, start + len);
      const gain = v.gain.gain;
      gain.cancelScheduledValues(now);
      gain.setValueAtTime(0.0001, now);
      gain.setValueAtTime(0.0001, start);
      gain.linearRampToValueAtTime(vol, start + 0.008);
      gain.exponentialRampToValueAtTime(0.0001, start + len);
      v.emitter?.position.set(a.x, 0.11, a.z);
      n.start(start);
      n.stop(v.end);
    }
    switch (type) {
      case 'bell':
        note(858, 841, 0.26, 0.046, 'sine');
        note(1260, 1240, 0.2, 0.025, 'sine', 0.035);
        note(858, 841, 0.26, 0.04, 'sine', 0.29);
        break;
      case 'siren':
        note(414, 720, 0.18, 0.049, 'triangle', 0, 2);
        note(720, 245, 0.25, 0.046, 'triangle', 0.16, 2);
        break;
      case 'spill':
        for (let i = 0; i < 4; i++) note(740 - 69 * i, 240, 0.092, 0.06, 'triangle', i * 0.066);
        break;
      case 'delivery':
        note(630, 570, 0.091, 0.046, 'triangle');
        note(870, 816, 0.162, 0.052, 'sine', 0.128);
        break;
      case 'splash':
        note(1630, 210, 0.44, 0.105, 'noise');
        note(184, 580, 0.17, 0.053, 'sine', 0.093);
        break;
      case 'chug':
        note(850, 310, 0.16, 0.045, 'noise', 0, 0);
        note(186, 123, 0.056, 0.027, 'triangle', 0.113, 0);
        break;
      case 'whistle':
        note(586, 811, 0.39, 0.062, 'sine', 0, 2);
        note(881, 1190, 0.32, 0.037, 'sine', 0.05, 2);
        break;
      case 'tick':
        note(1170, 800, 0.045, 0.014, 'triangle', 0, 0);
        break;
      case 'winch':
        note(179, 286, 0.28, 0.018, 'triangle', 0, 0);
        break;
      case 'strain':
        note(215, 135, 0.18, 0.042, 'triangle', 0, 0);
        break;
      case 'couple':
        note(399, 112, 0.08, 0.066, 'triangle');
        break;
      case 'brake':
        note(a.kind === 'bus' ? 345 : 546, 226, 0.145, 0.052, 'triangle');
        break;
      case 'beep':
        note(318, 288, 0.105, 0.087, 'square');
        note(423, 360, 0.12, 0.048, 'triangle', 0.12);
        break;
      case 'rattle':
      case 'roll':
      case 'fair':
        for (let i = 0; i < 4; i++) note(1300 - i * 183, 500, 0.1, 0.048, 'triangle', i * 0.099);
        break;
      case 'ignite':
        note(300, 1870, 0.51, 0.16, 'noise', 0, 2);
        note(119, 590, 0.62, 0.093, 'triangle');
        break;
      case 'burp':
      case 'hiccup':
        note(165, 45, 0.48, 0.155, 'triangle', 0, 3);
        note(65, 98, 0.28, 0.111, 'sine', 0.14, 3);
        note(178, 402, 0.138, 0.078, 'sine', 0.41, 3);
        break;
      case 'gulp': {
        const pitch =
          ((a.kind === 'marble' || a.kind === 'gumball' ? 680 : a.kind === 'track' ? 415 : 329) *
            (1 + 0.08 * (g.combo % 7))) /
          (1 + 2 * a.fit + g.pit.r);
        if (g.pit.r > 0.28) note(132 - 95 * g.pit.r, 55, 0.16, 0.056, 'sine', 0, 0);
        note(pitch * 0.64, pitch * 1.62, 0.139, 0.102);
        if (a.fit > 0.1) note(121, 43, 0.225, 0.112, 'triangle');
        break;
      }
      default:
        note(249, 63, 0.193, 0.092, 'triangle');
        note(2700, 354, 0.215, 0.124, 'noise', 0.052);
    }
  }
  function dispose() {
    closed = true;
    for (const v of pool) {
      v.node?.stop();
      v.node?.disconnect();
      v.filter?.disconnect();
      if (v.emitter) {
        v.emitter.disconnect();
        v.emitter.gain.disconnect();
        v.emitter.removeFromParent();
      }
    }
    pool.length = 0;
    ctx = null;
    noise = null;
  }
  return { play, dispose };
}
