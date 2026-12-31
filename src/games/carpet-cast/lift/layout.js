import {Vector3} from 'three';
import {clamp, clear, finite, ease} from '../placement.js';

// The hoist axis is vertical. A free bearing under the hook lets the
// basket keep its discharge rail parallel to the glass.
export function axis(p,l,turn){
  const a=turn*l.arc;
  p.x=l.base.x-(l.close?-1:1)*l.side*l.arm*Math.cos(a);
  p.z=l.base.z-l.arm*Math.sin(a);
  return p;
}

export function track(p,l,u){
  const a=l.inlet,b=l.exit;
  p.x=a.x+(b.x-a.x)*ease(u);
  p.y=a.y+(b.y-a.y)*(.72*u+.28*ease(u));
  p.z=a.z+(b.z-a.z)*u;
  return p;
}

// Fixed length gimbal with a sideways branch at the top of its gate.
export function knob(p,l,lift,turn){
  const y=.095*(2*lift-1);
  if(l.remote)return p.set(-l.side*.107*turn,y,0).add(l.pivot);
  if(l.close){
    const x=-l.side*(.172+.105*turn);
    return p.set(x,y,-Math.sqrt(.319**2-x*x-y*y)).add(l.pivot);
  }
  const x=-l.side*(.085+.108*turn);
  return p.set(x,y,Math.sqrt(.319**2-x*x-y*y)).add(l.pivot);
}

export function headClear(l,eye){
  if(!finite(eye)||eye.y<l.hole.y+.5)return false;
  for(const b of l.guards){
    const dy=eye.y-clamp(eye.y,b.bottom,b.y);
    if((eye.x-b.x)**2+dy*dy+(eye.z-b.z)**2<(b.r+.225)**2)return false;
  }
  return true;
}

export function fits(s,l){
  if(!Number.isFinite(s.floor)||Math.abs(s.floor-l.hole.y)>.018||s.ceilY<l.top+.088)return false;
  // Only the receiving trough can cross the aperture plane.
  const mouth={...s,edges:s.edges.filter(([a,b])=>Math.max(a.z,b.z)>s.glass+.075)};
  for(const b of l.guards){
    if(!clear(b.mouth?mouth:s,b.x,b.y,b.z,b.r,b.floor))return false;
    if(!b.floor&&b.bottom<b.y){
      for(let y=b.bottom;y<b.y;y+=b.r)if(!clear(s,b.x,y,b.z,b.r))return false;
    }
  }
  return true;
}

function sizeUp(s,eye,side,r,dx,depth,angle){
  const floor=s.floor, h=eye.y-floor;
  const half=Math.min(.273,r*.55), radius=half*Math.SQRT2+.032;
  const base=new Vector3(eye.x+dx*side,floor,eye.z-depth);
  const close=angle>1.5,arm=r*1.08+.198;
  const hole={x:base.x-(close?-1:1)*side*arm,y:floor,z:base.z,r};
  hole.sx=(hole.x-eye.x)/h;hole.sz=-depth/h;
  const pivot=base.clone();pivot.y=eye.y-.405;
  const l={close,base,arm,side,hole,pivot,arc:angle,half,guards:[],width:s.width,height:s.height,glass:s.glass};
  const dock=axis(new Vector3(),l,1);
  if((close&&base.z-arm<half+.05)||hole.z-r*1.08<s.z0||Math.hypot(hole.x-eye.x,depth)<r+.17||
     dock.z<half+.075||Math.abs(dock.x)>s.width*.49+.28||
     radius>r*.925||pivot.y<floor+.23)return;
  const width=l.trough=Math.min(.128,half*.64,s.width*.24);
  const end=clamp(dock.x*.36,-s.width*.22,s.width*.22);
  const low=Math.max(-s.height*.5+.115,floor+.19);
  const drop=half*.88+.062;
  const length=dock.z-.025-s.glass;
  const high=Math.max(low+drop+.075,Math.min(eye.y-.145,low+drop+length*.47));
  const sling=half*1.16+.058;
  const top=Math.max(high+sling+.19,pivot.y+.415);
  if(top+.1>s.ceilY||high>eye.y+.32||low+.11>s.height*.5||
     Math.abs(end)+width+.045>s.width*.5||Math.abs(end-dock.x)>length*.94)return;
  Object.assign(l,{high,top,sling,bottom:floor-.207,
    inlet:new Vector3(dock.x,high-drop,dock.z-.025),
    exit:new Vector3(end,low,s.glass-.115)});
  const p=new Vector3();
  function guard(v,r,bottom=v.y,ground=false,mouth=false){
    l.guards.push({x:v.x,y:v.y,z:v.z,r,bottom,floor:ground,mouth});
  }
  guard(p.set(hole.x,floor+.22,hole.z),r*1.08,floor,true);
  guard(p.copy(base).setY(top-.16),.164,floor,true);
  for(let i=0;i<=10;i++){
    const u=i/10;
    axis(p,l,u).y=high+.05;
    guard(p,radius,u===0?floor:high-half*.93);
    guard(p.setY(top),.081,high);
    for(let j=1;j<6;j++){
      axis(p,l,u).y=top;
      p.lerp(base,j/6); p.y=top-j*.042;
      guard(p,.112,p.y-.16);
    }
    knob(p,l,u,0);
    if(p.distanceTo(eye)>.69)return;
    guard(p,.098);
    guard(knob(p,l,1,u),.098);
    guard(p.lerp(pivot,.52),.086);
  }
  // The upper lip of the flume must leave the entire vertical lift clear.
  if(hole.z-l.inlet.z<half+.06)return;
  for(let i=0;i<=24;i++){
    track(p,l,i/24);
    if(p.z>=s.glass-.025){
      guard(p,width+.05,p.y,false,true);
      if(p.z<s.glass+width+.05&&(Math.abs(p.x)+width+.04>s.width/2||
         p.y+.095>s.height/2||p.y-.067< -s.height/2))return;
    }
  }
  l.legs=[];
  for(const u of [.12,.59]){
    track(p,l,u);
    if(p.z<s.z0+.048)continue;
    for(const sign of [-1,1]){
      const foot=p.clone();foot.x+=sign*width*.82;
      if(Math.hypot(foot.x-hole.x,foot.z-hole.z)<r*1.08+.048)continue;
      l.legs.push(foot);guard(foot,.046,floor,true);
    }
  }
  if(!l.legs.length||!headClear(l,eye)||!fits(s,l))return;
  // Check the approach from either shoulder and hand clearance at both stops.
  for(const v of [knob(p,l,0,0).clone(),knob(p,l,1,0).clone(),knob(p,l,1,1).clone()]){
    for(let i=1;i<=6;i++){
      p.lerpVectors(eye,v,i/6);
      if(!clear(s,p.x,p.y,p.z,.075))return;
    }
  }
  return l;
}

export function layout(s,eye){
  if(!finite(eye)||!Number.isFinite(s.floor)||eye.y-s.floor<.69||s.width<.46||s.height<.32)return null;
  for(const r of [.485,.43,.37,.315,.266])for(const depth of [.63,.55,.71,.49])
    for(const dx of [.345,.26,.395])for(const side of [1,-1])for(const angle of [1.03,.85,1.21,.71]){
      const l=sizeUp(s,eye,side,r,dx,depth,angle);
      if(l)return l;
    }
  // At the hub's initial 79 cm spacing the ocean sits beside the
  // player. Face the grip inwards and sweep around the far side.
  for(const r of [.29,.26,.232])for(const depth of [.10,.055,.155])
    for(const dx of [.52,.46,.58])for(const side of [-1,1])for(const angle of [2.32,2.54,2.11]){
      const l=sizeUp(s,eye,side,r,dx,depth,angle);
      if(l)return l;
    }
  return null;
}
