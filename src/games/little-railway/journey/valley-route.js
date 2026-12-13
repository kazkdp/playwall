import {Vector3,MathUtils} from 'three';

export const radius=.36;
// Tangent lines and quarter turns in the horizontal plane. Heading zero
// points into the wall. Landmarks are chainages along the same centreline.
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
export const berthX=.011;
add(.66);turn(-.29);
const berth=add(.07-berthX);
add(.27+berthX);turn(.49);turn(.49);
const bridge=add(.27);
const east=add(.73);
turn(-.60);turn(-.60);
const ridge=length;
add(1.85);turn(-.5);
const tunnel=length;
add(1.21);turn(-.48);add(.30);turn(.48);add(.46);
function atFlat(d){
 let i=spans.length-1;
 while(i&&d<spans[i].start)i--;
 const p=sample(spans[i],d-spans[i].start);
 const ease=MathUtils.smoothstep;
 p.y=.136*ease(d,berth+.13,bridge-.42)+.152*ease(d,east,ridge)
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
export const valleyRoute={
 length:dist[n],berth,bridge:chain(bridge),ridge:chain(ridge),
 boreStart:chain(tunnel+.07),boreEnd:chain(tunnel+1.09),
 at(s){
   let l=0,h=n;
   while(h-l>1){const m=(h+l)>>1;if(dist[m]<=s)l=m;else h=m}
   return atFlat((l+(s-dist[l])/(dist[h]-dist[l]))*length/n);
 }
};
export const span=.258, arches=5,start=valleyRoute.bridge-span*arches/2;
