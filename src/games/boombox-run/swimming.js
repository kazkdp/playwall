import {ramp} from './chart.js';

// Detect separate strokes over a short baseline instead of thresholding
// individual frame velocities. Coalesce close starts into one centred sound.
export function currents(){
  const seeds=[{},{}],pace=[{},{}];
  let pending=0,deadline=0,nextSound=0;
  const flow={energy:0,side:0,beat:-10,left:-10,right:-10,mask:0,travel:0};
  function clear(keepDistance=false){
    for(const p of pace){p.valid=false;p.effort=0;}
    for(const p of seeds){p.valid=false;p.next=-1;}
    pending=deadline=nextSound=0;
    if(!keepDistance)flow.travel=0;
    flow.energy=flow.speed=flow.mask=flow.side=0;
    flow.butterfly=flow.ribbon=flow.left=flow.right=flow.beat=-10;
  }
  clear();
  function tick(hands,beat,now,dt){
    let active=0,activity=0;
    for(let i=0;i<2;i++){
      const h=hands[i],p=seeds[i];
      const q=pace[i];
      if(!h?.linked){p.valid=q.valid=false;q.effort=0;continue;}
      // Measure sustained displacement over ~90 ms. The fastest hand
      // wins, so alternating strokes and one-handed play work equally.
      if(!q.valid||now-q.at>=.086){
        if(q.valid){
          const d=Math.hypot(h.x-q.x,h.y-q.y,h.z-q.z);
          q.effort=ramp(d/(now-q.at),.055,.89);
        }
        q.x=h.x;q.y=h.y;q.z=h.z;q.at=now;q.valid=true;
      }
      activity=Math.max(activity,q.effort);
      if(p.valid){
        const d=Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z);
        const moving=d>.026;
        if(moving&&now>=p.next){
          active|=1<<i;p.next=now+.48;
          if(i)flow.right=beat;else flow.left=beat;
        }
        if(!moving&&now-p.at<.29)continue;
      }
      p.valid=true;p.x=h.x;p.y=h.y;p.z=h.z;p.at=now;
    }
    flow.energy+=(activity-flow.energy)*(1-Math.exp(-dt*(activity>flow.energy?7:2.6)));
    if(active){
      if(!pending)deadline=now+.065;
      pending|=active;
    }
    if(pending&&now>=deadline){
      flow.mask=pending;pending=0;
      flow.beat=beat;flow.side=flow.mask===3?0:flow.mask===2?1:-1;
      if(now>=nextSound){nextSound=now+.42;return flow.mask;}
    }
    return 0;
  }
  function coast(dt){flow.energy*=Math.exp(-dt*4);}
  // Only the moving scenery uses this odometer. The beat chart, camera,
  // play area and approaching targets never speed up with it.
  function advance(dt,paddling,boost,finale){
    const target=paddling?.27+flow.energy*2.48+boost*.95+(finale?.45:0):0;
    flow.speed+=(target-flow.speed)*(1-Math.exp(-dt*5));
    flow.travel+=Math.min(dt,.1)*flow.speed;
  }
  return {flow,clear,tick,advance,coast};
}
