import { Vector3 } from '@iwsdk/core';
import { clamp, smooth } from './toss.js';

// Five far and three staggered near stations. Surfaces are tested in
// world space so a rotated wall doesn't enlarge a tabletop's footprint.
export function layout(eye,area,boxes,toWorld) {
  const left=area?.x0??-1.5, right=area?.x1??1.5;
  const floor=area?.floorY??eye.y-1.45;
  const pitch=clamp(.18+eye.z*.145,.254,Math.min(.435,(right-left-.24)/4));
  const cx=clamp(eye.x,left+2*pitch+.115,right-2*pitch-.115);
  const far=clamp(eye.z-1.68,.16,Math.max(.16,(area?.z1??3.5)-.5));
  const gap=clamp((eye.z-far)*.42,.222,.52);
  return [0,-1,1,-2,2,-1,1,0].map((side,i)=>{
    const near=i>=5;
    const x=cx+side*pitch*(near?1.1:1);
    const z=far+(near?gap:0)+(i===7?.049:0)+(Math.abs(side)===2?.072:0);
    const radius=Math.min(.112,.41*pitch,.43*gap);
    const q=new Vector3(x,0,z).applyMatrix4(toWorld);
    let y=floor+.014;
    for(const b of boxes??[]){
      if(!/table|desk|couch|bench|bed|storage|seat/i.test(b.label)) continue;
      const top=b.max[1]-q.y;
      if(top>eye.y-.74 || top<floor+.08) continue;
      if(q.x>=b.min[0]+radius && q.x<=b.max[0]-radius &&
         q.z>=b.min[2]+radius && q.z<=b.max[2]-radius) y=Math.max(y,top+.012);
    }
    const high=eye.y-[.55,.46,.49,.6,.56,.64,.61,.72][i];
    return {i, base:new Vector3(x,y,z), radius, length:Math.max(.095,high-y),
      tip:new Vector3(), prev:new Vector3(), velocity:new Vector3(), axis:new Vector3(),
      height:0,sway:0,bend:0,wave:0,rise:i<3?1:0, live:i<3,gold:false,
      far:!near, hit:0, pulse:0, caught:0, stacked:0, slots:0};
  });
}

export function active(i,time) {
  if(time>=25) return true;
  if(time<9) return i<3;
  if(time<18) return i<5;
  if(time<21.5) return i!==1 && i!==4 && i!==7;
  return i!==0 && i!==3;
}

// Shared centreline for the skin, suction cups, collision and sliding rings.
export function point(a,u,v) {
  const wave=Math.sin(a.wave+u*4.7);
  return v.set(a.base.x+u*(a.sway*u+.043*wave*a.rise),
    a.base.y+u*a.height,
    a.base.z+u*(a.bend*u+.017*Math.cos(a.wave*.8+u*5)*a.rise));
}
export function tangent(a,u,v) {
  const f=a.wave+u*4.7, g=a.wave*.8+u*5;
  return v.set(2*u*a.sway+.043*a.rise*(Math.sin(f)+4.7*u*Math.cos(f)),a.height,
    2*u*a.bend+.017*a.rise*(Math.cos(g)-5*u*Math.sin(g))).normalize();
}
export function thickness(u) { return (.052-.031*u)*Math.sqrt(clamp((1-u)*32)); }

export function moveArm(a,t,time,dt,finish=false) {
  // Start emerging just before the last five seconds.
  const show=!finish && (active(a.i,time) || time>=24.52);
  a.rise=clamp(a.rise+(show?1:-1)*dt*2.1);
  a.gold=(time>=18 && (a.i===2 || a.i===5 || (time>=25 && a.i===3)));
  a.live=show && a.rise>.89;
  a.hit=Math.max(0,a.hit-dt);
  a.pulse=Math.max(0,a.pulse-1.84*dt);
  const f=t*(1.44+.07*a.i)+a.i*2.17;
  const energy=time>=25?1.25:time>=9?.91:.23;
  const reach=clamp(a.length/.52,.28,1)*smooth(a.rise);
  a.height=smooth(a.rise)*a.length*(1+.059*energy*Math.sin(f*1.3)-.088*a.hit*Math.sin(15*a.hit));
  a.wave=f*.71;
  a.sway=reach*(.075*energy*Math.sin(f)+.046*Math.cos(f*.58)+.045*a.hit);
  a.bend=reach*(.036*energy*Math.cos(f*1.1)+.017*Math.sin(f*.4));
  a.prev.copy(a.tip);
  point(a,1,a.tip); tangent(a,1,a.axis);
  if(dt>0) a.velocity.subVectors(a.tip,a.prev).divideScalar(dt);
  else a.prev.copy(a.tip);
}
