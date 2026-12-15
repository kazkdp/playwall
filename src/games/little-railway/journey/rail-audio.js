import {Matrix4,Vector3,MathUtils} from 'three';
import {emerald,bramble,sunset,poweredBase} from './fleet.js';

const {clamp,smoothstep:ease}=MathUtils;

// Bake each short impact once. The initial metal tap is common to all
// rails. The much longer resonance belongs to the deck beneath them.
function impact(ctx,noise,base,decay){
 const sample=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*.19),ctx.sampleRate);
 const out=sample.getChannelData(0);
 for(let i=0;i<out.length;i++){
   const t=i/ctx.sampleRate,a=t*2*Math.PI*base;
   const tap=noise[i]*Math.exp(-t*270)+.23*Math.sin(6.27*a)*Math.exp(-t*125);
   const body=(.69*Math.sin(a)+.27*Math.sin(2.37*a)+.13*Math.sin(4.03*a))*Math.exp(-t*decay);
   out[i]=(tap+body)*Math.min(1,t*2400)*Math.min(1,(out.length-i)/180);
 }
 return sample;
}

function surface(path,s){
 if(s>path.room)return 0;
 const {bridge,bays,span}=path.spec;
 if(bridge&&Math.abs(s-path.centre)<bays*span*.5)return bridge==='suspension'?2:1;
 for(const centre of path.spans)if(Math.abs(s-centre)<.245)return 1;
 return 0;
}

// IWSDK AudioSource takes file paths. These wheel impulses, continuous
// motor and steam envelopes need the wall mixer's clock and master gain.
// Transform the cars into head space without touching the shared listener.
export function railAudio(output,root,head){
 if(!output||!head||!output.ctx.createStereoPanner)return;
 const {ctx,master,noise}=output;
 const active=new Set(),ears=new Matrix4(),point=new Vector3();
 const samples=[[287,58],[159,31],[438,26]].map(([f,d])=>impact(ctx,noise.getChannelData(0),f,d));
 function bus(){
   const gain=ctx.createGain(),pan=ctx.createStereoPanner(),filter=ctx.createBiquadFilter();
   filter.Q.value=.35;
   gain.connect(filter).connect(pan).connect(master);
   return {gain,pan,filter,prev:NaN,range:0,shift:1};
 }
 const buses=Array.from({length:4},bus);
 const engine=buses[0];
 // Separate timber and rail contacts so their short tails can overlap
 // across the room. Reuse the wheel samples and head-space transform.
 const tools={wood:bus(),steel:bus(),lock:bus()};
 function fitting(p,kind,key){
   if(ctx.state!=='running')return;
   const b=tools[kind],now=ctx.currentTime;
   point.copy(p).applyMatrix4(ears);
   const range=point.length();
   b.pan.pan.setTargetAtTime(.91*point.x/Math.max(.36,range),now,.009);
   b.gain.gain.setTargetAtTime(1/(1+.55*range*range),now,.01);
   b.filter.frequency.value=kind==='wood'?2500:8000;
   const rate=1+.041*Math.sin(key*8.1);
   if(kind==='wood')strike(b,samples[0],rate,.085,0);
   else if(kind==='steel')strike(b,samples[2],2.64*rate,.049,0);
   else{
     strike(b,samples[1],.84,.128,0);
     strike(b,samples[2],2.39,.066,.047);
   }
 }
 const room=ctx.createDelay(.4),echo=ctx.createGain(),echoFilter=ctx.createBiquadFilter();
 room.delayTime.value=.285;echo.gain.value=.105;echoFilter.frequency.value=1170;
 room.connect(echoFilter).connect(echo).connect(engine.gain);
 const hum=ctx.createOscillator(),drive=ctx.createGain();
 const rolling=ctx.createBufferSource(),rumble=ctx.createBiquadFilter(),bed=ctx.createGain();
 drive.gain.value=bed.gain.value=0;
 hum.type='triangle';hum.connect(drive).connect(engine.gain);
 rolling.buffer=noise;rolling.loop=true;rumble.type='lowpass';rumble.Q.value=1;
 rolling.connect(rumble).connect(bed).connect(engine.gain);
 hum.start();rolling.start();
 function start(source,t,end){
   active.add(source);
   source.onended=()=>active.delete(source);
   source.start(t);source.stop(end);
 }
 function envelope(o,hiss,ambient=false){
   if(ctx.state!=='running'||active.size>=32)return;
   const t=ctx.currentTime+(o.at??0),a=o.a??.005,end=t+a+(o.d??.2);
   const gain=ctx.createGain();
   gain.gain.setValueAtTime(.0001,t);
   gain.gain.exponentialRampToValueAtTime(Math.max(.0001,o.peak??.1),t+a);
   gain.gain.exponentialRampToValueAtTime(.0001,end);
   gain.connect(ambient?atmosphere:engine.gain);
   if(!ambient&&o.d>.25)gain.connect(room);
   const src=hiss?ctx.createBufferSource():ctx.createOscillator();
   const voice=hiss?ctx.createBiquadFilter():src;
   if(hiss){src.buffer=noise;src.connect(voice)}
   voice.type=o.type??(hiss?'bandpass':'sine');
   const shift=ambient?1:engine.shift;
   if(hiss)voice.Q.value=o.q??1;
   voice.frequency.setValueAtTime(o.f*shift,t);
   if(o.f2)voice.frequency.exponentialRampToValueAtTime(o.f2*shift,end);
   voice.connect(gain);
   start(src,t,end+.01);
 }
 function strike(bus,sample,rate,gain,delay){
   if(active.size>=24)return;
   const t=ctx.currentTime+delay,src=ctx.createBufferSource(),level=ctx.createGain();
   src.buffer=sample;src.playbackRate.value=rate*bus.shift;
   level.gain.value=gain;src.connect(level).connect(bus.gain);
   start(src,t,t+sample.duration/src.playbackRate.value+.005);
 }
 // One filtered noise bed behind the glass. Keep it separate from the
 // approaching engine and use the same bounded voice pool for birds and ice.
 const atmosphere=ctx.createGain(),breeze=ctx.createBufferSource();
 const colour=ctx.createBiquadFilter(),volume=ctx.createGain();
 volume.gain.value=0;
 breeze.buffer=noise;breeze.loop=true;
 colour.type='bandpass';colour.Q.value=.58;
 breeze.connect(colour).connect(volume).connect(atmosphere).connect(master);
 breeze.start();
 let tick=0;
 const air={note:o=>envelope(o,false,true),rustle:o=>envelope(o,true,true),
   wind(dt,world,rain,gust,t){
     tick+=dt;
     if(tick<.1||ctx.state!=='running')return;
     tick=0;
     const now=ctx.currentTime,ice=world==='Starfall Summit';
     const hz=ice?232:world==='Lantern Marsh'?761:world==='Honeywind Hills'?552:361;
     colour.frequency.setTargetAtTime(hz+rain*2140+gust*257,now,.32);
     volume.gain.setTargetAtTime((ice?.009:.014)+rain*.033+gust*.017,now,.36);
     breeze.playbackRate.setTargetAtTime(.77+.081*Math.sin(t*.46),now,.48);
   }};
 let prevSpeed=0,interval=0,previousPath;
 function update(dt,stock,path,speed){
   if(ctx.state!=='running'){
     previousPath=undefined;
     prevSpeed=0;
     return;
   }
   const reset=previousPath!==path;
   previousPath=path;
   interval+=dt;
   const refresh=reset||interval>=1/32;
   const {name,vehicles,positions}=stock,steam=name===emerald,tram=name===bramble;
   const now=ctx.currentTime;
   if(refresh){
     head.updateWorldMatrix(true,false);
     ears.copy(head.matrixWorld).invert().multiply(root.matrixWorld);
   }
   for(let i=0;i<vehicles.length;i++){
     const b=buses[i],s=positions[i],old=b.prev;
     b.prev=s;
     if(refresh){
       point.copy(vehicles[i].position).applyMatrix4(ears);
       const range=point.length(),behind=ease(-vehicles[i].position.z,0,4);
       const approach=reset?0:(b.range-range)/Math.max(.01,interval);
       b.range=range;b.shift=1+clamp(approach*.032,-.025,.025);
       const pan=point.x/Math.max(.48,range);
       b.pan.pan.setTargetAtTime(.9*pan,now,.028);
       b.gain.gain.setTargetAtTime(.12+.94/(1+.39*range*range),now,.044);
       b.filter.frequency.setTargetAtTime(9400-5900*behind-1400*ease(point.z,0,.65),now,.06);
     }
     if(reset||!(s>old)||s-old>.12)continue;
     // Joint positions stay fixed on the line, even through curved
     // drawbar extension. Both wheelsets of every car cross the same seam.
     const base=i?.115:steam?.086:poweredBase;
     for(let side=-1;side<=1;side+=2){
       const axle=s+side*base/2,joint=Math.floor(axle/.428)*.428;
       if(joint<=old+side*base/2)continue;
       const deck=surface(path,joint);
       const strength=(tram?.066:steam?.031:.045)*(i?.73:1)*(side>0?1:.83);
       strike(b,samples[deck],(tram?1.24:steam?.87:1)+.033*Math.sin(21*joint+i),
         strength*(.42+.58*ease(speed,0,.45)),Math.min(dt,.03)*(1-(axle-joint)/(s-old)));
     }
   }
   if(refresh){
     interval=0;
     const pace=ease(speed,0,.72);
     hum.frequency.setTargetAtTime((89+163*pace)*engine.shift,now,.072);
     drive.gain.setTargetAtTime(name===sunset?.016*pace:0,now,.066);
     rumble.frequency.setTargetAtTime((tram?530:340)+pace*460,now,.08);
     bed.gain.setTargetAtTime((steam?.094:.073)*pace,now,.07);
   }
   if(!reset&&prevSpeed>.21&&speed<=.21){
     envelope({f:tram?1020:776,f2:498,d:.47,a:.08,peak:.014},false);
     envelope({f:1800,f2:390,d:.5,a:.07,peak:.044},true);
   }
   if(!reset&&prevSpeed>.003&&speed<=.003)
     strike(engine,samples[1],.68,.058,.083);
   prevSpeed=speed;
 }
 return {update,air,fitting,tone:o=>envelope(o,false),noise:o=>envelope(o,true),dispose(){
   for(const source of active)source.stop();
   active.clear();rolling.stop();hum.stop();breeze.stop();atmosphere.disconnect();
   for(const b of [...buses,...Object.values(tools)])b.pan.disconnect();
 }};
}
