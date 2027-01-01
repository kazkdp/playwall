import { Color, DynamicDrawUsage, InstancedMesh, Matrix4, MeshBasicMaterial, Shape,
  ShapeGeometry, DoubleSide, Vector3 } from '@iwsdk/core';
import { oval, group, mesh, ring, lit, badge, paint, ink, cream, gold, aqua, coral, tau, stencil } from './toys.js';
import { beat, clamp, smooth, targetZ, contact, species, cues } from './score.js';

function shoalPool(parent,geometry,inside,capacity,paletteOverride=null) {
  const material=new MeshBasicMaterial({side:DoubleSide,...(inside?stencil:{})});
  const pool=new InstancedMesh(geometry,material,capacity);
  pool.frustumCulled=false; pool.count=0; parent.add(pool);
  pool.instanceMatrix.setUsage(DynamicDrawUsage);
  const mat=new Matrix4(), c=new Color();
  const slots=Array.from({length:capacity},()=>({age:1,life:0,x:0,y:0,z:0,dx:0,dy:0,dz:0,r:0}));
  const palette=paletteOverride??(inside?[0xffffff,0x8cf9ff,0x41baff]:[aqua,0xffffff,0xb5fbff,gold,coral,0xe353ff]);
  let cursor=0;
  for(let i=0;i<capacity;i++)pool.setColorAt(i,c.setHex(palette[i%palette.length]));
  return {
    burst(p,count,fan=false){
      for(let i=0;i<count;i++){
        const k=slots[cursor++%capacity], a=i*2.4;
        k.age=0; k.life=(fan?.97:.43)*(.75+.34*Math.random());
        k.x=p.x;k.y=p.y;k.z=p.z;
        k.dx=Math.cos(a)*(fan?1.15:.44)*Math.random();
        k.dy=(fan?1.24:.37)+Math.sin(a)*(fan?.62:.48);
        k.dz=-Math.random()*.17;
        k.r=(fan?.033:.015)*(.37+.82*Math.random());
      }
    },
    clear(){for(let i=0;i<capacity;i++)slots[i].life=0;pool.count=0;},
    update(dt,eye){
      pool.count=0;
      for(let i=0;i<capacity;i++){
        const p=slots[i];
        if(p.age>=p.life)continue;
        p.age+=dt;
        const t=p.age, k=1-clamp(t/p.life)**2;
        const x=p.x+p.dx*t, y=p.y+p.dy*t-1.75*t*t;
        const z=inside?p.z+p.dz*t:Math.min(Math.max(.017,p.z+p.dz*t),targetZ(eye.z,x-eye.x,y-eye.y));
        if(!inside && z<=0)continue;
        mat.makeRotationZ(i*3+t*9);mat.multiplyScalar(p.r*k);
        mat.elements[15]=1;mat.setPosition(x,y,z);pool.setMatrixAt(pool.count++,mat);
      }
      if(pool.count)pool.instanceMatrix.needsUpdate=true;
    }
  };
}
export function spray(parent,world){
  const bubbles=shoalPool(parent,oval(1,1,1,7),false,64);
  const waves=shoalPool(world,oval(1,1.7,1,7),true,64);
  const s=new Shape();s.moveTo(-1,-.69);s.lineTo(-1,.69);s.lineTo(-.45,.19);
  s.quadraticCurveTo(.39,.89,1,0);s.quadraticCurveTo(.39,-.89,-.45,-.19);s.closePath();
  const confetti=shoalPool(parent,new ShapeGeometry(s,4),false,92);
  const stars=shoalPool(parent,badge(1,.1),false,24,[0xffcd17,0xffee6e]);
  const splashPoint=new Vector3(.4,-.223,-.85);
  return { bubbles,stars,
    splash(){waves.burst(splashPoint,64,true);},
    party(p){confetti.burst(p,92,true);},
    clear(){bubbles.clear();waves.clear();confetti.clear();stars.clear();},
    update(dt,eye){bubbles.update(dt,eye);waves.update(dt,eye);confetti.update(dt,eye);stars.update(dt,eye);}
  };
}

// Blue tang bonus bubbles hang back in the same lane. Use an open centre
// and glints instead of sorting transparent glass on a headset.
function extras(parent,base,head,fx){
  const p=paint();
  p.add(ring(.04,.0026),aqua);
  p.add(ring(.035,.0013),cream,0,0,.006);
  p.add(oval(.012,.006,.005,8),0xffffff,-.017,.022,.008,.56);
  p.add(oval(.006,.004,.004,8),0x64f6ff,.018,-.019,.008);
  p.add(badge(.014,.002),gold);
  const orbs=p.build(), material=lit(0xffffff);
  material.vertexColors=true;
  const bubbles=Array.from({length:6},()=>({m:mesh(parent,orbs,material),t:-10,x:0,y:0,z:0}));
  p.add(oval(.043,.023,.018,10),0x8affef);
  p.add(oval(.016,.024,.008,8),coral,-.04,0,0);
  p.add(oval(.007,.007,.005,8),ink,.024,.005,.016);
  p.add(oval(.011,.008,.005,8),gold,-.007,0,.017);
  const baby=p.build();
  const school=Array.from({length:6},()=>({m:mesh(parent,baby,material),t:-10,from:new Vector3()}));
  let next=0;
  function spawn(i,at,time){
    if(i===1){
      for(let j=0;j<2;j++){
        const o=bubbles[next++%bubbles.length];
        o.t=time+j*.14;
        o.x=at.x+(j?.065:-.065);o.y=at.y;o.z=at.z;
      }
    }
    if(i===3){
      for(let j=0;j<school.length;j++){
        const s=school[j];
        s.t=time+.034*j;s.from.copy(at);
      }
    }
  }
  function update(time,l,r,state){
    state.bubbleTarget=null;
    for(let j=0;j<bubbles.length;j++){
      const o=bubbles[j],u=(time-o.t)/1.52,m=o.m,at=m.position;
      m.visible=false;
      if(u<0||u>=1)continue;
      at.x=o.x+.024*Math.sin(u*7+j);
      at.y=Math.min(base.y-.017,o.y+.04+u*.134);
      at.z=Math.min(o.z,targetZ(head.z,at.x-head.x,at.y-head.y));
      if(at.z<=.03)continue;
      m.visible=true;
      m.scale.setScalar(smooth(u*9)*smooth((1-u)*9)*(1+.1*Math.sin(18*u)));
      if(u<.18)continue;
      state.bubbleTarget=at;
      const hand=l.speed>.04&&contact(l,at,.075,false)?l:r.speed>.04&&contact(r,at,.075,false)?r:null;
      if(hand){
        o.t=-10;m.visible=false;fx.collect(at,hand);state.bubbleTarget=null;
      }
    }
    for(let j=0;j<school.length;j++){
      const s=school[j],m=s.m,u=(time-s.t)/.71;
      m.visible=u>=0&&u<1;
      if(!m.visible)continue;
      const d=j%2?1:-1,at=m.position;
      at.x=s.from.x+d*u*(.27+.038*j);
      at.y=s.from.y+.104*Math.sin(u*Math.PI)+u*(j-2.5)*.046;
      at.z=Math.min(s.from.z-.115*u,targetZ(head.z,at.x-head.x,at.y-head.y));
      m.visible=at.z>.022;
      m.rotation.z=.26*Math.sin(u*14+j);
      m.scale.set(d*(1-u*u),1-u*u,1);
    }
  }
  function clear(){
    for(let i=0;i<bubbles.length;i++){
      bubbles[i].t=school[i].t=-10;
      bubbles[i].m.visible=school[i].m.visible=false;
    }
  }
  clear();
  return {spawn,update,clear};
}

export function barrage(parent,world,base,head,w,act,fx) {
  const scale=world.scale.x,lanes=Math.min(.235,w*.235);
  const bonus=extras(parent,base,head,fx);
  const pool=Array.from({length:6},(_,i)=>{
    const root=group(parent);root.visible=false;
    const target=mesh(parent,ring(.114,.0034,32),lit(i===4?0xffaf0e:0xffec70));
    target.visible=false;
    if(i===4){
      const p=paint();
      for(let j=0;j<5;j++){
        const a=j*tau/5;
        p.add(badge(.019,.004),gold,.115*Math.cos(a),.115*Math.sin(a),0,a);
      }
      p.at(target,target.material);
    }
    return {root,target,t:-1,lane:0,active:false,hit:-1,at:new Vector3(),aim:new Vector3()};
  });
  function launch(event){
    const f=pool[event.slot];
    f.root.visible=f.active=true;
    f.t=event.t;f.lane=event.lane;f.hit=-1;f.style=event.style;
    f.cap=false;f.trick=false;
    f.aim.x=base.x+lanes*f.lane;
    f.aim.y=base.y-(event.lane?.184:.143);
    f.aim.z=targetZ(base.z,f.aim.x-base.x,f.aim.y-base.y);
  }
  // A clownfish takes two arcs. The first ends on the *moving* hat.
  function back(f,i,elapsed){
    const p=f.root.position,rot=f.root.rotation,from=f.at;
    const hat=i===0||f.trick,via=hat?.39:0;
    if(hat&&elapsed>=via&&!f.cap){
      f.cap=true;from.copy(act.hat);
      fx.bounce(f.trick);
    }
    const q=clamp(f.cap||!hat?(elapsed-via)/.42:elapsed/via);
    const to=hat&&!f.cap?act.hat:act.nose;
    p.lerpVectors(from,to,q);
    p.y+=(hat?.20:.145)*Math.sin(Math.PI*q);
    rot.z=elapsed*(hat?-14:10);rot.y=elapsed*12;
    if(q>=1&&(!hat||f.cap)){
      f.active=false;fx.bonk(i);
    }
    return 1-.58*clamp(elapsed/(via+.42));
  }
  // Reuse the whole cast for a bow behind the glass after the splash.
  function curtain(age) {
    for(let i=0;i<pool.length;i++){
      const m=pool[i].root,u=(age-.23-i*.31)/1.32;
      m.visible=u>0&&u<1;
      if(!m.visible)continue;
      const dir=i%2?1:-1;
      m.position.set((.43+dir*(u-.5)*.61)*scale,world.position.y+(-.34+.62*Math.sin(Math.PI*u))*scale,-.8*scale);
      m.rotation.set(0,dir>0?0:Math.PI,(.5-u)*2.62);
      m.scale.setScalar(1.18);
    }
  }
  function update(time,left,right,state) {
    let first=Infinity;
    state.strike=false;state.fish=null;
    if(state.phase==='outro'){curtain(time-cues.outroStart);return;}
    bonus.update(time,left,right,state);
    for(let i=0;i<pool.length;i++){
      const f=pool[i];
      if(!f.active)continue;
      const slow=f.style!=='normal',puff=i===2;
      const u=(time-f.t)/beat/(slow?2.16:1),p=f.root.position,end=f.aim;
      const z=Math.min(end.z,targetZ(head.z,end.x-head.x,end.y-head.y));
      const rot=f.root.rotation;
      let size=1;
      f.target.visible=false;
      if(f.hit>=0){
        size=back(f,i,time-f.hit);
      } else if(u<1.94){
        const q=smooth(u/.98),jump=Math.sin(q*Math.PI);
        p.set(.375*scale*(1-q)+end.x*q,(world.position.y+.042*scale)*(1-q)+end.y*q+.12*jump,
          -.79*scale*(1-q)+z*q);
        if(i===5)p.x+=.147*jump*Math.sin(u*11.4);
        rot.z=.18*Math.sin(tau*u)+.24*jump;
        rot.y=(f.lane>0?Math.PI:0)-.21*Math.sin(u*6);
        size=.86+.18*q+.055*Math.cos(u*tau);
        if(puff)size+=smooth(u)*(slow?.71:.21);
        p.z=Math.min(p.z,targetZ(head.z,p.x-head.x,p.y-head.y));
        if(u>.64&&p.z>.024){
          const r=puff?size:1;
          f.target.visible=true;
          f.target.position.copy(p);f.target.position.z-=.014;
          f.target.scale.setScalar((1+.077*Math.cos(u*tau))*r);
          f.target.rotation.z=time*2;
          const hand=contact(left,p,.135*r)?left:contact(right,p,.135*r)?right:null;
          const demo=f.style==='practice'&&u>=1.72;
          if(hand||demo){
            f.hit=time;f.at.copy(p);f.target.visible=false;
            // The Captain sometimes gets in the way of a returning fish.
            f.trick=!!hand&&i===5&&Math.random()<.47&&!state.cue;
            if(hand)bonus.spawn(i,p,time);
            fx.hit(p,f.lane,hand,i);
            if(puff)f.active=false;
          } else if(f.t<first){
            first=f.t;state.strike=true;state.fish=species[i];
            state.target.x=p.x;state.target.y=p.y;state.target.z=p.z;
          }
        }
      } else {
        const q=smooth((u-1.94)/.88);
        p.set(end.x+f.lane*q*.13,end.y*(1-q)+(world.position.y-.26*scale)*q,z-(.73+z)*q);
        rot.z=-1.7*q;size=(1-.65*q)*(puff?(slow?1.71:1.21):1);
        if(q>=1)f.active=false;
      }
      p.z=Math.min(p.z,targetZ(head.z,p.x-head.x,p.y-head.y));
      f.root.scale.setScalar(size);f.root.visible=f.active;
    }
  }
  return { roots:pool.map(f=>f.root),launch,update,clear(){
    bonus.clear();
    for(let i=0;i<pool.length;i++)pool[i].active=pool[i].root.visible=pool[i].target.visible=false;
  }};
}
