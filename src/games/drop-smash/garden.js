import * as T from 'three';
import { batch } from './stage.js';
import { count, copingHeight } from './layout.js';
import { puff } from './world.js';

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

// Planted in groups of one kind, as a gardener would, and nothing loose on the
// lawn. Everything grows straight up although the flight is tipped.
function plants(b,L,edge,random,{lawn}){
  const lean=new T.Matrix4().makeRotationX(-L.angle), heads=[];
  function clump(kind,x,d,size){
    const c=batch(), y=lawn(d)-.004;
    const spot=(i,n)=>{const a=i*2.4+random(), r=size*Math.sqrt((i+.4)/n);return [r*Math.cos(a),.8*r*Math.sin(a)];};
    const grow=(u,v,h)=>c.add(new T.ConeGeometry(.0045,h,3,1,true),0x7d9f55,u,h/2,v,4);
    if(kind==='shrub'){
      puff(c,0x86ad5a,0,size*.62,0,size*.9,{kind:4,detail:d>2.8?1:2,squash:.85,seed:random()*9,wobble:.12});
      puff(c,0x7ba454,size*.62,size*.42,.02,size*.6,{kind:4,squash:.85,seed:random()*9,detail:1,wobble:.12});
    }else{
      puff(c,kind==='lavender'?0x8fa886:0x7ea556,0,size*.2,0,size*.92,{kind:4,squash:.42,detail:1,seed:random()*9,wobble:.16});
      const n=Math.round((kind==='lavender'?12:kind==='daisy'?8:7)*(d>2.8?.7:1));
      for(let i=0;i<n;i++){
        const [u,v]=spot(i,n), h=size*({lavender:1.25,daisy:.98,tulip:1.2}[kind])*(.8+.35*random());
        grow(u,v,h);
        if(kind==='lavender')c.add(new T.SphereGeometry(1,5,4).scale(.0105,.036,.0105),[0xa795dc,0x9584d2,0xbbaae6][i%3],u,h+.012,v,4,.2*(random()-.5));
        else if(kind==='tulip'){
          const color=[0xf3a9b6,0xf7bfa6,0xf5d58c][Math.floor(random()*3)];
          c.add(new T.LatheGeometry([[0,0],[.017,.007],[.021,.024],[.013,.043]].map(p=>new T.Vector2(...p)),7),color,u,h-.004,v,4);
          c.add(new T.ConeGeometry(.0125,.012,7),color,u,h+.03,v,4);
        }else{
          // Petals tilted toward the light and the player.
          const petals=[], r=.026;
          for(let k=0;k<9;k++){
            const a=k*2*Math.PI/9, w=.27, at=(q,t,y)=>[t*Math.sin(q),y,t*Math.cos(q)];
            petals.push(...at(a-w,r*.86,.002),...at(a,r*1.08,0),...at(a,.004,.003),...at(a,r*1.08,0),...at(a+w,r*.86,.002),...at(a,.004,.003));
          }
          const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(petals,3));g.computeVertexNormals();
          c.add(g,0xfffaf0,u,h,v,4,.5);
          c.add(new T.SphereGeometry(1,6,3).scale(.0095,.006,.0095),0xf2c14e,u,h+.004,v+.002,4,.5);
        }
        if(i<4&&Math.abs(x)>edge+.1)heads.push(new T.Vector3(u,h+.02,v).applyMatrix4(lean).add(new T.Vector3(x,y,-d)));
      }
    }
    c.into(b,lean.clone().setPosition(x,y,-d));
  }
  const order=['lavender','shrub','daisy','lavender','tulip','shrub','lavender','daisy','tulip'];
  for(const side of [-1,1])for(let i=0,d=.62;d<L.landing.far-.05;i++){
    const size=.105+.02*random();
    // A front and a back row, so that the soil is hardly seen.
    clump(order[(i+(side>0?0:4))%9],side*(edge+.2+.05*random()),d,size);
    clump(order[(i*2+3+(side>0?0:2))%9],side*(edge+.42+.05*random()),d+.1,size*1.08);
    d+=.255+.03*random();
  }
  return heads;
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
      bank(0xb0cb5a,side*(edge+15),30,-.032,-.15,5);
      // Dark, freshly raked soil for the flower beds.
      bank(0x7a5a42,side*(edge+.31),.62,-.02,-.12,6);
    }
    railing(b,side,edge,profile);
  }
  b.box(0xd4cbbb,0,(top(near)+base)/2,-far-thickness/2,w,top(near)-base,thickness);
  b.box(0xeee5d2,0,top(near)+.017,-far-thickness/2,w,.034,thickness,0,.004);
  const heads=plants(b,L,edge,random,profile);
  return {
    rail:(side,d)=>new T.Vector3(side*(edge+.095),profile.lawn(d)+.71+.021,-d),
    // Butterflies keep to the right, where the view is open.
    flower:(random,i)=>{const list=heads.filter(h=>h.x>0&&h.z<-.8&&h.z>-3.2);return list[Math.floor(random()*list.length*.999)]??new T.Vector3(1,profile.lawn(1)+.2,-1);},
  };
}
