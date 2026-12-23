import { PositionalAudio } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import { clamp, GUTTER } from './layout.js';

// The SDK AudioSource is file-backed. Use the SDK listener with small synth
// buses instead. All loops are continuous, only one-shot transients expire.
export function fairground(listener,deck,herd) {
  const ear=listener?.(), fallback=ear?null:audioOut(), ctx=ear?.context || fallback?.ctx;
  if(!ctx) return null;
  const outputs=[], sources=new Set();
  const noise=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate);
  const data=noise.getChannelData(0);
  for(let i=0;i<data.length;i++) data[i]=2*Math.random()-1;
  function bus(parent,x,y,z) {
    const gain=ctx.createGain();
    const speaker=ear?new PositionalAudio(ear):null;
    if(speaker) {
      speaker.panner.panningModel='equalpower';
      speaker.setRefDistance(.82); speaker.setRolloffFactor(.8);
      speaker.setNodeSource(gain);
      speaker.position.set(x,y,z); parent.add(speaker);
    } else gain.connect(fallback.master);
    outputs.push({gain,speaker});
    return gain;
  }
  const race=herd.models.map(m=>bus(m.goat.model,0,.52,0));
  const lane=bus(deck,0,.048,-.33), roller=outputs.at(-1).speaker;
  const trough=bus(deck,GUTTER,0,-.16), valley=bus(herd.models[4].root,-2,1,-3);
  function voice(out,hz,to,peak,life,delay=0,kind='sine') {
    if(sources.size>=42) return;
    const t=ctx.currentTime+delay, amp=ctx.createGain();
    const hiss=kind==='noise';
    const src=hiss?ctx.createBufferSource():ctx.createOscillator();
    const node=hiss?ctx.createBiquadFilter():src;
    if(hiss) {
      src.buffer=noise; src.loop=true;
      node.type='bandpass'; node.Q.value=.95; src.connect(node);
    } else src.type=kind;
    node.frequency.setValueAtTime(hz,t);
    amp.gain.setValueAtTime(.00001,t);
    amp.gain.exponentialRampToValueAtTime(peak,t+(life?.005:.35));
    if(life) {
      amp.gain.exponentialRampToValueAtTime(.00001,t+life);
      node.frequency.exponentialRampToValueAtTime(to,t+life*.76);
    }
    node.connect(amp); amp.connect(out);
    sources.add(src);
    src.onended=()=>{ sources.delete(src); src.disconnect(); node.disconnect(); amp.disconnect(); };
    src.start(t);
    if(life) src.stop(t+life+.012);
    return {amp:amp.gain, pitch:node.frequency};
  }
  const pipes=[392,494,587,659,784];
  let distant=7.5;
  const wind=voice(valley,385,0,.027,0,0,'noise');
  voice(valley,2237,0,.011,0,0,'noise');
  const roll=voice(lane,244,0,.00001,0,0,'noise');
  const rumble=voice(lane,83,0,.00001,0,0,'triangle');
  function tap(out,f,level,d=0) {
    const hz=f*(.94+Math.random()*.12);
    voice(out,hz,hz*.45,level,.129,d,'triangle');
    voice(out,hz*5,hz*2,level*.91,.068,d,'noise');
  }
  function bell(out,hz,k,d=0) {
    voice(out,hz,hz*.997,k,.66,d);
    voice(out,hz*2.16,hz*2.14,k*.39,.295,d);
    voice(out,hz*3.72,hz*3.71,k*.13,.211,d);
  }
  let nextBleat=5+Math.random()*7, nextHoof=0;
  function bleat(i) {
    const f=315+i*38;
    for(let j=0;j<3;j++) {
      voice(race[i],f*(1+j*.05),f*(j===2?.72:1.27),.025,.263,j*.094,'triangle');
      voice(race[i],f*2,f*2.41,.008,.205,j*.094);
    }
  }
  return {
    alley(kind,b,value) {
      if(kind==='hit') {
        tap(lane,232,.135);
        if(value>0) bell(lane,value===1?659:880,.064,.055);
        if(value===2) {bell(lane,1109,.053,.128); bell(lane,1318,.05,.201);}
      } else if(kind==='rail'||kind==='bounce') tap(lane,340,.085*clamp(value,.25,1));
      else if(kind==='rim') {tap(lane,570,.056); tap(lane,488,.029,.047);}
      else if(kind==='drain') tap(trough,132,.064);
      else if(kind==='return') {
        voice(trough,345,153,.044,.57,0,'noise');
        tap(trough,317,.05); tap(trough,267,.024,.128);
      }
      else if(kind==='rack'||kind==='cup') tap(trough,kind==='cup'?369:235,.053);
    },
    track(kind,id,k) {
      if(kind==='finish') {
        bell(race[id],785,.107); bell(race[id],1175,.085,.16); bell(race[id],1568,.058,.32);
        bleat(id);
        // One, two or three bright chimes accompany the prize flying out.
        for(let j=0;j<4-k;j++) bell(lane,988*1.26**j,.044,.62+j*.129);
      } else if(kind==='bound' && (k===2 || (id===0 && k===1))) {
        bell(race[id],1046+id*53,id?.017:.035);
      } else if(kind==='hoof' && ctx.currentTime>nextHoof) {
        tap(race[id],235+id*17,id?.023:.05);
        nextHoof=ctx.currentTime+.06;
      } else if(kind==='trip') tap(race[id],123,.025);
      else if(kind==='start') {
        bell(lane,523,.048); bell(race[0],784,.058,.105);
      } else if(kind==='bell') {
        bell(lane,659,.082); bell(lane,523,.06,.15);
      }
    },
    update(t,sim) {
      let speed=0;
      for(let i=0;i<sim.balls.length;i++) {
        const b=sim.balls[i];
        if(b.mode!=='roll' && b.mode!=='push') continue;
        const v=b.mode==='push'?.11:Math.hypot(b.vx,b.vs);
        if(v>speed) { speed=v; roller?.position.set(b.x,b.y,-b.s); }
      }
      const now=ctx.currentTime;
      roll.pitch.setTargetAtTime(127+speed*323,now,.05);
      roll.amp.setTargetAtTime(clamp(speed)*(.066+.012*Math.sin(t*67)),now,.034);
      rumble.pitch.setTargetAtTime(53+speed*32,now,.04);
      rumble.amp.setTargetAtTime(clamp(speed)*.013,now,.062);
      wind.pitch.setTargetAtTime(415+95*Math.sin(t*.77),now,.5);
      if(t>distant) {
        const first=Math.floor(Math.random()*3);
        for(let i=0;i<3;i++) {
          const note=pipes[first+i];
          voice(valley,note*.992,note,.012,.59,i*.227,'triangle');
          voice(valley,note*1.49,note*1.498,.007,.38,i*.227);
        }
        distant=t+14+Math.random()*6;
      }
      if(t>nextBleat) {
        const i=Math.floor(Math.random()*5);
        bleat(i); bell(race[i],1193,.017,.4);
        nextBleat=t+10+Math.random()*13;
      }
    },
    dispose() {
      for(const src of sources) { src.stop(); src.disconnect(); }
      sources.clear();
      for(const {gain,speaker} of outputs) {
        if(speaker) {speaker.disconnect(); speaker.removeFromParent(); speaker.gain.disconnect();}
        gain.disconnect();
      }
    },
  };
}
