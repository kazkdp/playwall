import {Vector3} from '@iwsdk/core';
import {props} from './props.js';
import {hold,ramp} from './chart.js';
import {lessons,stars,ink,gates,ride,flight,touched,reachGate,gateCheck} from './route.js';

export function voyage(root,pane,sound,spray){
  const {make,pirateAt,pirate}=props(root,pane);
  const first=make('star'),example=make('ink'),plank=make('beam'),hat=make('bucket');
  const prizes=Array.from({length:8},()=>make('star'));
  const hoops=Array.from({length:4},()=>make('hoop'));
  const banks=Array.from({length:4},()=>({reef:make('reef'),wreck:make('ribs')}));
  const beam=make('beam'),buoy=make('buoy');
  const power=ride(),checks=gates.map(()=>({}));
  const pool=Array.from({length:4},()=>({
    star:make('star'),ink:make('ink'),prev:new Vector3(),origin:new Vector3(),impact:new Vector3(),
  }));
  const all=[first,example,plank,hat,beam,buoy,pirate,...prizes,...hoops,...banks.flatMap(p=>[p.reef,p.wreck]),
    ...pool.flatMap(p=>[p.star,p.ink])];
  const hand=new Vector3(),centre=new Vector3(),spark=new Vector3();
  let last=-10,distance=0,rebound=-10,fire=-10;
  function interrupt(){
    power.reset();last=-10;
    for(const c of checks)c.x=c.y=null;
  }
  function reset(){
    interrupt();distance=0;rebound=fire=-10;
    for(const m of all)m.visible=false;
    for(const q of pool)q.event=null;
    for(const c of checks)Object.assign(c,{hit:false,x:null,y:null});
  }
  function show(m,scale,x,y,z){
    m.visible=scale>.001;
    m.scale.setScalar(scale);m.position.set(x,y,z);
  }
  function demo(b,hero,input,eye){
    const a=input.anchor;
    hero.sides[1].hand.localToWorld(hand.set(0,29,23)).applyMatrix4(pane.inverseGlass.value);
    const d=lessons.star;
    if(b>=d.start&&b<d.end){
      const k=ramp(b,d.start,d.hit);
      show(first,.092*hold(b,d.start,d.start+1,d.hit,d.end),a.x+.38,a.y+.61*a.scale,a.z+.11);
      first.position.lerp(hand,k);first.rotation.z=.35*Math.sin(b*2);
      if(last<d.hit&&b>=d.hit){spray.toss(hand,17,.073);sound.pop(3,1);}
    }
    const g=lessons.duck;
    if(b>=g.start&&b<g.end){
      const k=ramp(b,g.start,g.hit+1);
      show(plank,.55*hold(b,g.start,g.start+1,g.hit+.5,g.end),a.x,a.y+.393*a.scale,Math.min(eye.z-.31,a.z-.56+.83*k));
      plank.material.uniforms.lit.value=ramp(b,g.hit-.4,g.hit);
    }
    // A bucket comes loose on the second pass and wobbles off his helmet.
    if(b>=289&&b<295){
      hero.head.localToWorld(centre.set(0,121,0)).applyMatrix4(pane.inverseGlass.value);
      const off=ramp(b,292,295);
      show(hat,a.scale*hold(b,289,290,294,295),centre.x-.48*off,
        centre.y+.44*(1-ramp(b,289,290.8))+.1*off,centre.z);
      hat.rotation.z=.21*Math.sin(6*b)+4*off;
    }
    const s=lessons.block;
    if(b>=s.start&&b<s.end){
      const k=ramp(b,s.start+.6,s.hit)*(1-ramp(b,s.hit,s.end));
      show(example,.073*hold(b,s.start+.6,s.start+1.5,s.hit+.8,s.end),...pirate.position);
      example.position.lerp(hand,k);example.rotation.z=.26*Math.cos(4*b);
      if(last<s.hit&&b>=s.hit){spray.toss(hand,18,.06);sound.cleared(1);rebound=b+1.7;}
    }
  }
  function travel(b,dt,eye,base,input,state,fit){
    const {current}=input;
    const ride=power.tick(b,input.hands,eye,fit.depth,dt,input.stroke);
    state.ride=ride;
    const wreck=hold(b,269,273,310,317);
    const motion=ride?1:Math.max(wreck,.74*hold(b,54,56,100,104),hold(b,317,321,348,352),hold(b,488,490,502,504));
    const zoom=ride?hold(ride.u,3.6,4.6,7.4,9):0;
    const fast=ride?.start===504;
    const speed=.62+current.energy*.7+zoom*(ride?.boost?2.5:1.12)+(fast?1:0);
    distance+=dt*speed*motion;
    for(let i=0;i<banks.length;i++){
      const z=(distance+i*1.55)%6.2-6.2;
      const span=motion*hold(z,-6.2,-5.4,-1.1,-.36);
      const m=wreck?banks[i].wreck:banks[i].reef;
      show(m,span,.1*Math.sin(z+distance*.25),-.12,z);
    }
    if(!ride)return;
    const {u,boost,mask,fire}=ride;
    if(fire){
      state.zooms++;input.reply=1;sound.flourish();current.ribbon=b;
      for(const h of input.hands)if(h.linked)spray.toss(h,13,.045);
    }
    if(fast){
      // Bring the rescued stars back around the last tunnel. A few
      // always join in, including on a completely hands-free trip.
      const total=3+Math.min(5,Math.floor(state.stars/5));
      for(let i=0;i<total;i++){
        const a=6.283*i/total+.64*u,m=prizes[i],r=.34+.19*ramp(u,4,7);
        show(m,.067*hold(u,3.2,4.6,6.9,7.95),base.x+r*Math.cos(a),base.y-.17+r*Math.sin(a),
          Math.min(eye.z-.56,-1.7+(base.z+1.13)*ramp(u,3.2,7)));
        m.rotation.z=.49*Math.sin(b+i);
      }
    }
    for(let i=0;i<hoops.length;i++){
      const m=hoops[i],t=u-(fast?.68:1.2)*i;
      const a=ramp(t,2.1,6.85);
      const scale=hold(t,0,1.7,5.97,7.2);
      if(!scale)continue;
      const z=Math.min(eye.z-.48,-2.75+(base.z+2.26)*a);
      // An open centre and a fixed camera. Only the water and rings move.
      show(m,scale*(.46+.23*a),base.x*a,(base.y-.17)*a,z);
      m.rotation.z=t*.69;
      m.material.uniforms.lit.value=boost?1:mask===3?.66:mask?.32:0;
    }
  }
  function obstacles(b,dt,base,eye,state,input){
    for(let i=0;i<gates.length;i++){
      const g=gates[i],c=checks[i];
      if(b<g.at-5||b>=g.at+1.15)continue;
      const m=g.side?buoy:beam;
      const {x,y,z,scale}=reachGate(g,b,eye,base);
      show(m,scale,x,g.side?y-.18:y,z);
      m.rotation.z=g.side?g.side*.37*Math.sin((b-g.at)*1.33):.033*Math.sin(b);
      if(!c.hit&&gateCheck(c,g,b,eye,dt)){
        c.hit=true;
        if(g.side)state.dodges++;else state.ducks++;
        input.reply=1;sound.cleared(g.side||0);
        spray.toss(m.position,24,.19);
      }
      m.material.uniforms.lit.value=Number(c.hit);
      state.gate=g;
    }
  }
  function targets(list,block,b,base,eye,input,state,fit){
    for(let i=0;i<list.length;i++){
      const e=list[i];
      if(b<e.at-3||b>=e.at+2.15)continue;
      const q=pool[i%pool.length],m=block?q.ink:q.star,p=m.position;
      const fresh=q.event!==e;
      if(fresh){
        q.event=e;q.hit=-1;
        if(block){q.origin.copy(pirate.position);fire=b;}
        else q.origin.set(e.side*.23,.025,-1.08);
      }
      if(q.hit<0){
        q.prev.copy(p);
        flight(p,e,b,base,eye,fit,q.origin);
        if(fresh||b-last>.55)q.prev.copy(p);
        const h=touched(e,b,p,q.prev,input.hands,input.tips,block);
        if(h){
          h.buzz?.(.16,28);q.hit=b;q.impact.copy(p);
          spray.toss(p,23,.06);input.reply=1;
          if(block){
            sound.cleared(e.side);state.blocks++;rebound=b+1.25;
          }else{
            sound.pop(state.stars++%8,e.side);
            if(state.stars%5===0){sound.flourish();input.duetAt=b;}
          }
        }else if(b>=e.at-.78&&b<e.at+1.25)state.pickup??={kind:block?'block':'star',p};
      }
      let size=e.radius*hold(b,e.at-3,e.at-2.4,e.at+1.1,e.at+2.15);
      if(q.hit>=0){
        const k=ramp(b-q.hit,0,block?1.3:.76);
        if(block){
          p.lerpVectors(q.impact,pirate.position,k);
          p.y+=.23*Math.sin(Math.PI*k);
          size*=1-k*k*k;
        }else{
          p.copy(q.impact);p.y+=k*.105;size*=(1+.6*Math.sin(k*5))*(1-k);
        }
      }
      m.scale.setScalar(size);m.visible=size>.001;
      m.rotation.set(.13*Math.cos(b),.29*Math.sin(b*2+i),.21*Math.sin(b+i)+(q.hit>=0?6*(b-q.hit):0));
    }
  }
  function update(dt,b,base,eye,input,state,hero,fit){
    for(const m of all)m.visible=false;
    state.gate=state.pickup=null;
    pirateAt(b,hold(b-rebound,-.33,.1,.36,1.5),hold(b-fire,-.1,.16,.41,.8));
    travel(b,dt,eye,base,input,state,fit);
    demo(b,hero,input,eye);obstacles(b,dt,base,eye,state,input);
    targets(stars,false,b,base,eye,input,state,fit);
    targets(ink,true,b,base,eye,input,state,fit);
    if(last<rebound&&b>=rebound&&pirate.visible){
      sound.pop(4);spray.toss(spark.copy(pirate.position).setZ(.04),15,.12);
    }
    last=b;
  }
  return {reset,interrupt,update};
}
