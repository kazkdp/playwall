import {Vector3,MathUtils} from 'three';

export const radius=.36;
// Tangent lines and quarter turns in the horizontal plane. Heading zero
// points into the wall. Landmarks are chainages along the same centreline.
export const berthX=.011;
export const stationRise=.18,extension=1.20;
function makeRoute(sky,marsh=false){
  const extra=sky?extension:0;
  const spans=[];
  let x=radius,z=0,a=0,length=0;
  function sample(span,s){
   const t=span.a+span.k*s;
   return new Vector3(span.x+(span.k?(Math.cos(span.a)-Math.cos(t))/span.k:s*Math.sin(t)),0,
     span.z-(span.k?(Math.sin(t)-Math.sin(span.a))/span.k:s*Math.cos(t)));
  }
  function add(d,k=0){
   const span={x,z,a,k,start:length};
   spans.push(span);
   ({x,z}=sample(span,d));a+=k*d;length+=d;
   return length;
  }
  const turn=r=>add(Math.abs(r)*Math.PI/2,1/r);
  // Centre the empty wagon at the wharf with the cab just clear of the arch.
  add(.66+extra);turn(-.29);
  const berth=add(.07-berthX);
  add(.27+berthX);
  // The long loop opens beyond the platform. Two broad reverse bends
  // put the return exactly on the original gate without a hidden jump.
  const shoulder=marsh?.94:sky?.74:.49;
  turn(shoulder);turn(shoulder);
  const bridge=add(.27);
  const east=add(sky?1.54:.73);
  const bend=sky?-.94:-.60;
  turn(bend);
  if(sky)add(marsh?2.38:3.22);
  turn(bend);
  const ridge=length;
  add(sky?3.55:1.85);turn(sky?-.85:-.5);
  const tunnel=length;
  if(sky){
    add(-z-3.52);turn(-1.25);turn(1.25);add(1.02);
  }else{
    add(1.21);turn(-.48);add(.30);turn(.48);add(.46);
  }
  function atFlat(d){
   let i=spans.length-1;
   while(i&&d<spans[i].start)i--;
   const p=sample(spans[i],d-spans[i].start);
   const ease=MathUtils.smoothstep;
   // Rise through the gate, hold level through the whole unloading platform,
   // then clear the tree and cross high above the cloud deck.
   if(marsh)p.y=stationRise*ease(d,.14,1.62)
     -.18*ease(d,berth+.42,bridge)
     +.092*ease(d,east,ridge)
     -.092*ease(d,ridge+.55,tunnel);
   else if(sky)p.y=stationRise*ease(d,.14,1.62)
     +.36*ease(d,berth+.42,bridge+.32)
     +.90*ease(d,east-.45,ridge+.36)
     -.21*ease(d,ridge+.5,ridge+3.2)
     -.96*ease(d,tunnel-.15,length-3.6)
     -.27*ease(d,length-3.55,length-.24);
   else p.y=.136*ease(d,berth+.13,bridge-.42)+.152*ease(d,east,ridge)
     -.288*ease(d,ridge+1.27,length-.57);
   return p;
  }
  // Reparameterise by measured 3D distance so gradients cannot slide the wheels.
  const n=10000,dist=new Float64Array(n+1);
  let previous=atFlat(0);
  for(let i=1;i<=n;i++){
   const p=atFlat(length*i/n);
   dist[i]=dist[i-1]+previous.distanceTo(p);previous=p;
  }
  function chain(d){
   const f=d*n/length,i=Math.floor(f);
   return MathUtils.lerp(dist[i],dist[i+1],f-i);
  }
  return {
   length:dist[n],berth:chain(berth),bridge:chain(bridge),ridge:chain(ridge),
   boreStart:chain(tunnel+.07),boreEnd:chain(tunnel+1.09),
   at(s){
     let l=0,h=n;
     while(h-l>1){const m=(h+l)>>1;if(dist[m]<=s)l=m;else h=m}
     return atFlat((l+(s-dist[l])/(dist[h]-dist[l]))*length/n);
   }
  };
}
export const valleyRoute=makeRoute(false),skyRoute=makeRoute(true);
export const span=.258, arches=5,start=valleyRoute.bridge-span*arches/2;

export const marshRoute=makeRoute(true,true);
