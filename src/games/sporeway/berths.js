import { V,clamp } from './layout.js';

// Walk the queue by distance from the bridge. A pair of semicircles
// returns it along the same leaf, even on the shortest dock.
const R=.064,arc=Math.PI*R;
export function queue(l,end){
  const straight=l.roomLength-.104,back=straight-.104;
  const length=straight+2*(arc+back);
  function at(u,p){
    let d=(1-u)*length,x=0,z=d;
    if(d>straight){
      d-=straight;
      if(d<arc){x=R*(1-Math.cos(d/R));z=straight+R*Math.sin(d/R)}
      else if(d<arc+back){x=2*R;z=straight-(d-arc)}
      else{
        d-=arc+back;
        if(d<arc){x=R*(3-Math.cos(d/R));z=.104-R*Math.sin(d/R)}
        else{x=4*R;z=.104+d-arc}
      }
    }
    return p.set(end.x-l.sign*x,end.y,end.z-z);
  }
  return {kind:'entry',a:-1,b:0,start:at(0,V()),end,length,straight,at};
}

// Count the places across the glass, keeping the return ring's side clear.
// On very narrow sills use a single, longer row. The first is by the latch.
export function berths(l,count){
  const rows=l.sill>=.156?2:1,pitch=.09,cols=Math.ceil((count-1)/rows);
  const right=l.w/2-.235,glassX=l.turned?-l.x:l.x;
  const toward=glassX>0?-1:1;
  const ahead=toward>0?clamp(Math.floor((right-glassX)/pitch),0,cols):cols;
  const list=[V(l.x,l.y,l.depth-Math.min(.068,l.sill*.65))];
  const dir=-l.sign;
  for(let i=1;i<=cols;i++){
    const x=l.x+dir*pitch*(i<=ahead?i:ahead-i);
    for(let j=0;j<rows&&list.length<count;j++)
      list.push(V(x,l.y,l.depth-(rows===1?l.sill*.56:j?.138:.052)));
  }
  return list;
}
