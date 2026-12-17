// Heartwood — procedural Web Audio sounds (no audio files, no network).
// 3D: when the wall gives us the SDK player's AudioListener, every sound plays
// from where it happens (a three.js PositionalAudio on a small pool of anchors
// in the game's stage), so a pour is heard at the bottle and a clink at the
// glass. The SDK's AudioSource only plays files, so the synth routes into
// PositionalAudio directly (same approach as Flumpkin Catch / Sand Carve).
// Without a listener everything falls back to the shared stereo synth (kit.js).
import { Group, PositionalAudio, Vector3 } from '@iwsdk/core';
import { audioOut, PENTA } from '../kit.js';

const EMITTERS = 6;

export function createPotionAudio({ parent = null, listener = null } = {}) {
  let out = null;
  let spatial = null;
  let pour = null;
  let beds = null;
  let listenAt = 0, wingsAt = 2, settleAt = 0, assistAt = 0;
  const grove=new Vector3();
  let songAt=7, song=0, hoverAt=0, rustleAt=0;
  let chordUntil = 0;
  let lastSwoosh = 0;
  let disposed = false;

  function getListener() {
    try { return typeof listener === 'function' ? listener() : listener; } catch { return null; }
  }

  function detach(e) {
    e.pa.disconnect();
    e.pa.gain.disconnect();
    e.anchor.removeFromParent();
  }

  function setup() {
    if (disposed) return null;
    if (out) return out;
    const L = parent ? getListener() : null;
    if (L?.context) {
      const emitters = [];
      try {
        const ctx = L.context;
        const noise = ctx.createBuffer(1, ctx.sampleRate*3, ctx.sampleRate);
        const data = noise.getChannelData(0);
        for (let i=0; i<data.length; i++) data[i]=Math.random()*2-1;
        for (let i=0; i<EMITTERS+3; i++) {
          const anchor = new Group(), bus = ctx.createGain();
          bus.gain.value = 1.45;
          const pa = new PositionalAudio(L);
          pa.setRefDistance(.6);
          pa.setRolloffFactor(1.2);
          pa.setNodeSource(bus);
          anchor.add(pa);
          parent.add(anchor);
          emitters.push({anchor,pa,bus,until:0});
        }
        // Keep the stream and both continuous beds out of the note pool.
        spatial=emitters;
        out={ctx,noise};
        return out;
      } catch {
        for (const e of emitters) detach(e);
      }
    }
    const k = audioOut();
    if (!k) return null;
    // Own the return to the shared stereo bus so Home can cut scheduled tails.
    const master=k.ctx.createGain();
    master.connect(k.master);
    out={ctx:k.ctx,noise:k.noise,master};
    return out;
  }

  function dest(pos, hold=.19) {
    const o=setup();
    if (!o) return null;
    if (o.ctx.state==='suspended') o.ctx.resume().catch(()=>{});
    if (!spatial) return o.master;
    const now=o.ctx.currentTime;
    // Never move a sustaining note. At full polyphony share the closest
    // speaker instead of pulling a glass chime across the listener's head.
    let best, distance=Infinity;
    for (let i=1; i<=EMITTERS; i++) {
      const e=spatial[i];
      if (e.until<=now) {
        best=e;
        if (pos) e.anchor.position.copy(pos);
        break;
      }
      const d=pos ? e.anchor.position.distanceToSquared(pos) : 0;
      if (d<distance) { distance=d; best=e; }
    }
    best.until=Math.max(best.until,now+hold);
    return best.bus;
  }

  function env(g, t, o) {
    const a = o.a ?? 0.005, d = o.d ?? 0.2, peak = o.peak ?? 0.2;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(Math.max(.0001,peak), t + a);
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
    src.start(t,Math.random()*out.noise.duration*.38);
    src.stop(env(g, t, o));
  }

  // A struck glass petal has a warm fundamental, a short inharmonic
  // partial and a quiet octave. The partial dies before the next attack.
  function chime(node, f, at, peak, decay) {
    tone({f,at,a:.007,d:decay,peak},node);
    tone({f:f*2.004,at,a:.004,d:decay*.54,peak:peak*.29},node);
    tone({f:f*3.14,at,a:.002,d:.105,peak:peak*.115},node);
  }

  function ensurePour() {
    if (pour) return pour;
    const o=setup();
    if (!o) return null;
    const {ctx}=o;
    const src=ctx.createBufferSource();
    src.buffer=o.noise;
    src.loop=true;
    const master=ctx.createGain();
    master.gain.value=0;
    master.connect(spatial ? spatial[0].bus : o.master);
    // The air column resonates below the patter at the surface. Narrow
    // both bands so a long fall doesn't open a full-band hiss.
    function band(hz,q,amount) {
      const f=ctx.createBiquadFilter(), g=ctx.createGain();
      f.type='bandpass';
      f.frequency.value=hz;
      f.Q.value=q;
      g.gain.value=amount;
      src.connect(f).connect(g).connect(master);
      return {hz:f.frequency,gain:g.gain};
    }
    const body=band(470,4.2,1), surface=band(1460,1.8,.2);
    src.start();
    pour={ctx,src,body,surface,master,active:false,next:0};
    return pour;
  }

  // A pair of distant bird calls. Each syllable arches and falls
  // independently, with a little breath at its attack and a faint overtone.
  function birdCall(node,answer,pitch) {
    if(!node) return;
    const phrase=answer ? [[0,1510,1970,1370,.19],[.23,1330,1610,1110,.26]] :
      [[0,1270,1750,1620,.21],[.28,1800,2070,1580,.098],[.405,1700,1860,1360,.15]];
    const ctx=node.context;
    for(const [at,start,crest,end,length] of phrase) {
      const time=ctx.currentTime+at;
      for(const ratio of [1,2.01]) {
        const osc=ctx.createOscillator(), gain=ctx.createGain();
        const hz=osc.frequency, scale=pitch*ratio;
        hz.setValueAtTime(scale*start,time);
        hz.exponentialRampToValueAtTime(scale*crest,time+length*.38);
        hz.exponentialRampToValueAtTime(scale*end,time+length);
        const peak=ratio===1 ? (answer ? .009 : .013) : .0011;
        gain.gain.setValueAtTime(0,time);
        gain.gain.linearRampToValueAtTime(peak,time+length*.23);
        gain.gain.linearRampToValueAtTime(.71*peak,time+length*.63);
        gain.gain.exponentialRampToValueAtTime(.00001,time+length);
        osc.connect(gain).connect(node);
        osc.start(time);
        osc.stop(time+length+.01);
      }
      noise({at,f:start*pitch,f2:crest*pitch,q:3.8,peak:.006,a:.02,d:length*.64},node);
    }
  }

  function background(o, index, x, y, z, frequency, rate) {
    const emitter = spatial?.[EMITTERS+index];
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

    ambience(magic, flights, hover) {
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
      const k = (1-.47*magic.harvestFocus.value)*(1-.8*magic.focus.value)*(1-.64*magic.celebrate.value)*(now<chordUntil ? .67 : 1);
      beds[0].level(k*(.006+.0015*Math.sin(.48*t)),510+95*Math.sin(.52*t),now);
      const front=magic.front.value, gust=Math.abs(front.y);
      const outer=w*.5+.53;
      const x=Math.max(-outer,Math.min(outer,front.x-.17*Math.sign(front.y)));
      const leaves=spatial?.[EMITTERS+2];
      const sweep=gust*Math.max(0,1-Math.abs(x-front.x)*.76);
      if(leaves) {
        grove.set(-.45*w,.39*h,.22);
        if(sweep>.01) grove.set(x,.41*h+.07*Math.cos(t*3),.48);
        leaves.anchor.position.lerp(grove,.34);
      }
      beds[1].level(k*(.001+.022*air+.022*sweep),1320+980*air+670*sweep,now);
      if (k<.72) return;
      if(magic.harvestFocus.value>.42 || magic.focus.value>.55) return;
      if(sweep>.26 && t>rustleAt && Math.abs(x)>.36) {
        rustleAt=t+.38+.12*Math.sin(t*11);
        const d=dest(grove.set(x,.32*h,.63),.29);
        noise({f:2030,f2:890,peak:.028*sweep,q:1.1,a:.039,d:.23},d);
        noise({f:3410,f2:1390,peak:.019*sweep,q:1.5,a:.028,d:.13,at:.083},d);
      }
      if(t>songAt && sweep<.24 && magic.growth.value>.35) {
        const answer=song%2===1, side=song%4===0 || song%4===3 ? -1 : 1;
        birdCall(dest(grove.set(side*(.49*w+.41),.37*h+.24,-.72),.61),
          answer,.95+.093*Math.sin(song*2.4));
        songAt=t+(answer ? 16.2+3.7*Math.cos(song*2) : 1.83);
        song++;
      }
      if(hover && t>hoverAt && magic.head.value.distanceTo(hover)<1.44) {
        hoverAt=t+4.7;
        const d=dest(hover,.38);
        // One short envelope per downstroke at the visible wing frequency.
        for(let i=0;i<5;i++) noise({at:i*2*Math.PI/91,f:920-i*42,f2:295,
          peak:.025*Math.sin((i+1)*Math.PI/6),a:.014,d:.052,q:1.6},d);
      }
      if (t>wingsAt) for(const f of flights) {
        if (f.size<.42 || f.position.z<.28) continue;
        if (f.alarm<.22 && magic.head.value.distanceTo(f.position)>.68) continue;
        wingsAt = t+2.8;
        const d = dest(f.position,.31);
        for(let j=0;j<3;j++) noise({f:1750,f2:800,a:.024,d:.058,peak:.017,at:.095*j},d);
        break;
      }
    },

    settle(pos) {
      if (out && out.ctx.currentTime<settleAt) return;
      const d=dest(pos,.18);
      if(!d) return;
      settleAt=d.context.currentTime+.32;
      tone({f:587,f2:880,a:.02,d:.31,peak:.012},d);
    },

    // Follow the *arriving* stream, including the delay of a high pour.
    updatePour(active, fill=0, flow=.4, height=0, pos=null, viscosity=0, flight=null) {
      const p=active ? ensurePour() : pour;
      if (!p || (!active && !p.active)) return;
      const now=p.ctx.currentTime, gain=p.master.gain;
      gain.cancelScheduledValues(now);
      if (!active) {
        p.active=false;
        gain.setTargetAtTime(0,now,.021);
        return;
      }
      if (pos && spatial) spatial[0].anchor.position.copy(pos);
      const column=(325+395*fill*fill)*(1-.21*viscosity);
      const fall=height*(1-.44*viscosity);
      p.body.hz.setTargetAtTime(column*1.31,now,.045);
      p.surface.hz.setTargetAtTime(1190+530*fill+850*fall,now,.04);
      p.surface.gain.setTargetAtTime((.17+.17*fall)*(1-.42*viscosity),now,.032);
      gain.setTargetAtTime(.074+.105*flow+.023*fall,now,.019);
      // XR may suspend with no final inactive frame.
      gain.setTargetAtTime(0,now+.16,.035);
      // Phase comes from the same history as the landing ripples. Tiny
      // irregular air pockets between surges keep a trickle audible.
      if (now>=p.next || (flight?.surge && now>=p.next-.026)) {
        const surge=flight?.surge;
        const f=column*(surge ? .76 : 1.04+.82*Math.random());
        const peak=(.018+.024*flow+.012*fall)*(surge ? 1.16 : .78);
        const bus=spatial ? spatial[0].bus : out.master;
        tone({f,f2:f*(1.36+.33*Math.random()),a:.003,d:.075+.04*viscosity,peak},bus);
        tone({f:f*1.8,f2:f*2.32,at:.009,a:.002,d:.044,peak:peak*.39},bus);
        p.next=now+(.047+.045*Math.random())*(1+.42*viscosity-.22*flow);
      }
      p.active=true;
    },

    glug(pos, fill, viscosity=0) {
      const d=dest(pos);
      const f=(235-92*fill)*(1-.21*viscosity)*(.94+.12*Math.random());
      tone({f,f2:f*1.72,a:.008,d:.135,peak:.065},d);
      tone({f:f*1.85,f2:f*2.3,at:.014,a:.006,d:.073,peak:.022},d);
      noise({f:440,f2:780,q:2.4,a:.008,d:.069,peak:.063},d);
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

    clink(pitch = 1.0, volume = 0.07, pos = null, fill = 0) {
      const d = dest(pos,.33);
      const f=1460*pitch*(1-.22*fill);
      const ring=.31-.13*fill;
      tone({f,a:.002,d:ring,peak:volume*.66},d);
      tone({f:f*1.67,a:.001,d:ring*.61,peak:volume*.27},d);
      noise({f:1170,f2:660,a:.002,d:.048,peak:.032},d);
    },

    slosh(intensity, nowSec, pos = null) {
      if (nowSec - lastSwoosh < 0.18) return;
      lastSwoosh = nowSec;
      const k = Math.min(1, intensity);
      noise({ type: 'bandpass', f: 320 + k * 240, f2: 520 + k * 340, q: 2.2, a: 0.02, d: 0.16, peak: 0.035 * k }, dest(pos));
    },

    assistSnap(pos = null) {
      if (out && out.ctx.currentTime<assistAt) return;
      const d=dest(pos);
      if (!d) return;
      assistAt=d.context.currentTime+.32;
      tone({f:660,f2:784,a:.006,d:.079,peak:.019},d);
    },

    corkAndChord(motif, pos = null) {
      const d=dest(pos,1.15);
      if(!d) return;
      const now=d.context.currentTime;
      // Simultaneous seals share one melody. Keep the other corks audible
      // without stacking six identical attacks or six competing tunes.
      const solo=now>=chordUntil;
      const gain=solo ? 1 : .26;
      tone({f:205,f2:465,a:.004,d:.103,peak:.094*gain},d);
      noise({f:1330,f2:530,q:1.7,a:.004,d:.097,peak:.105*gain},d);
      if(!solo) return;
      chordUntil=now+.44;
      motif.forEach((step,k)=>chime(d,PENTA[step]*.5,.075+k*.106,.071-.006*k,.69));
    },

    courierCall(pos,step) {
      const d=dest(pos,.72);
      // A soft answer from the opposite arch, then two wing strokes.
      chime(d,PENTA[step]*.5,0,.026,.55);
      for(const at of [.34,.53]) noise({f:1710,f2:730,q:1.35,peak:.016,a:.046,d:.13,at},d);
    },

    bellflower(pos, step) {
      chime(dest(pos,.72),PENTA[step],0,.026,.69);
    },

    // A hidden layer shows its colour
    reveal(pos = null) {
      const d = dest(pos,.42);
      [0, 4, 7].forEach((step, k) => tone({ type: 'sine', f: PENTA[step % PENTA.length], at: k * 0.05, a: 0.004, d: 0.3, peak: 0.05 }, d));
      noise({ type: 'highpass', f: 4000, a: 0.01, d: 0.25, peak: 0.02 }, d);
    },

    finaleNote(i, pos) {
      const step=[0,2,3,4,5,7,8,9][i];
      chime(dest(pos,.57),PENTA[step]*.5,0,.051,.56);
    },

    blossom(pos, milestone) {
      const d=dest(pos,milestone ? 2 : 1.55);
      // A low open fifth under the bloom. Leave a beat for the wings.
      for (const step of [0,3]) {
        const f=PENTA[step]*.25;
        tone({f,a:.098,d:1.4,peak:.031},d);
        tone({f:f*2.008,a:.21,d:1.3,peak:.016},d);
      }
      const melody=milestone ? [2,4,5,7,9,8,7,5] : [2,3,5,7];
      melody.forEach((step,i)=>chime(d,PENTA[step]*.5,.055+i*.115+(i>=4 ? .20 : 0),.055,.84));
      noise({f:810,f2:2110,q:1.4,a:.21,d:.84,peak:.026},d);
      if(milestone) {
        // Let the highest petals hang in the air and resolve down to the roots.
        tone({f:524,at:.91,a:.17,d:.9,peak:.024},d);
        tone({f:783,at:1.01,a:.21,d:.74,peak:.019},d);
      }
    },

    drink(pos) {
      const d=dest(pos,.87);
      noise({f:1250,f2:490,q:1.7,a:.21,d:1.57,peak:.043},d);
      for(let i=0;i<5;i++) tone({f:320+i*61,f2:430+i*84,at:i*.314,a:.021,d:.22,peak:.027},d);
      tone({f:126,f2:159,a:.23,d:1.69,peak:.035},d);
    },
    arrive(pos,step) {
      const d=dest(pos,.96);
      chime(d,PENTA[step],0,.048,.73);
      chime(d,PENTA[step]*1.5,.126,.03,.66);
    },

    // The tree drinks a potion: a deep swell, the wood creaking as it
    // swells, a rush of leaves as the growth bursts out, and a bright
    // shimmer high in the canopy. strength 0..1.
    treeSurge(pos, canopy, strength=1) {
      const d=dest(pos,3.2);
      const k=Math.max(.2,Math.min(1,strength));
      tone({f:52,f2:78,a:.55,d:2.6,peak:.085*k},d);
      tone({type:'triangle',f:104,f2:157,a:.45,d:2.1,peak:.026*k},d);
      for(let i=0;i<4;i++) {
        const f=380-i*47+Math.random()*60;
        noise({type:'bandpass',q:16,f,f2:f*.62,at:.08+i*.21+Math.random()*.06,a:.035,d:.21+.08*i,peak:.05*k},d);
      }
      noise({type:'bandpass',q:.8,f:2600,f2:6200,at:.45,a:.55,d:1.5,peak:.045*k},d);
      const up=dest(canopy ?? pos,2.4);
      for(let i=0;i<4;i++) chime(up,PENTA[(i*2+1)%PENTA.length]*2,.9+i*.17,.016*k,.9);
      noise({type:'highpass',q:.6,f:5200,f2:7400,at:1,a:.4,d:1.2,peak:.022*k},up);
    },

    dispose() {
      if (disposed) return;
      disposed=true;
      if (beds) for(const bed of beds) bed.stop();
      if (pour) {
        pour.src.stop();
        pour.master.disconnect();
      }
      if (spatial) for (const e of spatial) detach(e);
      out?.master?.disconnect();
      spatial=out=beds=pour=null;
    },
  };
}
