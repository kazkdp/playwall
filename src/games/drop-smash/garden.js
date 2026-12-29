import * as T from 'three';
import { count, copingHeight } from './layout.js';

const thickness=.155;

// Use the actual first tread and landing as the two ends of the bank.
// A lower first drop moves the whole garden with the flight.
function bankProfile({steps,landing}){
  const {near,far}=landing, first=steps[0];
  const fall=(first.y-landing.y)/(near-first.near);
  const top=d=>landing.y+copingHeight+fall*Math.max(0,near-d);
  return {near,far,fall,top,lawn:d=>top(d)-.032};
}

// Keep every chipped edge at or below its tread. Vary the bevel width at
// a few points along the nose without moving the lip or the wall seam.
function stair(b,g,below,half,random){
  const vertices=[], back=-g.near, front=-g.far;
  const corner=x=>{
    const loss=random()>.78 ? .009*random() : 0;
    return [[x,g.y,back],[x,g.y,front+.005+loss],[x,g.y-.006-loss,front],[x,below.y,front]];
  };
  let a=corner(-half);
  for(let i=1;i<=30;i++){
    const next=corner(half*(i/15-1));
    for(let j=0;j<3;j++)
      vertices.push(...a[j],...next[j],...a[j+1],...next[j],...next[j+1],...a[j+1]);
    a=next;
  }
  const strip=new T.BufferGeometry();
  strip.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  strip.computeVertexNormals();
  b.add(strip,0xe3dfd3,0,0,0);
}

function railing(b,side,edge,{near,fall,lawn}){
  const x=side*(edge+.095), pitch=Math.atan(fall);
  const steel=0xb6c3c6, start=.55, end=near-.09, height=.71;
  const spans=Math.max(1,Math.round(count/3));
  for(let i=0;i<=spans;i++){
    const d=start+(end-start)*i/spans, y=lawn(d);
    b.pin(steel,x,y+height/2,-d,.018,height,3);
    b.pin(0x687470,x,y+.016,-d,.036,.05,3);
    b.add(new T.SphereGeometry(.022,10,6),steel,x,y+height,-d,3);
  }
  for(const h of [.23,.47,height])
    b.pin(steel,x,lawn((start+end)/2)+h,-(start+end)/2,h===height ? .022 : .014,
      (end-start)/Math.cos(pitch),3,Math.PI/2-pitch);
}

// A few folds and a contrasting vein keep the fallen leaves readable
// from either end of the coping. No geometry on the treads or paving.
function leaf(b,x,d,angle,color,{top,fall}){
  const y=top(d)+.038;
  const p=(u,v,h=0)=>{
    const z=u*Math.sin(angle)+v*Math.cos(angle);
    return [x+u*Math.cos(angle)-v*Math.sin(angle),y+z*fall+h,-d+z];
  };
  const tip=p(0,-.043,.007), root=p(0,.039), mid=p(0,0,.002);
  const a=p(-.019,.007,.01), c=p(.021,.004,.012);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute([...root,...mid,...a,...a,...mid,...tip,
    ...root,...c,...mid,...mid,...c,...tip],3));
  g.computeVertexNormals();
  b.add(g,color,0,0,0,4);
  const vein=new T.BoxGeometry(.002,.002,.076).rotateY(angle);
  b.add(vein,0xf2ba58,...p(0,.005,.005),4,-Math.atan(fall));
}

function meadow(b,edge,random,{far,lawn}){
  const blades=[[],[],[]];
  function tuft(x,d,h){
    const list=blades[Math.floor(random()*3)];
    for(let i=0;i<7;i++){
      const u=x+(random()-.5)*.054, v=d+random()*.038;
      const y=lawn(v)-.006, w=.005+random()*.01;
      const tip=[u+h*(random()-.5)*1.4,y+h*(.42+.74*random()),-v+.013];
      list.push(u-w,y,-v,u+w,y,-v,...tip);
    }
  }
  for(const side of [-1,1]){
    for(let i=0;i<158;i++)
      tuft(side*(edge+.027+.62*random()**3),.16+random()*(far-.16),.047+.086*random());
    for(let i=0;i<30;i++){
      const d=.7+random()*(far-1), x=side*(edge+.05+.9*random());
      b.add(new T.IcosahedronGeometry(.013+random()*.01,0),[0xffe379,0xfffbe7,0xf49966][i%3],x,lawn(d)+.041,-d,4);
    }
  }
  for(let i=0;i<95;i++)tuft((random()-.5)*6,far+.21+random()*2,.09);
  blades.forEach((vertices,i)=>{
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    g.computeVertexNormals();
    b.add(g,[0x699432,0xb0ce50,0xd1df69][i],0,0,0,4);
  });
  b.box(0xa6c958,0,lawn(far)-.051,-far-thickness-1.48,32,.1,2.96,5);
  const greens=[0x729e41,0x88ad49,0x50834a,0x3e7850];
  for(let i=-17;i<=17;i++){
    for(let j=0;j<2;j++){
      const h=(j ? .73 : .39)*(.73+.65*random());
      const bush=new T.IcosahedronGeometry(1,1).scale(.63,h,.61);
      const x=i*.83+j*.36, z=-far-2.05-j*1.03-random()*.35;
      b.add(bush,greens[2*j+(i&1)],x,lawn(far)+.06,z,5);
      const crown=new T.IcosahedronGeometry(1,0).scale(.43,h*.53,.45);
      b.add(crown,greens[j*2],x-.26,lawn(far)+h*.61,z+.16,5);
    }
  }
}

export function garden(b,L){
  // Local seed only. Art must never consume the simulation's random stream.
  let seed=731;
  const random=()=>(seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
  const profile=bankProfile(L), {near,far,top}=profile;
  const {y:landingY}=L.landing, w=2*L.max, edge=L.max+thickness, base=landingY-.6;
  for(const [i,g] of L.steps.entries())stair(b,g,L.steps[i+1]??L.landing,L.max,random);
  b.box(0xe6dfce,0,landingY-.2,-(near+far)/2,w,.4,far-near);
  for(const side of [-1,1]){
    const x=side*(L.max+thickness/2);
    for(const [lo,hi] of [[0,near],[near,far+thickness]]){
      const depth=hi-lo, mid=(lo+hi)/2;
      // Shear the wall, coping and bank alike, including at the level turn.
      function bank(c,x,w,high,low,kind){
        const g=new T.BoxGeometry(w,1,depth), a=g.attributes.position;
        for(let i=0;i<a.count;i++){
          const y=top(mid-a.getZ(i));
          a.setY(i,a.getY(i)>0?y+high:low===null?base:y+low);
        }
        g.computeVertexNormals();
        b.add(g,c,x,0,-mid,kind);
      }
      bank(0xcfc7b9,x,thickness,0,null,0);
      bank(0xf1e9d9,x+side*.007,thickness+.014,.034,0,0);
      bank(0xb0cb5a,side*(edge+6),12,-.032,-.15,5);
    }
    railing(b,side,edge,profile);
    for(let i=0;i<6;i++)
      leaf(b,x+.05*(random()-.5),near*(i+.4+random()*.35)/6,random()*6,[0xe4a23c,0xb0ad36,0xc86536][i%3],profile);
  }
  b.box(0xd4cbbb,0,(top(near)+base)/2,-far-thickness/2,w,top(near)-base,thickness);
  b.box(0xeee5d2,0,top(near)+.017,-far-thickness/2,w,.034,thickness,0,.004);
  meadow(b,edge,random,profile);
}
