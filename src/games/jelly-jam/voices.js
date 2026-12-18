import { styles } from './styles.js';
import { pit } from './pit.js';

// Three small formant synths. Vowel peaks weight the harmonics of a voiced
// source, with a little breath at the start of every syllable.
const singers = [
  { hz: 130.81, peaks: [390, 850, 2350], round:[260,620,2050] },   // boom
  { hz: 196.00, peaks: [780, 1180, 2650], round:[360,820,2450] },  // wah
  { hz: 329.63, peaks: [520, 1940, 2850], round:[315,2300,3180] }, // hee
];
// Rounded onset, steady vowel, articulation time, breath band and
// initial pitch glide. All sounds come from the local synthesiser.
const diction = {
  da:[.55,.18,.026,1010,.92], doo:[.92,.87,.031,1150,.86], ba:[.69,.12,.049,520,.79],
  hey:[.24,.09,.022,2900,.92], oh:[.87,.62,.072,650,.85], ah:[.47,.02,.08,870,.94],
  mm:[.98,.95,.079,320,.92], oo:[1,.83,.095,700,.94],
  hic:[.23,.71,.018,2140,1.24], snore:[.98,.97,.14,263,.71],
  boom:[.98,.66,.08,285,.77], dum:[.77,.49,.038,980,.91], baa:[.86,.05,.06,440,.84],
  la:[.40,.08,.042,1530,.94], woo:[.99,.74,.09,720,.76], wa:[.97,.03,.066,1090,.83],
  meep:[.89,.37,.045,1780,.83], hee:[.66,.06,.024,2900,.94], boop:[1,.85,.04,1300,.74],
};
function vowel(ctx, { hz, peaks }) {
  const waves = new Float32Array(35);
  for (let n = 1; n < waves.length; n++) {
    const energy = peaks.reduce((sum, f, k) => sum + [1, .66, .23][k] *
      Math.exp(-.5 * ((hz * n - f) / [102, 164, 265][k]) ** 2), 0);
    waves[n] = (.36 + energy * 1.9) / n ** .86;
  }
  return ctx.createPeriodicWave(new Float32Array(waves.length), waves);
}

export function choir({ ctx, master, noise, outputs }) {
  const running = new Set();
  const bus = master && ctx.createGain();
  if (bus) { bus.gain.value = .66; bus.connect(master); }
  const waves=singers.map(s=>[s.peaks,s.round].map(peaks=>vowel(ctx,{hz:s.hz,peaks})));
  let style=0;
  const instruments=pit(ctx,noise,outputs ?? [bus,bus,bus],start);
  function start(source, at, length, ended) {
    running.add(source);
    source.onended = () => { running.delete(source); source.disconnect(); ended?.(); };
    source.start(at);
    if (length) source.stop(at + length);
  }
  function puff(t, out, hz, strength, length) {
    const src = ctx.createBufferSource(), gain = ctx.createGain(), filter = ctx.createBiquadFilter();
    src.buffer = noise;
    filter.type = 'bandpass';
    filter.frequency.value = hz;
    gain.gain.setValueAtTime(strength, t);
    gain.gain.exponentialRampToValueAtTime(.0001, t + length);
    src.connect(filter).connect(gain).connect(out);
    start(src, t, length);
  }
  const voices = singers.map((spec, i) => {
    const out = outputs?.[i] ?? ctx.createStereoPanner(), env = ctx.createGain();
    if (!outputs) {
      out.pan.value = (i - 1) * .34;
      out.connect(bus);
    }
    env.gain.value = 0;
    env.connect(out);
    const vibrato = ctx.createOscillator(), drift = ctx.createGain();
    vibrato.frequency.value = 4.8 + i * .45;
    drift.gain.value = 0;
    vibrato.connect(drift);
    const at = ctx.currentTime;
    start(vibrato, at);
    // Phase-locked sources morph between an open and rounded vowel. Each
    // new syllable starts rounded, then opens with the animated mouth.
    let voice=i;
    const vowels = waves[i].map(wave => {
      const osc = ctx.createOscillator(), mix = ctx.createGain();
      osc.setPeriodicWave(wave);
      drift.connect(osc.detune);
      osc.connect(mix).connect(env);
      start(osc,at);
      return { osc, mix:mix.gain };
    });
    let peak = 0, onset = 0, sound = diction.la, word = 'la', nextBreath=0;
    return {
      begin(level,syllable='la',part=i) {
        if (voice!==part) {
          voice=part;
          vowels.forEach(({osc},j)=>osc.setPeriodicWave(waves[voice][j]));
        }
        const t = ctx.currentTime;
        word=syllable;
        sound=diction[word] ?? diction.la;
        peak = level * [.32, .28, .22][voice];
        onset = t;
        nextBreath=t+1.9+i*.16;
        for (const {osc} of vowels) osc.frequency.setValueAtTime(singers[voice].hz * sound[4], t);
        vowels[0].mix.setValueAtTime(1-sound[0],t);
        vowels[1].mix.setValueAtTime(sound[0],t);
        drift.gain.cancelScheduledValues(t);
        drift.gain.setValueAtTime(1,t);
        drift.gain.setTargetAtTime((13+i*2)*styles[style].vibrato,t+.108,.12);
        if (word==='snore') puff(t,out,314,.24,.77);
        puff(t,out,sound[3],peak*(word==='hee' ? .38 : .21),word==='hee' ? .117 : .065);
      },
      sound(depth, trill = 0, together = false, midi = null, stretch=0, cheeks=0) {
        const t = ctx.currentTime;
        const profile=styles[style];
        const bend = together ? 0 : trill * [.05,.115,.19][i]+stretch*.85+cheeks*.16;
        const hz = midi == null ? spec.hz * 2 ** (bend-depth) : 440*2**((midi-69)/12);
        const round = Math.max(0,Math.min(.99,sound[1]+profile.round+depth*.33+trill*.36+cheeks*.4));
        for (const {osc} of vowels) osc.frequency.setTargetAtTime(hz,t,together ? .063 : .026);
        vowels[0].mix.setTargetAtTime(1-round,t,sound[2]);
        vowels[1].mix.setTargetAtTime(round,t,sound[2]);
        if (t >= nextBreath) {
          puff(t,out,1280+i*230,peak*.12,.165);
          nextBreath=t+2.1;
        }
        // The envelope also decays if the XR session stops sending frames.
        env.gain.cancelScheduledValues(t);
        const accent = (1-trill*[.44,.16,.72][i])*(.96+.04*Math.cos((t-onset)*6));
        const sustain = style===2 ? .54 : style===3 ? .93 : word==='dum'||word==='meep' ? .61 : .82;
        env.gain.setTargetAtTime(peak*profile.gain*accent*(sustain+(1-sustain)*Math.exp(-8*(t-onset))),t,.013);
        env.gain.setTargetAtTime(0, t + .17, .055);
      },
      release(depth, squeak) {
        const t = ctx.currentTime;
        env.gain.cancelScheduledValues(t);
        env.gain.setTargetAtTime(0, t, .04);
        if (!squeak) return;
        const chirp = ctx.createOscillator(), amp = ctx.createGain();
        const base = spec.hz * 2;
        chirp.frequency.setValueAtTime(base * .76, t);
        chirp.frequency.exponentialRampToValueAtTime(base * (1.54 + depth * .5), t + .065);
        chirp.frequency.exponentialRampToValueAtTime(base * 1.31, t + .136);
        amp.gain.setValueAtTime(.0001, t);
        amp.gain.exponentialRampToValueAtTime(.039 + .037 * depth, t + .022);
        amp.gain.exponentialRampToValueAtTime(.0001, t + .158);
        chirp.connect(amp).connect(out);
        start(chirp, t, .16);
      },
      sneeze() { puff(ctx.currentTime, out, 1920, .16, .28); },
    };
  });
  return {
    voices, spatial:false,
    style(index) { style=index; },
    chime(kind) { instruments.chime(kind,styles[style]); },
    backing(note) { instruments.backing(note,style); },
    groove:instruments.groove, bounce:instruments.bounce,
    hush:instruments.hush,
    dispose() {
      bus?.disconnect();
      for (const node of running) node.stop();
      running.clear();
    },
  };
}
