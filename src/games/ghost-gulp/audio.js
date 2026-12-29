import { PositionalAudio } from '@iwsdk/core';
import { GOLD, royal } from './cast.js';
import { instruments } from './sounds.js';
import { comboNote, pitch, ratio, score, signature } from './score.js';

// Pitch, greeting and the pitch contour of the reply, in cast order.
const voices=[
  [1.22,'oo',5],[.76,'ha',-3],[1.08,'ha',4],[1.41,'eep',-5],
  [1.12,'ah',7],[.68,'mrr',-5],[1.31,'oo',-3],[.86,'oo',3],
  [.94,'ha',7],[1.29,'ah',4],[1.07,'eep',-7],[.91,'mrr',7],
  [1.17,'ha',-2],[.66,'ah',7],[.84,'oo',4],[.57,'mrr',-4],
  [1.24,'ha',7],[.63,'oo',-7],[.54,'mrr',3],
];

// All spatialisation goes through IWSDK's shared listener. Own only our
// emitters, procedural buffers and nodes. Never resume or close the context.
export function orchestra(parent,listener) {
  if(!listener?.context) return null;
  const ctx=listener.context, bank=instruments(ctx);
  const nodes=[],speakers=[],loops=[],active=new Set();
  function gain(bus,level=0) {
    const g=ctx.createGain();
    g.gain.value=level; nodes.push(g);
    if(bus) g.connect(bus);
    return g;
  }
  function speaker() {
    const emitter=new PositionalAudio(listener),bus=gain(null,.67);
    emitter.panner.panningModel='equalpower';
    emitter.setRefDistance(.88);
    emitter.setRolloffFactor(.66);
    emitter.setNodeSource(bus);
    parent.add(emitter);
    speakers.push(emitter);
    return {emitter,bus};
  }
  const cork=speaker(), vacuum=speaker(), house=speaker(), choir=[speaker(),speaker(),speaker()];
  const music=gain(house.bus,.8);
  house.emitter.position.set(0,.04,-.06);
  let disposed=false;
  function finish(source) {
    active.delete(source);
    source.onended=null;
    source.disconnect();
  }
  function play(bus,key,speed,volume,delay=0) {
    // BufferSource nodes are single use. Pool their output gains. Drop
    // nonessential doubling when several captures land in the same frame.
    if(disposed || active.size>=32 || (active.size>22 && volume<.065)) return;
    const source=ctx.createBufferSource();
    const slot=channels.find(c=>!c.source);
    if(!slot) return;
    source.buffer=bank[key];
    source.playbackRate.value=speed;
    slot.source=source;
    slot.out.gain.value=volume;
    source.connect(slot.out);
    slot.out.connect(bus);
    active.add(source);
    source.onended=()=>{
      finish(source);
      slot.source=null;slot.out.disconnect();
    };
    source.start(ctx.currentTime+delay);
  }
  const channels=Array.from({length:32},()=>({out:gain(),source:null}));
  const tool=(...args)=>play(vacuum.bus,...args);
  const stage=(...args)=>play(house.bus,...args);
  const conductor=score((...args)=>play(music,...args));
  function loop(dest,type) {
    const osc=ctx.createOscillator(), level=gain(dest);
    osc.type=type;osc.connect(level);osc.start();
    loops.push(osc);
    return {pitch:osc.frequency,volume:level.gain};
  }
  const bass=loop(vacuum.bus,'triangle'),whine=loop(vacuum.bus,'sine');
  const rotor=loop(vacuum.bus,'sine'),grunt=loop(house.bus,'triangle');
  const air=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),gust=gain(vacuum.bus);
  air.buffer=bank.wind;air.loop=true;
  filter.type='bandpass';filter.Q.value=1.53;
  air.connect(filter);filter.connect(gust);air.start();
  nodes.push(filter);loops.push(air);
  let seat=0,chat=0,duck=0,lastJam=-1,lastPop=-1,wasOn=false,tracked=false;
  function speak(g,action,s) {
    const [f,start,interval]=voices[g.kind];
    const spot=choir[seat++%choir.length];
    spot.emitter.position.copy(g);
    const laugh=action==='laugh';
    const key=laugh?'ha':action==='squeak'?'eep':start;
    const pitchScale=f*(royal(g.kind)?.87:1);
    play(spot.bus,key,pitchScale,action==='squeak'?.135:.103);
    if(action!=='squeak') {
      play(spot.bus,laugh?'ha':start==='ah'?'ah':'oo',pitchScale*ratio(interval),.077,.149);
      if(laugh) play(spot.bus,'ha',pitchScale*.81,.064,.27);
    }
    g.singing=.42;
    chat=s.elapsed+1.58;
  }
  function event(name,g,s) {
    const now=ctx.currentTime;
    switch(name) {
      case 'knock':case 'escape':case 'puzzled':{
        const spot=choir[seat++%choir.length];
        spot.emitter.position.copy(name==='knock'?g.wall.point:g);
        if(name==='knock') {
          play(spot.bus,'thump',1.78,.23);
          play(spot.bus,'latch',.63,.14);
        } else if(name==='puzzled') {
          play(spot.bus,'oo',.89,.115);
          play(spot.bus,'eep',.87,.10,.24);
        } else play(spot.bus,'eep',voices[g.kind][0],.112);
        chat=s.elapsed+.96;
        break;
      }
      case 'snore':case 'raspberry':case 'sneeze':case 'wake':{
        const spot=choir[seat++%choir.length];
        spot.emitter.position.copy(g);
        const f=voices[g.kind][0];
        if(name==='snore') {
          play(spot.bus,'mrr',.66*f,.095);
          play(spot.bus,'oo',.53*f,.052,.59);
        } else if(name==='raspberry') {
          play(spot.bus,'raspberry',f,.12);
        } else if(name==='wake') {
          play(spot.bus,'pop',1.6,.105);
        } else {
          play(spot.bus,'ha',.92*f,.12);
          play(spot.bus,'steam',.92,.134,.075);
        }
        chat=s.elapsed+1.25;
        break;
      }
      case 'squeak':case 'laugh':case 'help':case 'dodge':
        speak(g,name,s);break;
      case 'jam':
        if(now-lastJam>.08) tool('jam',royal(g.kind)?.59:g.kind===1?.72:1,.14);
        lastJam=now;break;
      case 'pop':case 'practice':{
        duck=now+.26;
        const n=comboNote(s);
        if(now-lastPop>.045) {
          tool('pop',royal(g.kind)?.67:g.link?1+.26*g.link:.95+.03*(s.combo%4),.32);
          tool('thump',1.19,.17,.019);
          tool('glass',1.16,.088,.126);
        }
        lastPop=now;
        stage('box',pitch('box',n),.145,.061);
        if(g.kind===GOLD || s.combo>=3) stage('bell',pitch('bell',n+7),.081,.131);
        if(g.kind===1 || royal(g.kind) || name==='practice' || g.link===2) {
          tool('belch',royal(g.kind)?.78:1.18,.16,.178);
          tool('steam',.76,.069,.245);
        }
        break;
      }
      case 'uncork':{
        const note=ratio(-9+2*(s.counted-1));
        cork.emitter.position.copy(g);
        play(cork.bus,'pop',.72*note,.15);
        play(cork.bus,'box',note,.19,.042);
        break;
      }
      case 'cheer':
        for(let i=0;i<(s.personalBest?7:3);i++) stage('box',ratio([0,4,7,12,16,19,24][i]),.105,.098*i);
        if(s.personalBest) stage('bell',1.5,.114,.63);
        break;
      case 'giggle':case 'creak':case 'stolen':
        cork.emitter.position.copy(g);
        if(name==='giggle') {
          play(cork.bus,'ha',1.26,.136);
          play(cork.bus,'ha',1.48,.115,.18);
        } else if(name==='creak'){
          play(cork.bus,'eep',.68,.086);
          play(cork.bus,'latch',.79,.052,.094);
        } else play(cork.bus,'pop',1.18,.17);
        break;
      case 'launch':
        tool('steam',1.44,.103);
        for(let i=0;i<5;i++) tool('glass',ratio(-12+i*3),.069,.124*i);
        break;
      case 'bottle':{
        const spot=choir[seat++%choir.length];
        spot.emitter.position.copy(g);
        play(spot.bus,'pop',.78,.29);
        play(spot.bus,'box',1,.135,.044);
        play(spot.bus,'box',1.5,.12,.135);
        play(spot.bus,'bell',1,.083,.22);
        break;
      }
      case 'softTick':stage('latch',.77,.045);break;
      case 'tick':stage('box',s.beat?1.12:2.24,.107);stage('latch',.62,.056);break;
      case 'opening':chat=0;stage('bell',.75,.087);break;
      case 'play':stage('latch',.62,.11);stage('latch',.82,.081,.112);break;
      case 'change':stage('storm',1.59,.14);stage('box',1.5,.081,.23);break;
      case 'tornado':case 'boost':
        for(let i=0;i<4;i++) stage('glass',ratio(i*3-12),.08,.058*i);
        break;
      case 'gulp':tool('gulp',royal(g.kind)?.61:.96,.121);break;
      case 'slip':stage('thump',.64,.19);stage('steam',.72,.085);break;
      case 'crown':tool('glass',1.18,.16);tool('bell',1.5,.114,.113);break;
      case 'hush':stage('storm',.77,.27);stage('latch',.38,.14,.59);break;
      case 'boss':stage('thump',.53,.31);stage('mrr',.57,.28,.19);break;
      case 'award':
        for(let i=0;i<7;i++) stage('box',ratio([0,3,7,12,15,19,24][i]),.12,.37+i*.112);
        stage('bell',1,.123,1.04);stage('bell',1.5,.073,1.04);
        break;
      case 'tilt':{
        const jar=choir[seat++%choir.length];
        jar.emitter.position.copy(g);
        for(let i=0;i<4;i++) play(jar.bus,'box',ratio(signature(s)[0]+[12,7,3,0][i]),.092,i*.105);
        break;
      }
      case 'bell':chat=0;stage('bell',1.68,.23);stage('bell',2.52,.086);break;
    }
  }
  function level(param,x) {
    const t=ctx.currentTime;
    param.cancelScheduledValues(t);
    param.setTargetAtTime(x,t,.024);
    param.setTargetAtTime(0,t+.13,.06);
  }
  function update(t,ray,power,s) {
    const now=ctx.currentTime;
    if(ray) vacuum.emitter.position.copy(ray);
    const on=!!ray?.on;
    if(on!==wasOn && ray && tracked) {
      tool('latch',on?.82:.59,.092);
      if(!on) tool('steam',1.31,.038);
    }
    wasOn=on;tracked=!!ray;
    const load=s.load, boss=s.focus && royal(s.focus.kind);
    const jam=s.jam||0, drive=power*(now<duck?.42:1);
    const crank=63+93*power-30*load-18*jam+Math.sin(t*26)*(3+jam*6);
    bass.pitch.setTargetAtTime(crank,now,.046);
    rotor.pitch.setTargetAtTime(crank*2.013,now,.043);
    whine.pitch.setTargetAtTime(203+power*223-load*42+jam*78,now,.04);
    filter.frequency.setTargetAtTime(420+power*1140+load*520-750*jam,now,.042);
    level(bass.volume,.083*drive);level(whine.volume,.014*drive);
    level(rotor.volume,.022*drive*(1+load+.32*Math.cos(t*78)));
    level(gust.gain,drive*(.18+.119*load));
    level(grunt.volume,boss?.056:0);
    grunt.pitch.setTargetAtTime(95+Math.sin(t*17)*23,now,.028);
    const running=ray || s.phase==='attract' || s.phase==='award';
    level(music.gain,!running || s.phase==='hush'?0:now<duck?.24:load?.49:.85);
    if(!running) return;
    conductor(s,now);
    if(s.elapsed>chat && !load && (s.phase==='play' || s.phase==='attract')) {
      for(let i=0;i<s.ghosts.length;i++){
        const g=s.ghosts[(i+seat)%s.ghosts.length];
        if(!g.live || g.age<.65 || g.exit || g.reel || g.act || g.holding) continue;
        speak(g,'chat',s);
        chat=s.elapsed+2.75+.52*Math.sin(t*3.1);
        break;
      }
    }
  }
  return {event,update,dispose(){
    if(disposed) return;
    disposed=true;
    for(const src of active) {src.stop();finish(src);}
    for(const src of loops) {src.stop();src.disconnect();}
    for(const p of speakers) {p.disconnect();p.panner.disconnect();p.gain.disconnect();parent.remove(p);}
    for(const n of nodes) n.disconnect();
  }};
}
