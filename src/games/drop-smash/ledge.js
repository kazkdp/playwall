import { Quaternion, Vector3 } from 'three';
import { clamp, slope } from './layout.js';

// The loaded ledge. Props here have no solver body: they are discs, or three
// discs in a row for a bottle on its side, that an open hand shoves about and
// that shove each other. Only the back edge is open, so nothing leaves until
// a push carries it over. A light push still lets a round thing roll.
const vertical=new Vector3(0,1,0), reach=.065;
const sideways=new Quaternion(0,0,Math.SQRT1_2,Math.SQRT1_2);

export function ledgeBoard(s,send){
  const {L}=s, hands=[0,1].map(()=>({on:false,at:0,points:[new Vector3(),new Vector3(),new Vector3()],n:0,v:new Vector3(),last:new Vector3()}));
  const spin=new Quaternion(), axis=new Vector3(), d=new Vector3();
  const top=b=>b.goal.y+(b.stands?b.m.half:b.m.r);
  // Offset of disc k (-1, 0, 1) from the middle of the prop.
  const at=(b,k)=>k*b.reach;
  function settle(b){
    b.goal.y=slope*b.goal.z+(b.stands?b.m.half:b.m.r)+.003;
    b.goalQ.setFromAxisAngle(vertical,b.yaw);
    if(!b.stands)b.goalQ.multiply(sideways).multiply(spin.setFromAxisAngle(vertical,b.turned));
  }
  function place(b,x,z){
    const {m}=b, long=m.neck>0||b.type==='mug';
    axis.set(0,1,0).applyQuaternion(b.q);
    // Set down upright it stands, set down tilted it lies across the ledge.
    b.stands=long&&Math.abs(axis.y)>.8;
    b.reach=long&&!b.stands?Math.max(0,m.half-m.r):0;
    b.yaw=b.stands||!long?0:clamp(Math.atan2(-axis.z,axis.x)%Math.PI,-.25,.25);
    b.turned=0;b.shoved=0;b.arrived=s.clock;b.drift.setScalar(0);b.whirl=0;
    b.goal.set(x,0,z);fence(b);settle(b);
    b.mode='perch';b.handled=s.clock+.4;b.v.setScalar(0);b.w.setScalar(0);
  }
  const recent=b=>b.shoved>0&&s.clock<b.shoved+1.5;
  function fence(b){
    const ex=Math.abs(Math.cos(b.yaw))*b.reach+b.m.r;
    b.goal.x=clamp(b.goal.x,L.min+ex,L.max-ex);
    // The edge is only open to a prop that has been pushed.
    b.goal.z=Math.min(b.goal.z,L.front-b.m.r-.012);
    if(s.clock>=b.shoved)b.goal.z=Math.max(b.goal.z,b.m.r*.7+.012);
  }
  // Palm and fingertip in ledge coordinates, or nothing when the hand is away
  // or closed.
  function hand(i,palm,tip){
    const h=hands[i], dt=s.clock-h.at;
    if(!palm){h.on=false;return;}
    if(!h.on){h.v.setScalar(0);h.on=true;}
    else if(dt>0)h.v.lerp(d.subVectors(palm,h.last).divideScalar(dt).clampLength(0,3),.5);
    else return;
    h.last.copy(palm);h.at=s.clock;
    h.points[0].copy(palm);h.n=1;
    if(tip){h.points[1].copy(tip);h.points[2].lerpVectors(palm,tip,.5);h.n=3;}
  }
  // Move a prop at one of its discs. Off-centre contact also turns it.
  function nudge(b,k,nx,nz,far,share=1){
    const ox=Math.cos(b.yaw)*at(b,k), oz=-Math.sin(b.yaw)*at(b,k);
    const arm=b.reach?(oz*nx-ox*nz)/(b.reach+b.m.r):0;
    const part=far*share/(1+2.2*arm*arm);
    b.goal.x+=nx*part;b.goal.z+=nz*part;
    if(b.reach)b.yaw=clamp(b.yaw+2.2*arm*part/(b.reach+b.m.r),-.9,.9);
  }
  function push(tick){
    const wide=reach/L.size;
    for(const h of hands)if(h.on&&s.clock-h.at<.06){
      const speed=Math.hypot(h.v.x,h.v.z);
      if(speed<.08)continue;
      for(const b of s.pool)if(b.mode==='perch'&&s.clock>=b.handled){
        let far=0,nx=0,nz=0,disc=0;
        for(let j=0;j<h.n;j++){
          const p=h.points[j];
          if(p.y>top(b)+wide||p.y<slope*p.z-.09)continue;
          for(let k=b.reach?-1:0;k<=(b.reach?1:0);k++){
            const x=b.goal.x+Math.cos(b.yaw)*at(b,k)-p.x, z=b.goal.z-Math.sin(b.yaw)*at(b,k)-p.z;
            const gap=Math.hypot(x,z);
            if(gap>b.m.r+wide)continue;
            // Lean the push toward where the hand is going, so a bottle does
            // not slip off to the side of a fingertip.
            const u=.45*x/(gap||1)+.55*h.v.x/speed, v=.45*z/(gap||1)+.55*h.v.z/speed, n=Math.hypot(u,v)||1;
            const go=(h.v.x*x+h.v.z*z)/(gap||1);
            if(go>far){far=go;nx=u/n;nz=v/n;disc=k;}
          }
        }
        if(far<.06)continue;
        nudge(b,disc,nx,nz,Math.min(far,1.35)*tick);
        if(!(b.shoved>s.clock-.5))s.stats.pushes++;
        if(nz<0)b.shoved=s.clock+.6;
      }
    }
  }
  function apart(a,b,crowded){
    const far=a.reach+b.reach+a.m.r+b.m.r;
    if(Math.abs(a.goal.x-b.goal.x)>far||Math.abs(a.goal.z-b.goal.z)>far)return;
    let deep=0,nx=0,nz=0,ka=0,kb=0;
    for(let i=a.reach?-1:0;i<=(a.reach?1:0);i++)for(let j=b.reach?-1:0;j<=(b.reach?1:0);j++){
      const x=b.goal.x+Math.cos(b.yaw)*at(b,j)-a.goal.x-Math.cos(a.yaw)*at(a,i);
      const z=b.goal.z-Math.sin(b.yaw)*at(b,j)-a.goal.z+Math.sin(a.yaw)*at(a,i);
      const gap=Math.hypot(x,z), over=a.m.r+b.m.r-gap;
      if(over>deep){deep=over;ka=i;kb=j;if(gap>1e-4){nx=x/gap;nz=z/gap;}else{nx=0;nz=a.serial<b.serial?1:-1;}}
    }
    if(!deep)return;
    const heavy=a.mass/(a.mass+b.mass), step=Math.min(deep,.005);
    nudge(a,ka,-nx,-nz,step,1-heavy);nudge(b,kb,nx,nz,step,heavy);
    // A push travels through the load, so the back row sends the front row.
    if(a.shoved>s.clock&&nz<-.2)b.shoved=Math.max(b.shoved,a.shoved);
    if(b.shoved>s.clock&&nz>.2)a.shoved=Math.max(a.shoved,b.shoved);
    // Setting one more on a full ledge squeezes something over the edge.
    if(crowded&&deep>.008&&s.clock-Math.max(a.arrived,b.arrived)<.5)(a.goal.z<b.goal.z?a:b).shoved=s.clock+.2;
  }
  function step(tick){
    let area=0;
    const load=[];
    for(const b of s.pool)if(b.mode==='perch'){
      load.push(b);area+=4*(b.reach+b.m.r)*b.m.r;
      b.before.copy(b.goal);b.wasYaw=b.yaw;
      b.goal.x+=b.drift.x*tick;b.goal.z+=b.drift.z*tick;
    }
    if(!load.length)return;
    push(tick);
    const crowded=area>.92*(L.max-L.min)*(L.front-.03);
    for(let n=0;n<4;n++){
      for(let i=1;i<load.length;i++)for(let j=0;j<i;j++)apart(load[i],load[j],crowded);
      for(const b of load)fence(b);
    }
    for(const b of load){
      b.drift.subVectors(b.goal,b.before).divideScalar(tick);b.drift.y=0;
      const round=!b.stands, speed=b.drift.length();
      // Making room for a newcomer is not a push.
      if(!recent(b))b.drift.multiplyScalar(.5);
      else if(speed>0)b.drift.multiplyScalar(Math.max(0,1-(round?.3:3.4)*tick/speed)).clampLength(0,1.35);
      if(b.reach||round)b.turned+=(b.goal.z-b.before.z)/b.m.r;
      settle(b);
      const early=s.clock-b.arrived<.3?.16:.6;
      b.p.lerp(b.goal,early);b.q.slerp(b.goalQ,early);
      if(b.goal.z<=0){
        b.p.copy(b.goal);b.q.copy(b.goalQ);
        const u=clamp(-b.drift.z,.5,1.3);
        b.v.set(clamp(b.drift.x,-.5,.5),0,-u);
        if(round)b.w.set(-u/b.m.r,0,-b.v.x/b.m.r);else b.w.set(-1.5-2*u,0,-b.v.x*3);
        send(b);
      }else if(recent(b)&&s.clock>b.shoved+.1&&b.goal.z<=b.m.r*.7+.013){
        // Left teetering on the edge by a half-hearted push.
        b.shoved=s.clock+.4;b.drift.z=Math.min(b.drift.z,-.3);
      }
    }
  }
  return {place,hand,step};
}
