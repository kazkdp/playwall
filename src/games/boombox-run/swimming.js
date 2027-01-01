import {clamp,ramp} from './chart.js';

// Detect separate strokes over a short baseline instead of thresholding
// individual frame velocities. Coalesce close starts into one centred sound.
export function currents(){
  const seeds=[{},{}];
  let pending=0,deadline=0,nextSound=0;
  const flow={energy:0,side:0,beat:-10,left:-10,right:-10,mask:0,travel:0};
  function clear(){
    for(const p of seeds){p.valid=false;p.next=-1;}
    pending=deadline=nextSound=0;
    flow.energy=flow.travel=flow.mask=flow.side=0;
    flow.butterfly=flow.ribbon=flow.left=flow.right=flow.beat=-10;
  }
  clear();
  function tick(hands,beat,now,dt){
    let active=0,activity=0;
    for(let i=0;i<2;i++){
      const h=hands[i],p=seeds[i];
      if(!h?.linked){p.valid=false;continue;}
      if(p.valid){
        const d=Math.hypot(h.x-p.x,h.y-p.y,h.z-p.z);
        const moving=d>.026;
        if(moving&&now>=p.next){
          active|=1<<i;p.next=now+.48;
          if(i)flow.right=beat;else flow.left=beat;
        }
        if(moving)activity=Math.max(activity,.43+.57*ramp(d/(now-p.at||1),.14,.64));
        if(!moving&&now-p.at<.29)continue;
      }
      p.valid=true;p.x=h.x;p.y=h.y;p.z=h.z;p.at=now;
    }
    flow.energy=clamp(flow.energy*Math.exp(-dt*1.45)+activity*.129);
    flow.travel+=dt*flow.energy;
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
  return {flow,clear,tick};
}
