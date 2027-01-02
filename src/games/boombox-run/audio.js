import { Quaternion, Vector3 } from '@iwsdk/core';
import { audioOut } from '../kit.js';
import guide from './assets/bop.ogg?url';
import freezeUrl from './assets/freeze.ogg?url';
import song from './assets/ocean-commotion.ogg?url';
import water from './assets/water.ogg?url';
import { calls, fish, tempo, clamp, canSpeak } from './chart.js';
import { effects } from './scenes.js';
import { pops } from './groove.js';
import { transport } from './transport.js';

// Two seconds per line. Measure a 50 Hz mouth envelope once so even the
// little pauses in a line are visible on the face. Slot four is unused.
const slots=[null,null,null,null,null,'swim','both','pop','alert',
  'left','right','done','five','phew','giggle','pair','splash','laugh'];
function envelope(buffer){
  const samples=buffer.getChannelData(0),n=Math.round(buffer.sampleRate/50);
  const out=new Float32Array(Math.ceil(samples.length/n));
  for(let i=0;i<out.length;i++){
    let energy=0;
    for(let j=i*n;j<Math.min(samples.length,(i+1)*n);j++)energy+=samples[j]**2;
    out[i]=clamp(Math.sqrt(energy/n)*4.8);
  }
  return out;
}

// Linear gain envelope in song seconds. On an XR resume or preview seek,
// begin at the interpolated level, even halfway through a fade.
function automate(param,points,now,offset){
  let i=1;
  while(i<points.length&&points[i][0]<=offset)i++;
  const [t,g]=points[i-1];
  if(i===points.length){param.setValueAtTime(g,now);return;}
  const [next,value]=points[i];
  param.setValueAtTime(g+(value-g)*(offset-t)/(next-t),now);
  for(;i<points.length;i++){
    const [time,level]=points[i];
    param.linearRampToValueAtTime(level,now+(time-offset));
  }
}

const quiet=tempo.seconds(322);
const sceneLevels=[[0,1],[quiet-.24,1],[quiet-.08,.16],[quiet+.88,.16],[quiet+1.13,1]];
// Freeze already lowers the whole scene. Keep the other calls clear of
// the backing without lowering touch sounds, fish or Bop himself.
const full=.75,under=.40;
const songLevels=[[0,full]];
for(const e of calls){
  // Lower the music as the whale arrives. Let the breath and sneeze
  // carry the pause, then bring the track back before the vocal answer.
  if(e.voice==='freeze'){
    songLevels.push([156,full],[159,.21],[160.75,.12],[167,.12],[170,.24],[171.25,full]);
    continue;
  }
  const line=tempo.seconds(e.start),end=line+e.duration;
  songLevels.push([line-.10,full],[line,under],[end-.25,under],[end,full]);
}

export function music(head,parent,plan){
  const {ctx,master}=audioOut(), clock=transport(ctx,plan);
  const notes=pops(ctx),bands=new Float32Array(5);
  const bus=ctx.createGain(),analyser=ctx.createAnalyser();
  analyser.fftSize=2048;analyser.smoothingTimeConstant=.18;
  analyser.minDecibels=-85;analyser.maxDecibels=-9;
  const bins=new Uint8Array(analyser.frequencyBinCount);
  const edges=[35,98,206,510,1450,5800].map(f=>Math.max(1,Math.round(f*analyser.fftSize/ctx.sampleRate)));
  bus.connect(master);
  const lanes=[-.6,0,.6].map(value=>{
    const out=ctx.createStereoPanner();out.pan.value=value;out.connect(bus);return out;
  });
  const plops=[10.15,10.50,10.76,11.12];
  const active=new Set(),abort=new AbortController();
  let freeze,freezeMouth,burst=0,lastPop=-10,speech,track,foley,mouth,dead=false,spokenAt=-10,spokenSlot=0;
  async function decode(url){
    try{
      const response=await fetch(url,{signal:abort.signal});
      if(!response.ok)throw Error(String(response.status));
      return await ctx.decodeAudioData(await response.arrayBuffer());
    }catch(e){if(!dead)console.warn('Ocean audio unavailable',url,e);}
  }
  const ready=Promise.all([decode(song),decode(guide),decode(water),decode(freezeUrl)]).then(data=>{
    if(dead)return;
    [track,speech,foley,freeze]=data;
    if(freeze)freezeMouth=envelope(freeze);

    if(speech)mouth=envelope(speech);
  });

  // The rush follows the centre of the fish beyond the shoulder. Use a
  // head-relative HRTF panner on the same AudioContext as the game bus.
  const wash=ctx.createPanner(),source=new Vector3(),listener=new Vector3(),inverse=new Quaternion();
  wash.panningModel='HRTF';wash.refDistance=1.05;wash.connect(bus);
  const lanes3D=Array.from({length:3},()=>{
    const node=ctx.createPanner();
    node.panningModel='HRTF';node.refDistance=1;node.connect(bus);
    return node;
  });
  const palm=ctx.createPanner();
  palm.panningModel='HRTF';palm.refDistance=.42;palm.connect(bus);
  // A short, dry noise transient with a softer second bounce. No downloaded
  // sample, and no automatic gain increase for hitting harder.
  const clap=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.102),ctx.sampleRate);
  const data=clap.getChannelData(0);
  let last=0;
  for(let i=0;i<data.length;i++){
    const t=i/ctx.sampleRate;
    last=.54*last+.46*(Math.random()*2-1);
    data[i]=last*(Math.exp(-t*64)+.44*Math.exp(-Math.abs(t-.016)*158));
  }
  // One short filtered breath, also used at a higher pitch for the sneeze.
  const breath=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*2.35),ctx.sampleRate);
  const air=breath.getChannelData(0);
  let rumble=0;
  for(let i=0;i<air.length;i++){
    const t=i/air.length;
    rumble+=.031*(Math.random()*2-1-rumble);
    air[i]=(rumble+.033*Math.sin(t*2.35*6.28*(77-24*t)))*Math.sin(Math.PI*t)**2;
  }
  function locate(node,p){
    if(!head)return;
    head.getWorldPosition(listener);head.getWorldQuaternion(inverse);
    source.copy(p).applyMatrix4(parent.matrixWorld).sub(listener).applyQuaternion(inverse.invert());
    for(const axis of ['X','Y','Z']){
      const param=node['position'+axis],v=source[axis.toLowerCase()];
      if(node===palm)param.setValueAtTime(v,ctx.currentTime);
      else param.setTargetAtTime(v,ctx.currentTime,.02);
    }
  }
  function play(buffer,at,offset,duration,gain=1,out=bus,analyse=false,rate=1){
    if(!buffer||dead||duration<=0)return;
    const node=ctx.createBufferSource(),g=ctx.createGain();
    node.buffer=buffer;node.playbackRate.value=rate;node.connect(g);g.connect(out);g.gain.value=gain;
    // Meter before ducking. Only the backing drives the speaker cones.
    if(analyse)node.connect(analyser);
    active.add(node);
    node.onended=()=>{active.delete(node);node.disconnect();g.disconnect();};
    node.start(at,offset,duration);
    return g.gain;
  }
  function silence(){
    for(const node of active){node.stop();node.disconnect();}
    bus.gain.cancelScheduledValues(ctx.currentTime);bus.gain.value=1;
    active.clear();lastPop=spokenAt=-10;bands.fill(0);
  }
  function say(key){
    if(!speech)return;
    if(clock.playing){
      if(!canSpeak(clock.beat,2))return;
      for(const cue of calls){
        const dt=tempo.seconds(cue.start)-clock.seconds;
        if(dt<2&&dt>-cue.duration)return;
      }
    }
    spokenAt=ctx.currentTime;spokenSlot=slots.indexOf(key);
    const gain=play(speech,spokenAt,spokenSlot*2,key==='five'?.64:2,.85);
    if(key==='five')gain.setValueAtTime(.85,spokenAt+.61).linearRampToValueAtTime(0,spokenAt+.639);
  }
  function schedule(){
    const start=clock.origin,now=ctx.currentTime,offset=now-start;
    function cue(buffer,beat,from,length,volume,out,rate=1){
      const at=start+tempo.seconds(beat),cut=Math.max(0,now-at)*rate;
      play(buffer,Math.max(at,now),from+cut,length-cut,volume,out,false,rate);
    }
    // Keep the consonants clear even on resume inside the freeze window.
    bus.gain.cancelScheduledValues(now);
    automate(bus.gain,sceneLevels,now,offset);
    for(const scene of plan.scenes){
      for(const [beat,from,length,volume] of effects[scene.name]??[])
        cue(foley,scene.beat+beat,from,length,volume,scene.name==='whale'||scene.name==='shark'?wash:bus);
    }
    cue(breath,318,0,2.35,.73,wash);
    cue(breath,325,0,2.35,.51,wash,.78);
    cue(breath,337,.15,1.97,.74,wash,1.64);
    cue(breath,340,.87,1.44,.89,wash,2.73);
    cue(clap,304,0,.102,.58,wash,.48);
    // Low continuous water bed. Resume at the same sample after an overlay.
    if(foley&&offset<plan.duration){
      const node=ctx.createBufferSource(),gain=ctx.createGain();
      node.buffer=foley;node.loop=true;node.loopEnd=4.7;
      node.connect(gain);gain.gain.value=.085;gain.connect(bus);
      node.onended=()=>{active.delete(node);node.disconnect();gain.disconnect();};
      active.add(node);node.start(now,offset%4.7);node.stop(start+plan.duration);
    }
    for(const e of calls){
      if(e.voice==='freeze')cue(freeze,e.start,0,e.duration,.92,master);
      else cue(speech,e.start,slots.indexOf(e.voice)*2+e.trim,e.duration,.85,bus);
    }
    for(const f of fish){
      const at=start+tempo.seconds(f.arrival)-2.5,cut=Math.max(0,now-at);
      play(foley,Math.max(now,at),cut,4.65-cut,.46,lanes3D[f.channel]);
    }
    // Start the master once, on the same sample timeline as the voices.
    const gain=play(track,now,offset,plan.duration-offset,full,bus,true);
    if(gain)automate(gain,songLevels,now,offset);
  }
  return {
    ready,clock,say,bands,
    wake(){if(ctx.state==='suspended')ctx.resume().catch(()=>{});},
    start(){if(dead)return;silence();clock.start(plan.start);schedule();},
    seek(seconds){silence();clock.seek(seconds);if(clock.playing)schedule();},
    pause(){if(clock.pause())silence();},
    resume(){if(clock.resume())schedule();},
    finish(){silence();clock.finish();},
    pop(note,side=0){
      const now=ctx.currentTime,out=lanes[side+1];
      burst=burst*Math.exp(-10*(now-lastPop))+1;lastPop=now;
      const gain=.78/burst;
      // Transient, water, then a bell tail. Play at touch time, even off beat.
      play(foley,now,plops[note%4],.19,.82*gain,out);
      play(notes[note],now,0,.6,.91*gain,out);
      play(notes[(note+2)%6],now+.082,0,.47,.27*gain,out);
      if(note===7&&burst<1.6){
        play(notes[2],now+.06,0,.6,.36);
        play(notes[4],now+.12,0,.6,.32);
        play(foley,now,10,.92,.36);
      }
    },
    cleared(side){play(foley,ctx.currentTime,11.12,.41,.63,lanes[1-side]);},
    glint(mask){play(foley,ctx.currentTime,10.15,.32,.26,lanes[mask===3?1:mask===2?2:0]);},
    splash(mask){play(foley,ctx.currentTime,mask===2?7.68:5.06,1.02,mask===3?.49:.38,lanes[mask===3?1:mask===2?2:0]);},
    flourish(){
      for(let j=0;j<3;j++)play(notes[3+j],ctx.currentTime+.08*(j+1),0,.42,.21,lanes[0]);
    },
    slap(p){
      locate(palm,p);
      const now=ctx.currentTime;
      play(clap,now,0,.102,.84,palm);
      play(foley,now,10.15,.18,.46,palm);
      play(notes[0],now+.059,0,.39,.43,palm);
      play(notes[2],now+.146,0,.44,.37,palm);
    },
    wash(p,channel){locate(lanes3D[channel]??wash,p);},
    get talking(){

      let elapsed=ctx.currentTime-spokenAt,slot=spokenSlot;
      if(clock.playing){
        for(const e of calls){
          const t=clock.seconds-tempo.seconds(e.start);
          if(t>=0&&t<e.duration){
            if(e.voice==='freeze')return freezeMouth?.[Math.floor(t*50)]??0;
            elapsed=t+e.trim;slot=slots.indexOf(e.voice);break;
          }
        }
      }
      return mouth&&elapsed>=0&&elapsed<(slot===12?.64:2)?mouth[slot*100+Math.floor(elapsed*50)]||0:0;
    },
    pulse(dt){
      if(!clock.playing||ctx.state!=='running')return 0;
      analyser.getByteFrequencyData(bins);
      const beat=clock.beat,quiet=beat>312&&beat<340;
      for(let k=0;k<5;k++){
        let peak=0;
        for(let i=edges[k];i<edges[k+1];i++)peak=Math.max(peak,bins[i]);
        const meter=clamp((peak-146+9*k)/59);
        const tick=quiet?0:.36*Math.exp(-5*((beat+.93*k)%1));
        const level=Math.max(meter,tick);
        bands[k]=Math.max(level,bands[k]*Math.exp(-dt*(12-k)));
      }
      return Math.max(bands[0],bands[1]*.63);
    },
    dispose(){
      dead=true;abort.abort();silence();clock.finish();
      analyser.disconnect();bus.disconnect();speech=track=foley=mouth=null;
      for(const lane of lanes)lane.disconnect();
      palm.disconnect();wash.disconnect();freeze=freezeMouth=null;
      for(const node of lanes3D)node.disconnect();
    },
  };
}
