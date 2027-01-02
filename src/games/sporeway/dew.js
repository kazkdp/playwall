import { V,clamp } from './layout.js';
import { grasp,release } from './handholds.js';

export function dew(l,start,end,d){
  const length=end.z-start.z,x=start.x-l.sign*.137,run=Math.min(.34,length-.115);
  const z=start.z+(length-run-.048)/2;
  return {start,end,length,run,z,x,side:-l.sign,blue:d.dew==='violet',
    lip:{p:V(x,start.y+.104,z+run),held:0},cup:{p:V(x,start.y-.018,z+run+.048),held:0},
    tilt:0,travel:0,speed:0,press:0,open:0};
}
export function sampleDew(f,u,out){
  out.lerpVectors(f.start,f.end,u);
  out.y-=(1-f.open)*.109*Math.sin(u*Math.PI);
  return out;
}

// Lower the spout, let the bead run downhill into the catcher, then
// push the full cup home. Its weight alone can only lift half the path.
export function pour(s,dt){
  const f=s.track.dew,{lip,cup}=f;
  if(s.track.edges[0].linked)return;
  for(const h of s.palms){
    if(f.tilt<1&&grasp(h,lip)){
      f.tilt=clamp(f.tilt-h.offset.y/.088,f.tilt,1);
      lip.p.y=f.start.y+.104-.088*f.tilt;
      if(f.tilt===1){release(h,lip);s.emit('spill',lip.p)}
    }else if(f.travel===1&&grasp(h,cup)){
      f.press=clamp(f.press-h.offset.y/.048,f.press,1);
      if(f.press===1){
        release(h,cup);s.emit('douse',cup.p);
        s.track.edges[0].linked=true;
      }
    }
  }
  if(f.travel<1){
    // Wait at the raised lip until the last few degrees tip it clear.
    f.speed+=dt*(Math.max(0,f.tilt-.34)*2.1-1.2*f.speed);
    f.travel=Math.min(f.tilt===1?1:.74,f.travel+dt*f.speed/(f.run+.05));
    if(f.travel===1)s.emit('gloop',cup.p);
  }
  const full=f.travel===1;
  if(full)cup.p.y=Math.max(f.start.y-.045-.048*f.press,cup.p.y-dt*.24);
  f.open=full?.5+.5*f.press:0;
}
