import { T } from './art.js';

export function sound(parent, listener) {
  const L = listener?.(),
    ctx = L?.context ?? (globalThis.AudioContext ? new AudioContext() : null);
  if (!ctx) return { hit() {}, update() {}, dispose() {}, unlock() {} };
  const nodes = [],
    voices = new Set(),
    speakers = [];
  function connect(node, to) {
    nodes.push(node);
    node.connect(to);
    return node;
  }
  const master = connect(ctx.createGain(), L?.getInput() ?? ctx.destination);
  master.gain.value = 0.56;
  const stereo = [-0.46, 0.46].map((p) => {
    const n = connect(ctx.createStereoPanner(), master);
    n.pan.value = p;
    return n;
  });
  if (L)
    for (let i = 0; i < 8; i++) {
      const pa = new T.PositionalAudio(L),
        bus = ctx.createGain();
      pa.setRefDistance(0.7);
      pa.setVolume(0.6);
      pa.setNodeSource(bus);
      parent.add(pa);
      speakers.push({ pa, bus });
    }
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const samples = noise.getChannelData(0);
  for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
  let next = 0,
    beat = 0,
    clock = 0;
  function locate(p, i = 1 + (next++ % 7)) {
    if (!p || !L) return master;
    const s = speakers[i];
    s.pa.position.copy(p);
    return s.bus;
  }
  const hum = ctx.createOscillator(),
    level = ctx.createGain();
  level.gain.value = 0;
  hum.type = 'triangle';
  hum.connect(level);
  level.connect(speakers[0]?.bus ?? master);
  hum.start();
  function play(bus, f, end, len, vol, type = 'sine', delay = 0) {
    if (voices.size > 50 || ctx.state === 'closed') return;
    const t = ctx.currentTime + delay,
      g = ctx.createGain(),
      src = type === 'noise' ? ctx.createBufferSource() : ctx.createOscillator();
    let filter;
    if (type === 'noise') {
      src.buffer = noise;
      filter = ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = f;
      filter.Q.value = 0.8;
      src.connect(filter).connect(g);
    } else {
      src.type = type;
      src.frequency.setValueAtTime(f, t);
      src.frequency.exponentialRampToValueAtTime(end, t + len);
      src.connect(g);
    }
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + len);
    g.connect(bus);
    src.onended = () => {
      src.disconnect();
      filter?.disconnect();
      g.disconnect();
      voices.delete(src);
    };
    voices.add(src);
    src.start(t);
    src.stop(t + len + 0.01);
  }
  function hit(id, p) {
    const bus = locate(p),
      note = (...a) => play(bus, ...a);
    switch (id) {
      case 'post':
        [784, 1047, 1568].forEach((f, i) => note(f, f * 0.998, 0.35, 0.113, 'sine', i * 0.083));
        break;
      case 'steps':
        for (const d of [0, 0.38, 0.78]) {
          note(117, 36, 0.47, 0.46, 'triangle', d);
          note(320, 0, 0.22, 0.15, 'noise', d);
        }
        break;
      case 'bell':
        [985, 1972, 2611, 4150].forEach((f, i) => note(f, f, 1.52 - i * 0.24, 0.22 / (i + 1)));
        break;
      case 'drop':
        note(278, 49, 0.24, 0.46, 'triangle');
        note(5100, 0, 0.61, 0.24, 'noise');
        break;
      case 'shutter':
        for (let j = 0; j < 12; j++) {
          note(620 + j * 24, 315, 0.088, 0.094, 'triangle', j * 0.078);
          note(1700, 0, 0.116, 0.13, 'noise', j * 0.078);
        }
        break;
      case 'fizz':
        note(6800, 0, 0.38, 0.16, 'noise');
        note(810, 1702, 0.075, 0.043);
        break;
      case 'chomp':
        note(340, 71, 0.43, 0.29, 'triangle');
        note(640, 0, 0.37, 0.23, 'noise');
        note(163, 546, 0.28, 0.18, 'sine', 0.18);
        break;
      case 'burp':
        note(108, 39, 0.46, 0.19, 'sawtooth');
        note(223, 148, 0.37, 0.13, 'triangle');
        break;
      case 'yelp':
        note(360, 1124, 0.18, 0.22);
        note(1100, 274, 0.23, 0.18, 'triangle', 0.12);
        break;
      case 'coin':
        note(1535, 1535, 0.29, 0.09);
        note(2320, 2320, 0.29, 0.057, 'sine', 0.065);
        break;
      case 'laugh':
        for (let i = 0; i < 3; i++) note(398 + i * 73, 766, 0.126, 0.126, 'triangle', i * 0.112);
        break;
      case 'clack':
        note(240, 82, 0.104, 0.31, 'triangle');
        note(1900, 0, 0.074, 0.21, 'noise');
        break;
      default:
        note(465, 1130, 0.106, 0.14);
    }
  }
  return {
    hit,
    unlock() {
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
    },
    update(vip, p, h) {
      if (p) locate(p, 0);
      level.gain.setTargetAtTime(p ? 0.105 : 0, ctx.currentTime, 0.032);
      hum.frequency.setTargetAtTime(175 + 480 * h, ctx.currentTime, 0.05);
      if (ctx.currentTime < clock || ctx.state !== 'running') return;
      const i = beat % 8,
        f = [130.81, 110, 146.83, 98][Math.floor(beat / 8) % 4];
      if (i % 2 === 0)
        play(stereo[0], f * (i === 4 ? 0.75 : 0.5), f * (i === 4 ? 0.745 : 0.497), 0.39, 0.132, 'triangle');
      if (i === 1 || i === 5) for (const k of [2, 2.5, 3, 3.75]) play(stereo[1], f * k, f * k, 0.41, 0.034);
      if (i === 3 || i === 6 || vip)
        play(stereo[i % 2], f * [4, 5, 6, 7.5][beat % 4], f * [4, 5, 6, 7.5][beat % 4], 0.18, 0.032, 'triangle');
      play(stereo[1], 3450, 0, 0.125, i % 4 === 2 ? 0.06 : 0.019, 'noise');
      clock = ctx.currentTime + (vip ? 0.17 : 0.228) * (i % 2 ? 0.89 : 1.11);
      beat++;
    },
    dispose() {
      for (const v of voices) {
        v.stop();
        v.onended();
        v.onended = null;
      }
      hum.stop();
      hum.disconnect();
      level.disconnect();
      for (const { pa, bus } of speakers) {
        pa.disconnect();
        pa.panner.disconnect();
        pa.gain.disconnect();
        pa.removeFromParent();
        bus.disconnect();
      }
      nodes.forEach((n) => n.disconnect());
      if (!L) ctx.close();
    },
  };
}
