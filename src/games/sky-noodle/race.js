import { Vector3 } from '@iwsdk/core';
import { playback, progress, recorder } from './progress.js';

export function rating(track,net){
  return net<=track.par3?3:net<=track.par2?2:1;
}

// The clock, rewards and ghost observe the flight. None writes a
// steering target, changes hand gain or advances a gate on its own.
export function race(s,track,space,storage){
  const {all,beads}=space, book=progress(track,storage), trace=recorder();
  const point=new Vector3(), segment=new Vector3(), ghost=new Vector3();
  const splits=new Float64Array(s.gates.length);
  Object.assign(s,{
    track,all,beads,arc:space.arc,stats:book.stats,record:book.record,splits,
    ghostPos:null,finishAge:0,bonk:-10,bonusAt:-10,bonus:0,
  });
  function reset(){
    s.runState='ready';
    s.runTime=s.netTime=s.bonusSeconds=s.finishAge=0;
    s.centres=s.collected=s.bonks=s.recalls=s.stars=0;
    s.ruby=s.newBest=false;
    s.ghostPos=null;
    s.bonk=s.bonusAt=-10;
    s.splitAt=-10;s.splitDelta=0;
    splits.fill(0);
    for(const q of all)q.hit=-10;
    for(const bead of beads){bead.taken=false;bead.hit=-10;}
    space.animate(0);
  }
  function advance(dt){
    if(s.runState==='running'){
      s.runTime+=dt;
      s.netTime=Math.max(.1,s.runTime-s.bonusSeconds);
      if(playback(book.record.ghost,s.runTime,point))s.ghostPos=space.decode(point,ghost);
      else s.ghostPos=null;
    }
    space.animate(s.runTime);
  }
  function sample(){
    if(s.runState==='running')trace.sample(s.runTime,space.encode(s.pos,point));
  }
  function bonus(tenths){
    s.bonus=tenths/10;
    s.bonusAt=s.time;
    s.bonusSeconds=(Math.round(s.bonusSeconds*10)+tenths)/10;
    s.netTime=Math.max(.1,s.runTime-s.bonusSeconds);
  }
  function collect(a,b){
    if(s.runState!=='running')return;
    segment.subVectors(b,a);
    const distance=segment.lengthSq();
    if(!distance)return;
    for(const bead of beads){
      if(bead.taken || bead.link.to!==s.hoop.index)continue;
      const u=point.subVectors(bead.pos,a).dot(segment)/distance;
      point.copy(a).addScaledVector(segment,Math.max(0,Math.min(1,u)));
      if(point.distanceToSquared(bead.pos)>(.11*s.scale)**2)continue;
      bead.taken=true;bead.hit=s.time;
      s.collected++;
      bonus(2);
      s.events.push('bead');
    }
  }
  function hit(q){
    // Preserve backwards free flight. Only the prescribed start and
    // forward gate order can enter the time trial or replace a record.
    if(s.direction<0){s.runState='practice';return;}
    if(s.runState==='ready' && q.index===0){
      s.runState='running';
      s.netTime=.1;
      trace.reset();
      book.begin();
    }
    if(s.runState!=='running')return;
    splits[q.index]=s.runTime;
    if(q.index && book.record.bestSplits.length){
      s.splitDelta=s.runTime-book.record.bestSplits[q.index];
      s.splitAt=s.time;
    }
    if(q.precision>=.75){
      s.centres++;
      bonus(5);
      s.events.push('bullseye');
    }
    if(q.ruby){
      s.ruby=true;
      bonus(15);
      s.events.push('ruby');
    }
    if(q.index!==s.gates.length-1)return;
    sample();
    s.runState='finish';
    s.ghostPos=null;
    s.stars=rating(track,s.netTime);
    s.newBest=book.finish({
      raw:s.runTime,net:s.netTime,stars:s.stars,centres:s.centres,beads:s.collected,
      ruby:s.ruby,bonks:s.bonks,recalls:s.recalls,splits:Array.from(splits),
    },trace.path());
  }
  reset();
  return {advance,sample,collect,hit,reset};
}
