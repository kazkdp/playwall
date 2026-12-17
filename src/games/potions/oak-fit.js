// PP15 master coordinates, wall-local metres. See Tools/fit.py in the
// artist kit. Never deform an already fitted mesh on a rack change.
import { Vector3 } from 'three';
import { lanternSeat, rackFit, wallFit } from './wall-fit.js';

const {min,max,abs,round}=Math;
const hero=wallFit(1.85,1.30);

function controls({w,heart:[x,y],sill,crown,crest}) {
  return [[-w/2,x-.094,x+.094,w/2],[sill,y-.084,y+.027,crown,crown+crest]];
}

function field(from,to) {
  const slopes=from.slice(1).map((v,i)=>(to[i+1]-to[i])/(v-from[i]));
  function segment(x) {
    let i=0;
    while(i<slopes.length-1 && x>=from[i+1]) i++;
    return i;
  }
  return {
    slope:x=>slopes[segment(x)],
    map(x) {
      const i=segment(x);
      return to[i]+(x-from[i])*slopes[i];
    },
  };
}

export function oakMapping(w,h,space) {
  const target=wallFit(w,h);
  const [xs,ys]=controls(hero), [xd,yd]=controls(target);
  if(Number.isFinite(space?.ceilY)) yd[4]=min(yd[4],max(target.crown+.001,space.ceilY-.054));
  const X=field(xs,xd),Y=field(ys,yd),scale=w/hero.w;
  const bend=bankBend(w,h);
  return function transform(p,n,tangent) {
    const {x,y,z}=p;
    const t=min(1,max(0,(z-.032)/.072)),k=t*t*(3-2*t);
    const dx=X.map(x)-x*scale;
    if(n) {
      // Inverse transpose of the piecewise deformation. The shear term
      // matters around the root. Preserve authored normals at UV splits.
      const sx=scale+(X.slope(x)-scale)*k,sy=Y.slope(y),shear=dx*6*t*(1-t)/.072;
      n.x/=sx;
      n.y/=sy;
      n.z-=n.x*shear;
      n.normalize();
      if(tangent) {
        // Tangents follow the forward deformation. Retain the original
        // handedness and remove any normal component at degenerate UVs.
        tangent.x=sx*tangent.x+shear*tangent.z;
        tangent.y*=sy;
        tangent.addScaledVector(n,-tangent.dot(n)).normalize();
      }
    }
    return bend(p.set(x*scale+k*dx,Y.map(y),z),n,tangent);
  };
}

// Turn the bole into two low, spreading shoulders. Leave the nectar
// lining rigid and ease back to the authored crown height above the fork.
// The wider left bend leaves a window for the outbound courier.
function bankBend(w,h) {
  const seat=wallFit(w,h).heart[1]+.027;
  const shoulder=seat+(.48*h-seat)*.675;
  const rise=field([seat,shoulder,.48*h],[seat,max(seat+.047*h,-.168*h),.48*h]);
  return function bend(p,n,tangent) {
    const {x,y}=p;
    if(y<=seat) return p;
    const u=min(1,max(0,(y-seat)/(shoulder-seat)*2-1));
    const k=u*u*(3-2*u);
    const bow=x<0?.322:.18;
    const arc=Math.tanh(x/(.052*w));
    const shift=bow*(w*arc-2.47*x);
    if(n) {
      const sx=1+k*bow*((1-arc*arc)/.052-2.47);
      const shear=shift*12*u*(1-u)/(shoulder-seat);
      const sy=y<.48*h ? rise.slope(y) : 1;
      n.x/=sx;
      n.y=(n.y-shear*n.x)/sy;
      n.normalize();
      if(tangent) {
        tangent.x=sx*tangent.x+shear*tangent.y;
        tangent.y*=sy;
        tangent.addScaledVector(n,-tangent.dot(n)).normalize();
      }
    }
    p.x+=k*shift;
    p.y=y<.48*h ? rise.map(y) : y;
    return p;
  };
}

// Weld by position only for the connectivity query. Never merge the UVs
// in the renderer. The contract specifies one connected trunk and hollow.
function trunkFaces(geometry) {
  const p=geometry.attributes.position,ix=geometry.index.array;
  const parent=new Int32Array(p.count),seen=new Map();
  function root(i) {
    while(i!==parent[i]) i=parent[i]=parent[parent[i]];
    return i;
  }
  for(let i=0;i<p.count;i++) {
    const key=[p.getX(i),p.getY(i),p.getZ(i)].map(x=>round(x*1e5)).join(',');
    if(!seen.has(key)) seen.set(key,i);
    parent[i]=seen.get(key);
  }
  for(let i=0;i<ix.length;i+=3) {
    const a=root(ix[i]);
    parent[root(ix[i+1])]=a;
    parent[root(ix[i+2])]=a;
  }
  // Pick the tallest continuous part, even if the leaves have more faces.
  const ranges=new Map();
  let trunk,span=-1;
  for(const i of ix) {
    const key=root(i),y=p.getY(i);
    if(!ranges.has(key)) ranges.set(key,[y,y]);
    const r=ranges.get(key);
    r[0]=min(r[0],y); r[1]=max(r[1],y);
    if(r[1]-r[0]>span) { span=r[1]-r[0]; trunk=key; }
  }
  return ix.filter(i=>root(i)===trunk);
}

export function fitOak(source,w,h,space) {
  const map=oakMapping(w,h,space);
  const geo=source.clone();
  geo.userData.barkIndex=trunkFaces(source);
  // Keep grain, knots and colonies in continuous, undeformed coordinates.
  geo.setAttribute('cambium',source.attributes.position.clone());
  const {position,normal,tangent}=geo.attributes;
  const p=new Vector3(),n=new Vector3(),t=new Vector3();
  for(let i=0;i<position.count;i++) {
    map(p.fromBufferAttribute(position,i),n.fromBufferAttribute(normal,i),tangent && t.fromBufferAttribute(tangent,i));
    if(tangent) tangent.setXYZ(i,t.x,t.y,t.z);
    position.setXYZ(i,p.x,p.y,p.z);
    normal.setXYZ(i,n.x,n.y,n.z);
  }
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// Query only fitted wood. Return null between the forks. All contact
// tests happen during assembly or rack placement, never in the render loop.
export function oakAnchors(geo,w,h,space,home) {
  const p=geo.attributes.position, ix=geo.userData.barkIndex??geo.index.array;
  // Buckets keep repeated peg and fork queries local to a few bark plates.
  const strips=new Map(),strip=y=>Math.floor(y*32);
  for(let i=0;i<ix.length;i+=3) {
    const a=p.getY(ix[i]),b=p.getY(ix[i+1]),c=p.getY(ix[i+2]);
    for(let j=strip(min(a,b,c));j<=strip(max(a,b,c));j++) {
      if(!strips.has(j)) strips.set(j,[]);
      strips.get(j).push(i);
    }
  }
  function contact(x,y,normal) {
    let z=-Infinity;
    for(const i of strips.get(strip(y))??[]) {
      const a=ix[i],b=ix[i+1],c=ix[i+2],ax=p.getX(a),ay=p.getY(a);
      const dx=p.getX(b)-ax,dy=p.getY(b)-ay,ex=p.getX(c)-ax,ey=p.getY(c)-ay;
      const det=dx*ey-dy*ex;
      if(abs(det)<1e-10) continue;
      const u=((x-ax)*ey-(y-ay)*ex)/det,v=((y-ay)*dx-(x-ax)*dy)/det;
      if(u<0 || v<0 || u+v>1) continue;
      const depth=p.getZ(a)*(1-u-v)+p.getZ(b)*u+p.getZ(c)*v;
      if(depth<=z) continue;
      z=depth;
      if(normal) {
        const dz=p.getZ(b)-p.getZ(a),ez=p.getZ(c)-p.getZ(a);
        normal.set(dy*ez-dz*ey,dz*ex-dx*ez,det).multiplyScalar(Math.sign(det)).normalize();
      }
    }
    return Number.isFinite(z) ? new Vector3(x,y,z) : null;
  }
  // Take all attachments through the same piecewise fit as the model.
  // Project onto the finished bark again to account for the depth shear
  // near the hollow. Never bridge a gap by searching the opposite limb.
  const map=oakMapping(w,h,space);
  function socket(x,y,z=0) {
    const p=map(new Vector3(x,y,z));
    for(const dy of [0,-.009,.009,-.018,.018]) {
      const hit=contact(p.x,p.y+dy*min(1,h/1.3));
      if(hit) return hit;
    }
    return null;
  }
  const {highest,scale}=rackFit(w,h);
  const pitch=min(.044,w*.041);
  const crystals=Array.from({length:6},(_,i)=>{
    const side=i<3?-1:1, row=i%3-1;
    const x=side*(side<0?.272:.30)*w+row*pitch;
    const base=side<0 ? socket(-.458+.041*row,.55+.025*row) :
      socket(.56+.043*row,.587+.005*row);
    const y=max(highest+.136*scale+.078,(.473-.009*row*side)*h);
    const hook=new Vector3(x-side*min(.038,.03*w),y,.167);
    return {base,hook,pitch};
  });
  const lights=[-1,1].map(side=>lanternSeat(side,w,h,home));
  const lamps=[socket(-.606,.507),socket(.735,.52)];
  function peg(x,y) {
    // Root the supports under the glasses. A horizontal reach from a
    // side limb would run straight across the skiff and the courier.
    y=min(y,-.162*h);
    for(const drop of [0,.018,.038,.064,.101,.152,.21]) {
      for(const t of [1,.82,.6,.35,0]) {
        const hit=contact(x*t,y-drop);
        if(hit && hit.z>.005) return hit;
      }
    }
    for(const drop of [0,.05,.11,.18,.24,.31]) {
      for(const u of [.11,.14,.17,.20,.23,.26,.29,.32,.35,.38,.41]) {
        const hit=contact((x<0?-1:1)*w*u,y-h*drop);
        if(hit) return hit;
      }
    }
    return null;
  }
  function shoot(side,kind,x) {
    const left=side<0;
    if(kind==='side') return left ? socket(-.5,.57) : socket(.8,.57);
    if(kind==='wall') return left ? socket(-.51,.49) : socket(.6,.55);
    if(kind==='spray' && abs(x)<.16*w) return left ? socket(-.4,.61) : socket(.52,.65);
    if(kind==='spray') return left ? socket(-.49,.56) : socket(.6,.59);
    return left ? socket(-.425,.582) : socket(.574,.544);
  }
  const bend=bankBend(w,h);
  function guide(p,phase,t) {
    const x=abs(p.x)/w;
    if(p.y<.19*h) return bend(p);
    if(x>.4) return;
    // The left shoulder is higher than the right. Follow the carved
    // saddle under the two short inner shoots before turning out.
    const bank=(p.x<0?.119+.99*x:.107+.72*x)+.015*Math.sin(phase+8*x);
    const d=p.y/h-bank;
    // A rounded bend instead of a hard Y clamp. Release the shoot as it
    // turns over the top of the limb. Preserve each room fork exactly.
    const u=min(1,(1-t)*6,(.4-x)*10);
    p.y-=.5*h*(d+Math.sqrt(d*d+.0025))*u*u*(3-2*u);
    const last=p.x;
    bend(p);
    p.x=last+(p.x-last)*u;
  }
  return {contact,socket,peg,shoot,guide,lamps,lights,crystals,
    wood:geo,heart:new Vector3(...wallFit(w,h).heart)};
}
