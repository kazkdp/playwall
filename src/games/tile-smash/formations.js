import { MathUtils } from 'three';

export const WALL=-.78, BACK=WALL-.04, COLS=12, ROWS=8, LIMIT=COLS*ROWS;
const palette=[0x00daba,0x03c1fe,0x117dff,0x4639fd,0x923afa,0xec3195,0xff536b,0xff9030];

export function makeStage(width,height) {
  const dx=width*.968/COLS,dy=height*.958/ROWS,size=Math.min(dx,dy);
  const s={width,height,dx,dy,size,half:width/2,roof:height/2,depth:Math.min(.048,size*.48),
    number:0,quality:1,flash:0,flashX:0,flashY:0,flashZ:0,tiles:Array.from({length:LIMIT},(_,i)=>{
      const col=i%COLS,row=Math.floor(i/COLS);
      return {col,row,x:(col-5.5)*dx,y:(3.5-row)*dy,z:WALL,w:dx,h:dy,
        kind:0,yaw:0,pattern:(i+row)%3,duration:.075,arrival:.014*(row+Math.abs(col-5.5))};
    })};
  advance(s);
  return s;
}
export function advance(s) {
  s.number++;
  s.remaining=LIMIT;
  s.age=s.banks=s.shots=s.flash=0;
  for(const t of s.tiles) {
    t.d=s.depth;
    t.color=palette[(t.row+Math.floor(Math.abs(t.col-5.5)/2)+s.number-1)%palette.length];
    t.alive=true;
    t.kick=t.crack=t.force=t.u=t.v=t.vx=t.vy=t.vz=0;
    t.delay=Infinity;
  }
}

export function strike(s,t,fx,p=t,v=null,power=0) {
  if(!t.alive || t.crack) return false;
  t.crack=.0001;
  t.delay=Infinity;
  t.u=MathUtils.clamp((p.x-t.x)/t.w,-.44,.44);
  t.v=MathUtils.clamp((p.y-t.y)/t.h,-.44,.44);
  t.vx=v?.x??0; t.vy=v?.y??0; t.vz=v?.z??-1;
  t.force=power;
  fx.sound('hit',t.x,0,t.y,t.z,power);
  fx.contact?.(t);
  // One local fracture front per actual hit. Chips do not start new fronts.
  if(v) for(const o of s.tiles) {
    if(!o.alive || o.crack) continue;
    const d=Math.hypot((o.x-p.x)/s.dx,(o.y-p.y)/s.dy);
    if(d<1.27+.54*power) o.delay=Math.min(o.delay,.041*d);
    if(d<2.1) o.kick=.18;
  }
  return true;
}
export function tickStage(s,dt,fx) {
  s.age+=dt;
  s.flash=Math.max(0,s.flash-dt);
  for(const t of s.tiles) {
    if(!t.alive) continue;
    t.kick=Math.max(0,t.kick-dt);
    if(!t.crack && (t.delay-=dt)<=0) strike(s,t,fx);
    if(t.crack && (t.crack+=dt)>=t.duration) {
      t.alive=false;
      s.remaining--;
      fx.burst(t);
      fx.sound('break',t.x,0,t.y,t.z,t.force);
    }
  }
}
