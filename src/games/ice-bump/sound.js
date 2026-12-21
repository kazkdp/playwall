import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';

// The SDK listener lives on the player's head. AudioSource expects a file,
// so give PositionalAudio synth nodes from the same AudioContext. The kit
// master is the stereo fallback if the world has no spatial listener.
export function sound(rink, listener) {
  const ear = listener?.(), fallback = ear ? null : audioOut();
  const ctx = ear?.context ?? fallback?.ctx;
  if (!ctx) return null;
  const sources = new Set(), voices = [];
  const master = ctx.createGain();
  master.gain.value = .34;
  master.connect(ear ? ear.getInput() : fallback.master);
  for (let i = 0; i < 5; i++) {
    const input = ctx.createGain();
    if (ear) {
      input.gain.value = .42;
      const node = new PositionalAudio(ear);
      node.panner.panningModel = 'equalpower';
      node.setRefDistance(.92).setRolloffFactor(.54).setNodeSource(input);
      rink.add(node);
      voices.push({ node, input });
    } else {
      input.connect(master);
      voices.push({ input });
    }
  }
  let current = 0;
  function position(b, slide = false) {
    const v = voices[slide ? 4 : current++ % 4];
    v.node?.position.set(b.x, .083, -b.s);
    return v.input;
  }
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  function play(src, t, end) {
    sources.add(src);
    src.onended = () => { sources.delete(src); src.disconnect(); };
    src.start(t);
    if (end) src.stop(end);
  }
  function tone(out, hz, to, level, length, delay = 0, wave = 'sine') {
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator(), env = ctx.createGain();
    osc.type = wave;
    osc.frequency.setValueAtTime(hz, t);
    osc.frequency.exponentialRampToValueAtTime(to, t + length);
    env.gain.setValueAtTime(.0001, t);
    env.gain.exponentialRampToValueAtTime(level, t + .008);
    env.gain.exponentialRampToValueAtTime(.0001, t + length);
    osc.connect(env).connect(out);
    play(osc, t, t + length + .015);
  }
  function hiss(out, f, q) {
    const src = ctx.createBufferSource(), filter = ctx.createBiquadFilter(), env = ctx.createGain();
    src.buffer = noise; src.loop = true;
    filter.type = 'bandpass'; filter.frequency.value = f; filter.Q.value = q;
    env.gain.value = 0; src.connect(filter).connect(env).connect(out);
    play(src, ctx.currentTime);
    return { env: env.gain, pitch: filter.frequency };
  }
  const wind = hiss(master, 350, 1.55), glide = hiss(voices[4].input, 1100, .81);
  const scrape = hiss(voices[4].input, 3400, 2.7);
  let lastHit = -1, nextBell = 6;
  function chirp(b, happy) {
    const out = position(b), f = (b.team === 'red' ? 520 : 720) + Math.random() * 90;
    tone(out, f, f * 1.62, .109, .143, 0, 'triangle');
    tone(out, f * 1.41, f * (happy ? 1.94 : .81), .108, .235, .102);
  }
  return {
    event(kind, state, a, b, impact) {
      if (kind === 'hit' && ctx.currentTime - lastHit > .045) {
        lastHit = ctx.currentTime;
        const out = position(a), amp = Math.min(.47, .13 + impact * .12);
        tone(out, b ? 350 : 212, b ? 127 : 86, amp, .142, 0, 'triangle');
        tone(out, b ? 820 : 416, b ? 380 : 373, amp * .42, .087);
        if (b && impact > .78) chirp(b, false);
      }
      if (kind === 'ready') chirp(state.active, true);
      if (kind === 'push') tone(position(state.active), 630, 945, .062, .085);
      if (kind === 'dive') tone(position({ x: .56, s: .12 }), 480, 214, .11, .22, .05, 'triangle');
      if (kind === 'slide') tone(position(state.active), 296, 587, .084, .164);
      if (kind === 'cheer') {
        const champ = state.board.find(c => c.id === state.winners[0]);
        chirp(champ, true);
        for (const [i,f] of [392, 494, 587, 784, 659, 784, 988, 1175].entries()) {
          tone(master, f, f, .14, .51, .32 + i*.134, 'triangle');
          tone(master, f/2, f/2, .103, .78, .32 + i*.134);
        }
      }
    },
    update(state, time) {
      let fastest, speed = 0;
      for (const b of state.board) {
        const v = Math.hypot(b.vx, b.vs);
        if (v > speed) { speed = v; fastest = b; }
      }
      if (fastest) position(fastest, true);
      const now = ctx.currentTime;
      glide.env.setTargetAtTime(speed * .054, now, .048);
      glide.pitch.setTargetAtTime(625 + speed * 630, now, .06);
      scrape.env.setTargetAtTime(speed * .024 * (1 + .4 * Math.sin(48*time)), now, .04);
      wind.env.setTargetAtTime(.051 + .018 * Math.sin(.74*time), now, .16);
      if (time > nextBell) {
        nextBell = time + 8 + Math.random()*11;
        const f = Math.random() > .5 ? 784 : 587;
        tone(master, f, f, .027, 2.2); tone(master, f*1.5, f*1.5, .016, 1.7, .233);
      }
    },
    dispose() {
      for (const src of sources) { src.stop(); src.disconnect(); }
      sources.clear();
      for (const { node, input } of voices) {
        if (node) { node.disconnect(); node.gain.disconnect(); node.removeFromParent(); }
        input.disconnect();
      }
      master.disconnect();
    },
  };
}
