import { audioOut } from '../kit.js';

// Reuse voices even through a cascade. Keep bass and filtered grit separate
// so a floor tink cannot steal the long resonance of the breach.
export function kilnAudio() {
  const voices = [];
  let ctx, bus, index = 0;
  function open() {
    if (ctx) return;
    const out = audioOut();
    if (!out) return;
    ctx = out.ctx;
    bus = ctx.createGain();
    bus.gain.value = .76;
    bus.connect(out.master);
    for (let i = 0; i < 24; i++) {
      const gain = ctx.createGain();
      gain.gain.value = 0;
      gain.connect(bus);
      let node, freq, filter;
      if (i >= 22) {
        node = ctx.createBufferSource();
        node.buffer = out.noise;
        node.loop = true;
        filter = ctx.createBiquadFilter();
        filter.type = 'bandpass';
        filter.Q.value = i === 22 ? 7 : 1.4;
        freq = filter.frequency;
        node.connect(filter).connect(gain);
      } else {
        node = ctx.createOscillator();
        node.connect(gain);
        freq = node.frequency;
      }
      voices.push({ node, filter, freq, amp: gain.gain });
      node.start();
    }
  }

  function ping(freq, peak, decay, delay = 0, voice = index++ % 16, attack = .002) {
    const v = voices[voice], t = ctx.currentTime + delay;
    v.freq.cancelScheduledValues(t);
    v.freq.setValueAtTime(freq, t);
    v.amp.cancelScheduledValues(t);
    v.amp.setValueAtTime(.0001, t);
    v.amp.exponentialRampToValueAtTime(peak, t + attack);
    v.amp.exponentialRampToValueAtTime(.0001, t + attack + decay);
    v.amp.setValueAtTime(0, t + attack + decay + .002);
  }

  function sound(event, step = 0) {
    if (!ctx) return;
    const jitter = Math.random();
    switch (event) {
      case 'break': {
        const base = 1800 + jitter * 160 + step * 230;
        ping(4350, .36, .034, 0, 23);
        for (let i = 0; i < 4; i++) {
          ping(base * (1 + .34 * i + Math.random() * .04), .066 / (1 + .45 * i),
            .105 + Math.random() * .095, .009 * i);
        }
        if (step === 3) ping(730, .16, .13);
        break;
      }
      case 'clay':
        ping(390 + jitter * 230, .62, .18, 0, 22);
        ping(1750, .31, .078, .012, 23);
        ping(452, .115, .12);
        break;
      case 'block': case 'smash':
        ping(event === 'block' ? 620 : 320, .19, .15);
        ping(2300, .25, .07, 0, 23);
        ping(1280, .089, .2);
        break;
      case 'charge':
        ping(288, .11, .12, 0, 19, .29);
        ping(294, .11, .12, 0, 20, .29);
        break;
      case 'cross':
        ping(965, .1, .27);
        ping(1450, .07, .26, .024);
        break;
      case 'clatter': case 'tink':
        ping(2300 + jitter * 1820, event === 'tink' ? .072 : .023, .13);
        break;
      case 'idol': case 'gong': case 'breach': {
        const big = event === 'breach';
        ping(big ? 132 : 254, .26, big ? 1.48 : .55, 0, 16);
        ping(big ? 321 : 613, .17, .78, 0, 17);
        ping(512, .6, .31, 0, 22);
        ping(3300, .39, .09, 0, 23);
        if (big) {
          ping(792, .16, .95, .06, 18, .24);
          ping(1191, .13, .82, .11, 21, .23);
        }
        for (let i = 0; i < (big ? 10 : 4); i++) {
          ping((big ? 528 : 817) * (2 + i * .5 + jitter * .04), .088, big ? .52 : .15, i * .041);
        }
        break;
      }
    }
  }

  function dispose() {
    for (const v of voices) {
      v.node.stop();
      v.node.disconnect();
      v.filter?.disconnect();
    }
    voices.length = 0;
    bus?.disconnect();
    bus = ctx = null;
  }
  return { open, sound, dispose };
}
