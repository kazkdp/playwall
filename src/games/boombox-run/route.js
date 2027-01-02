// All appointments in game beats. Teach with a miniature prop at Bop's
// scale before sending a full-size one towards the player.
import {clamp,hold,ramp} from './chart.js';
import {contact,leaned,tryPop} from './score.js';

export const lessons={
  star:{start:49,hit:53,end:55},
  duck:{start:272,hit:276,end:279},
  block:{start:424,hit:429,end:431},
};
export const glides=[24,40,136,152,224,240,456,472,504];
export const gates=[
  {at:284},{at:290},{at:300,side:1},{at:308},
  {at:331,side:-1},{at:342,side:1},{at:484},
];
export const stars=[];
function trail(start,spacing,points){
  for(const [i,[x,drop]] of points.entries()){
    const at=start+i*spacing;
    stars.push({at,side:Math.sign(x),lane:x,drop,radius:.068});
  }
}
// Fins flap up and down, wiggles travel sideways. Follow the bubble
// growing on the right with the last few stars on the open side.
trail(58,3,[[.22,.12],[-.22,.3],[.22,.3],[-.22,.12],[.21,.22]]);
trail(73,3,[[-.3,.2],[.14,.23],[-.14,.23],[.3,.2],[-.25,.17]]);
trail(89,3,[[-.15,.32],[-.26,.22],[-.3,.105],[-.15,.14],[-.24,.27]]);
const sweep=[[.14,.23],[-.16,.17],[.25,.12],[-.29,.29]];
for(const b of [146,162,234,250,466])trail(b,2.3,sweep.slice(0,2));
trail(256,2,[[.14,.1],[.31,.22],[.17,.35],[-.18,.3],[-.25,.21],[-.17,.14],[-.12,.22]]);
trail(294,2,[[.26,.2],[-.16,.27]]);
trail(313,2,[[-.2,.28],[.19,.21]]);
trail(489,2.4,sweep.slice(1));
stars.sort((a,b)=>a.at-b.at);
export const ink=[434,438,442,446,450,454,500].map((at,i)=>({
  at,side:i%2?1:-1,lane:(i%2?1:-1)*(i===4?.13:.205),drop:i===2||i===5?.24:.151,radius:.085,
}));

export function coaching(b){
  const star=hold(b,50,52.8,53.45,55);
  let duck=hold(b,273,275,277,279);
  let sway=0;
  for(const g of gates){
    const demo=hold(b,g.at-4,g.at-2.45,g.at-.25,g.at+.85);
    if(g.side)sway-=g.side*demo;
    else duck=Math.max(duck,demo);
  }
  let shield=hold(b,425,427.6,429,431);
  for(const shot of ink)shield=Math.max(shield,hold(b,shot.at-3,shot.at-2,shot.at+.15,shot.at+1.2));
  let catchSide=0;
  // Leave the flaps, wiggles and sung circles intact. For the other
  // trails, reach on the child's side before the token comes into range.
  for(const e of stars){
    if(b<e.at-2.3)break;
    if(b>e.at+.1||e.at<88||e.at>=256&&e.at<=270)continue;
    catchSide=e.side*hold(b,e.at-2.3,e.at-1.2,e.at-.55,e.at+.1);
  }
  return {star,duck,sway,shield,catchSide};
}

// Palm-height destinations remain fixed relative to the invitation. A
// missed object shrinks and peels away before reaching the headset.
export function flight(out,e,b,base,eye,fit,origin){
  const u=ramp(b,e.at-3,e.at),late=ramp(b,e.at+1.15,e.at+2.15);
  const x=base.x+e.lane*(e.side<0?fit.left:fit.right);
  const y=base.y-e.drop*fit.size;
  const z=base.z-.365*fit.depth;
  out.x=origin.x+(x-origin.x)*u+e.side*.24*late;
  out.y=origin.y+(y-origin.y)*u+.082*Math.sin(u*Math.PI)+.16*late;
  out.z=Math.min(eye.z-.21-e.radius,origin.z+(z-origin.z)*u-.3*late);
  return out;
}
export function touched(e,b,p,prev,hands,tips,blocking){
  if(b<e.at-.78||b>e.at+1.25||p.z<.025)return;
  for(let i=0;i<hands.length;i++){
    const h=hands[i],tip=tips[i];
    // Blocking deliberately rewards a still, raised palm. Stars accept
    // a fingertip or a light sweep and share the existing contact latch.
    if(blocking){
      if(h.linked&&contact(h,p,.156,prev))return h;
    }else if((h.speed>.028||tip?.speed>.028)&&tryPop(h,tip,p,prev,e))return h;
  }
}

export function gateCheck(run,g,b,eye,dt){
  if(dt<=0||dt>.24){run.held=0;return false;}
  // Sample a neutral position before the demonstration, independently
  // on each approach. A seated nod or short sustained lean also works.
  if(b<g.at-3.9||run.y==null){
    run.x=eye.x;run.y=eye.y;run.held=0;
    return false;
  }
  if(b<g.at-2.5||b>g.at+.55)return false;
  return g.side?leaned(run,eye.x-run.x,g.side,dt):leaned(run,eye.y-run.y,1,dt);
}

// A pull can be small and one-handed. Count at most one per sung beat
// window. A resting arm alone cannot power a ring.
export function ride(){
  let last=-1,mask=0,held=0,boost=false;
  function reset(){last=-1;mask=held=0;boost=false;}
  function tick(b,hands,eye,depth,dt,stroke){
    let start=-1;
    for(const k of glides)if(b>=k&&b<k+16)start=k;
    if(start!==last){reset();last=start;}
    if(start<0)return null;
    const u=(b-start)/(start===504?2:1);
    if(stroke&&u<4.9)mask|=u<2?1:2;
    const forward=hands.some(h=>h.linked&&eye.z-h.z>.23*depth&&eye.y-h.y<.39);
    held=u>=3.65&&forward&&dt<.24?held+dt:0;
    const fire=!boost&&held>.11&&mask!==0;
    boost||=fire;
    return {start,u,mask,boost,fire};
  }
  return {reset,tick};
}

export function reachGate(g,b,eye,base){
  const t=clamp((b-g.at+5)/5),over=ramp(b,g.at-.65,g.at+1.15);
  return {x:base.x*t+(g.side||0)*(.30+.18*Math.sin(5*t+.9)+.22*over),
    y:base.y*t+.07-.1*t+.45*over,
    z:Math.min(eye.z-.52,-2.5+(base.z+1.97)*t),scale:ramp(t,0,.23)*(1-over)};
}
