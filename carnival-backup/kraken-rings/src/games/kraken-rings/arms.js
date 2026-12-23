import { BufferAttribute, BufferGeometry, Color, DynamicDrawUsage, Mesh, Quaternion, Vector3 } from '@iwsdk/core';
import { sculpt, paint, pi, TAU, instances, mark, flush, cream, gold } from './paint.js';
import { point, tangent, thickness } from './field.js';
import { smooth } from './toss.js';

function pools(root,u) {
  const b=sculpt();
  b.drum(0x086998,0,-.021,0,.95,.08,1,32);
  b.drum(0x0ff2d9,0,.031,0,.991,.024,.93,32);
  b.drum(0x04abc8,0,.046,0,.822,.018,.817,32);
  b.hoop(0xf7fdf6,0,.069,0,.864,.043,pi/2,0,0,32);
  b.hoop(0x92ffed,0,.073,0,.64,.019,pi/2,0,0,32);
  for(let i=0;i<17;i++){
    const a=i*2.4;
    b.ball(i%2?0x8affef:cream,.82*Math.cos(a),.064,.82*Math.sin(a),.092,.041+i%4*.033,.074,5);
  }
  const m=paint(u,false,`
    float phase=clock*3.4+instanceMatrix[3].x*17.;
    float r=length(p.xz);
    float k=sin(phase+p.x*7.)*.03+cos(p.z*9.-phase)*.022;
    p.xz*=1.+k;
    if(p.y>0.)p.y+=.04+k+r*.026*sin(phase+r*20.);
    vC+=vec3(.06,.14,.16)*sin(phase*.8+r*14.);
  `);
  return instances(root,b.geometry(),m,8);
}

// One continuous indexed skin for all eight arms. Cross sections follow
// the local tangent. The same frames orient the paired suction cups.
export function tentacles(root,u,m) {
  const rows=24,sides=12,count=8*(rows+1)*sides;
  const skin=new BufferGeometry(), indices=[];
  for(const key of ['position','normal','color']) skin.setAttribute(key,new BufferAttribute(new Float32Array(count*3),3).setUsage(DynamicDrawUsage));
  const {position,normal,color}=skin.attributes;
  for(let a=0;a<8;a++) for(let j=0;j<rows;j++) for(let i=0;i<sides;i++) {
    const k=(a*(rows+1)+j)*sides;
    const x=k+i,y=k+(i+1)%sides;
    indices.push(x,x+sides,y,y,x+sides,y+sides);
  }
  skin.setIndex(indices);
  const body=new Mesh(skin,m);
  body.frustumCulled=false; root.add(body);
  const cup=sculpt();
  // Lathed, hollow suction cups with a soft rolled lip and a dark well.
  const lip=new Vector3(), faceNormal=new Vector3();
  for(let i=0;i<=8;i++) {
    const a=TAU*i/8, dx=Math.cos(a),dy=Math.sin(a);
    for(const [r,h,out,tint] of [[.64,-.29,1,0xe95637],[1,.19,.84,0xffb271],
      [.87,.42,.22,0xffe4ac],[.54,.36,-.66,0xffbf7e],[0,.16,0,0x8a1636]]){
      const index=cup.vertex(lip.set(dx*r,dy*r,h),faceNormal.set(out*dx,out*dy,1-Math.abs(out)).normalize(),tint);
      if(i && h>-.29) cup.quad(index-6,index-1,index,index-5);
    }
  }
  const cups=instances(root,cup.geometry(),m,8*18);
  const water=pools(root,u), q=new Quaternion(), x=new Vector3(), y=new Vector3(),z=new Vector3();
  const center=new Vector3(),n=new Vector3(), spot=new Vector3(), forward=new Vector3(0,0,1);
  const c=new Color(), warm=new Color(0xff6127), red=new Color(0xb71142), tip=new Color(0xffac39);
  const belly=new Color(0xff8f62), butter=new Color(0xffe23b), shade=new Color(0xd85a0c);
  const sheen=new Color(0xfff6b5);
  const cs=[],sn=[];
  for(let i=0;i<sides;i++){cs.push(Math.cos(i*TAU/sides)); sn.push(Math.sin(i*TAU/sides));}
  return s=>{
    water.count=cups.count=0;
    for(const a of s.arms) {
      const phase=smooth(a.rise);
      mark(water,a.base,a.radius*(.24+.76*phase),a.gold?0xffda68:0xffffff);
      if(a.rise<=.01){
        const start=a.i*(rows+1)*sides;
        for(let i=start;i<start+(rows+1)*sides;i++) position.setXYZ(i,a.base.x,a.base.y,a.base.z);
        continue;
      }
      for(let j=0;j<=rows;j++){
        const f=1-(1-j/rows)**1.34, r=thickness(f)*Math.sqrt(phase);
        point(a,f,center); tangent(a,f,y);
        x.crossVectors(y,forward).normalize(); z.crossVectors(x,y);
        const twist=.45*Math.sin(a.wave+f*3);
        const travel=a.pulse*smooth(1-Math.abs(f-a.pulse)/.17);
        const glint=.5+.5*Math.sin(s.clock*3.3+a.i*1.3);
        for(let i=0;i<sides;i++){
          const idx=(a.i*(rows+1)+j)*sides+i;
          n.copy(x).multiplyScalar(cs[i]).addScaledVector(z,sn[i]);
          position.setXYZ(idx,center.x+n.x*r,center.y+n.y*r,center.z+n.z*r);
          n.addScaledVector(y,j===rows?12:j===rows-1?.5:.044).normalize();
          normal.setXYZ(idx,n.x,n.y,n.z);
          if(a.gold) c.copy(shade).lerp(butter,.35+.55*f);
          else c.copy(red).lerp(warm,.22+.62*f+.11*Math.sin(j*1.6+i));
          if(sn[i]+twist*cs[i]>.69) c.lerp(a.gold?butter:belly,.82);
          if(f>.86) c.lerp(a.gold?butter:tip,(f-.86)*5.7);
          if(j===18||j===19) c.lerp(a.gold?shade:tip,.35);
          if(j>=22) c.lerp(sheen,.18+.33*glint);
          if(travel>0) c.lerp(sheen,travel*.8);
          if(i===0 && j%4===1 || i===6 && j%4===3) c.lerp(butter,.49);
          c.multiplyScalar((.53+.47*smooth(f*4))*(1+a.hit*.67+travel*.59));
          color.setXYZ(idx,c.r,c.g,c.b);
        }
        if(j<3||j>20||a.rise<.2) continue;
        const turn=twist+((j%2)?-.42:.42);
        n.copy(z).multiplyScalar(Math.cos(turn)).addScaledVector(x,Math.sin(turn));
        q.setFromUnitVectors(forward,n);
        spot.copy(center).addScaledVector(n,r);
        mark(cups,spot,Math.min(r*.36,a.height*.054),a.gold?0xffdc7d:0xffffff,q);
      }
    }
    position.needsUpdate=normal.needsUpdate=color.needsUpdate=true;
    flush(cups); flush(water);
  };
}
