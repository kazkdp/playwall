import { Quaternion, TorusGeometry, Vector3 } from '@iwsdk/core';
import { paint, sculpt, instances, mark, flush, pi, cream, sea, gold, TAU } from './paint.js';
import { smooth, up, WOOD, RADIUS, G } from './toss.js';

function lacquer(u) {
  // Local polar grain, flecks along the worn edges, four brass ferrules.
  return paint(u,false,'',`
    float a=atan(raw.z,raw.x);
    float arc=fract(a*.63661977+.5);
    float wear=sin(a*111.+raw.y*186.)*sin(raw.y*1900.-a*12.);
    float grain=sin(raw.y*966.+sin(19.*a)*1.76);
    vec3 oak=vec3(.71,.275,.061)*(.95+.12*grain+.047*wear);
    if(length(raw.xz)<.084 || wear>.974 || arc<.14 || arc>.96) c=oak*shade;
    else c*=.98+.031*grain;
    if(arc<.115 || arc>.982) c=vec3(1.,.5,.037)*shade+.47*pow(h,22.);
    if(abs(arc-.05)<.034)c=vec3(1.,.94,.63)*shade;
    if(abs(arc-.19)<.009 || abs(arc-.916)<.009)c=vec3(1.,.73,.24)*shade;
    c+=.21*pow(h,94.)+.085*fres*fres;
  `);
}

export function hoops(root,u,world,hero) {
  const {actor,fins}=hero;
  const g=new TorusGeometry(RADIUS,WOOD,9,48);
  g.rotateX(pi/2);
  // The paint is specified in object space, before instancing.
  const b=sculpt(); b.put(g,0xffffff,0,0,0,1,1,1);
  const m=lacquer(u);
  const pool=instances(root,b.geometry(),m,56);
  const q=new Quaternion(), yaw=new Quaternion(), p=new Vector3(), axis=new Vector3();
  return s=>{
    pool.count=0;
    if(s.phase==='ready'||s.phase==='practice'||s.phase==='play'||s.phase==='dance'&&s.age>=1.6){
      for(const h of s.hands){
        const k=(h.supplyScale+.12*h.near)*smooth(1-h.refill/.32);
        if(s.phase==='practice' && (s.hands[0].held || s.hands[1].held)) continue;
        p.copy(h.supply); p.y+=.023*h.near;
        q.setFromAxisAngle(axis.set(1,0,0),.32).multiply(yaw.setFromAxisAngle(up,s.clock*.59));
        if(k>.001) mark(pool,p,k,h.tint,q);
        p.y-=.036; p.z+=.016;
        mark(pool,p,.92*h.supplyScale,h.sign>0?0x914aff:0xffb033,q);
      }
    }
    let parade=0;
    for(const r of s.rings) {
      if(r.mode==='free') continue;
      let k=1;
      if(r.mode==='stack'||r.mode==='slide') k=smooth(r.arm.rise);
      if(r.mode==='bounce') k=1-smooth((r.age-.18)/.19);
      if(r.mode==='parade'){
        const j=parade++, t=smooth((s.age-.016*j)/.67);
        // Decorate the waving curls first, then the neck below the smile.
        const l=j%10, collar=l>=8, side=l%2, row=Math.floor(l/2);
        axis.set(0,1,0);
        if(collar) {
          p.set(0,-.239+(l-8)*.041,0);
          actor.localToWorld(p);
        } else {
          const sign=side?1:-1;
          p.set(.207*sign,.022+row*.027,.041-.009*row);
          fins[side].localToWorld(p);
          axis.applyQuaternion(fins[side].quaternion);
        }
        root.worldToLocal(p);
        r.p.lerpVectors(r.start,p,t);
        r.p.y+=Math.sin(t*pi)*.18;
        r.n.copy(axis).applyQuaternion(actor.quaternion);
        k=1+t*((collar?2.57+(l-8)*.16:.81)*world.scale.x-1);
        if(j>=10) k*=1-smooth((s.age-.52)/.31);
      }
      q.setFromUnitVectors(up,r.n).multiply(yaw.setFromAxisAngle(up,r.roll));
      if(r.mode==='stack' && r.age<.66) {
        const f=(r.age-.31)/.35;
        const spring=(1-f)*(1-f)*Math.sin(f*pi*4);
        q.multiply(yaw.setFromAxisAngle(axis.set(1,0,0),.134*spring));
        p.copy(r.p); p.y+=.01*Math.abs(spring);
      } else p.copy(r.p);
      if(k>.001) mark(pool,p,k,r.color,q);
    }
    flush(pool);
  };
}

export function effects(root,m,scene,inside) {
  const b=sculpt(); b.ball(0xffffff,0,0,0,1,1,1,6);
  const beads=instances(root,b.geometry(),m,300);
  const bubbles=instances(scene,b.geometry(),inside,18);
  const star=sculpt();
  star.rock(0xffffff,0,0,0,.26,1,.24);
  star.rock(0xffffff,0,0,0,.86,.22,.27);
  const sparks=instances(root,star.geometry(),m,140);
  const shimmer=[gold,cream,0xfe3657,sea,0xcc6bff];
  const bits=Array.from({length:108},()=>({p:new Vector3(),v:new Vector3(),age:9,life:1}));
  const p=new Vector3(), q=new Quaternion();
  let next=0;
  function burst(pos,party=false,n=14) {
    for(let i=0;i<n;i++){
      const a=TAU*i/n, v=(party?.66:.31)*(.57+.43*Math.random());
      const f=bits[next]; next=(next+1)%bits.length;
      f.p.copy(pos); f.v.set(v*Math.cos(a),v*(.7+Math.random()*1.55),v*Math.sin(a)*.55);
      f.party=party; f.age=0; f.life=party?.81:.49;
      f.color=party?shimmer[i%5]:i%2?cream:0x49fffc;
    }
  }
  function update(s,dt){
    beads.count=sparks.count=bubbles.count=0;
    const t=s.clock;
    for(const f of bits){
      if(f.age>=f.life) continue;
      f.age+=dt;
      f.p.addScaledVector(f.v,dt); f.v.y-=dt*2.79;
      if(s.eye.distanceToSquared(f.p)<.15)continue;
      const k=Math.max(0,1-f.age/f.life);
      q.setFromAxisAngle(up,f.age*4);
      if(f.party) mark(sparks,f.p,.022*k,f.color,q);
      else mark(beads,f.p,.009*k,f.color,q,.014*k,.009*k);
    }
    for(let i=0;i<18;i++) {
      const k=(t*.35+i*.386)%1;
      p.set((i%2?1:-1)*(.31+.026*(i%7)+.019*Math.sin(t*3+i)),-.219+.21*k,-.23+.071*Math.sin(i*2));
      mark(bubbles,p,.009*Math.sin(k*pi),i%2?0x8cfff1:cream);
    }
    for(const a of s.arms) {
      if(a.rise<.08) continue;
      for(let j=0;j<6;j++){
        const k=(t*(.8+.08*j)+j*.237+a.i*.43)%1,f=t+j*2.4;
        p.copy(a.base);
        p.x+=Math.cos(f)*a.radius*.76; p.z+=Math.sin(f)*a.radius*.76; p.y+=.018+k*.135;
        mark(beads,p,.011*Math.sin(k*pi),j%2?0x7bffef:cream);
      }
      if(a.pulse>0 && a.live){
        const radius=.077+.14*(1-a.pulse);
        for(let j=0;j<9;j++){
          const f=TAU*j/9+.66*a.pulse;
          p.copy(a.base);
          p.x+=radius*Math.cos(f);p.z+=radius*Math.sin(f);
          p.y+=.024+.035*Math.sin(a.pulse*pi);
          mark(beads,p,.008*Math.sin(pi*a.pulse),j%2?cream:0x69fafa);
        }
      }
      if(a.gold && a.live) for(let j=0;j<4;j++) {
        p.copy(a.tip);
        p.x+=Math.sin(t*4+j*2)*.067; p.y-=.05*j; p.z+=Math.cos(t*4+j*2)*.067;
        mark(sparks,p,.009+.006*Math.cos(j+t*7),0xffff98);
      }
    }
    for(const h of s.hands){
      if(!h.held) {
        if((s.phase==='ready' || s.phase==='dance'&&s.age>1.66 || s.phase==='play') && h.refill<=0 && h.supplyScale>.7){
          const f=t*2+h.sign;
          p.copy(h.supply);
          p.x+=.079*Math.cos(f);p.y+=.024-.024*Math.sin(f)+.023*h.near;p.z+=.073*Math.sin(f);
          mark(sparks,p,(.013+.006*h.near)*(.55+.45*Math.cos(t*4.4)),cream);
        }
        continue;
      }
      if(h.guide.lengthSq()<.006) {
        // A short outward sweep invites a flick. A full parabola appears
        // only once we have a throw velocity to predict.
        const f=(t*1.6)%1;
        p.copy(h.held.p);p.z-=.1+.071*f;p.y+=.025*Math.sin(f*pi);
        mark(sparks,p,.01*Math.sin(pi*f),cream);
        continue;
      }
      for(let i=1;i<=12;i++){
        const f=i*.036;
        p.copy(h.held.p).addScaledVector(h.guide,f); p.y-=G*f*f*.5;
        if(p.z<.03) break;
        mark(beads,p,.0055*(1-i*.033),i%3?cream:h.held.color);
      }
    }
    if(s.phase==='dance' && s.age>.36 && s.age<1.56) {
      for(let j=0;j<15;j++){
        const k=((s.age-.36)*1.4+j*.317)%1, a=j*2.4;
        p.copy(s.prizeStart);
        p.x+=Math.cos(a)*(.04+.13*k);p.z+=Math.sin(a)*.072;p.y+=k*.26;
        mark(sparks,p,.018*Math.sin(k*pi)*smooth((1.56-s.age)*3),j%2?cream:gold);
      }
    }
    if(s.phase==='dance' && s.age>.83 && !s.prizeHand) {
      for(let j=0;j<6;j++){
        const a=t*2.1+j*pi/3;
        p.copy(s.prize); p.x+=Math.cos(a)*.104;p.y+=Math.sin(3*a)*.026;p.z+=Math.sin(a)*.104;
        mark(sparks,p,.009,gold);
      }
    }
    flush(beads); flush(sparks); flush(bubbles);
  }
  return {burst,update};
}
