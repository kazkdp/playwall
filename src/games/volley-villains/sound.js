import { audioOut } from '../kit.js';

// Voices are allocated on events only. The short delay feeds just the pan.
export function sound() {
  let ctx, bus, noise, echo, feedback, sizzle;
  const voices=new Set();
  function start() {
    const out=audioOut();
    if (!out) return;
    ctx=out.ctx; noise=out.noise;
    bus=ctx.createGain();bus.connect(out.master);
    echo=ctx.createDelay(.15);echo.delayTime.value=.084;
    feedback=ctx.createGain();feedback.gain.value=.29;
    echo.connect(feedback); feedback.connect(echo);feedback.connect(bus);
  }
  function note(f,to,peak,d,type='sine',at=0,ring=false) {
    const t=ctx.currentTime+at,g=ctx.createGain(),hiss=type==='noise';
    const source=hiss?ctx.createBufferSource():ctx.createOscillator();
    const filter=hiss?ctx.createBiquadFilter():null;
    if (hiss) {
      source.buffer=noise;filter.type='bandpass';source.connect(filter).connect(g);
    } else { source.type=type;source.connect(g); }
    const pitch=(filter||source).frequency;
    pitch.setValueAtTime(f,t);pitch.exponentialRampToValueAtTime(to,t+d);
    g.gain.setValueAtTime(.0001,t);g.gain.exponentialRampToValueAtTime(peak,t+.007);
    g.gain.exponentialRampToValueAtTime(.0001,t+d);
    g.connect(bus);
    if(ring)g.connect(echo);
    voices.add(source);
    source.onended=()=>{voices.delete(source);source.disconnect();filter?.disconnect();g.disconnect();};
    source.start(t);source.stop(t+d+.01);
  }
  function play(kind,value) {
    if(!ctx) return;
    switch(kind) {
      case 'warn':
        if(value==='fire') {
          note(3100,7800,.27,.97,'noise');note(74,182,.124,.83,'triangle');
          note(4800,1700,.18,.66,'noise',.35);
        } else if(value==='melon') {
          note(430,1150,.143,.144,'triangle');note(1070,337,.14,.25,'triangle',.127);
        } else note(227,573,.118,.42);
        break;
      case 'throw': note(910,143,.138,.34,'noise');note(187,55,.14,.15);break;
      case 'bong':
        for(const ratio of [1,1.58,2.76,4.1,6.38]) {
          const f=237*ratio*1.13**value;
          note(f,f*.978,.23/ratio,.89,'sine',0,true);
        }
        note(8200,2100,.29,.091,'noise');break;
      case 'slap': case 'hit': case 'bat': {
        const f=(kind==='bat'?555:430)*1.18**value;
        note(145,56,.26,.129);note(3300,642,.146,.128,'noise');
        note(f*1.4,f,.162,.257,'triangle'); break;
      }
      case 'wood':case 'hat':case 'win':
        if (kind==='win') sizzle?.stop();
        note(186,47,.3,.42,'triangle'); note(1520,89,.3,.45,'noise');
        for(let i=0;i<(kind==='win'?9:4);i++)note(323*1.15**i,447*1.15**i,.118,.36,'sine',i*.074);
        break;
      case 'dodge':note(620,5220,.22,.3,'noise');note(1204,1882,.103,.26,'sine',.09);break;
      case 'bonk':
        note(297,51,.18,.22,'triangle');
        for(let i=0;i<3;i++)note(277-i*27,132,.129,.182,'triangle',.13+.147*i);
        break;
      case 'splat':note(2000,115,.24,.3,'noise');note(375,57,.2,.27);break;
      case 'pop': {
        note(6200,340,.239,.48,'noise');note(319,1591,.182,.16);
        const source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gain=ctx.createGain();
        source.buffer=noise;source.loop=true;filter.type='highpass';filter.frequency.value=5500;
        gain.gain.value=.021;source.connect(filter).connect(gain).connect(bus);
        voices.add(source);sizzle=source;
        source.onended=()=>{
          if(sizzle===source)sizzle=null;
          voices.delete(source);source.disconnect();filter.disconnect();gain.disconnect();
        };
        source.start();source.stop(ctx.currentTime+12);break;
      }
      case 'bubble':case 'rematch':note(493,944,.12,.3);note(914,1310,.1,.2,'sine',.13);
    }
  }
  function dispose() {
    for(const v of voices) { v.stop();v.disconnect(); }
    voices.clear();echo?.disconnect();feedback?.disconnect();bus?.disconnect();
    ctx=bus=noise=feedback=echo=sizzle=null;
  }
  return {start,play,dispose};
}
