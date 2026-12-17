// Wall-local metres. The wall centre is the origin, not the floor.
// No eye-dependent geometry: the two eyes must see the same rock at the lip.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { wallFit } from './wall-fit.js';

const {abs, sin, cos, PI, min, max, hypot} = Math;
const tau = 2*PI;
const pow = (x,k)=>Math.sign(x)*abs(x)**k;
const saturate = t=>min(1,max(0,t));

export function caveLayout(w,h,space) {
  const {sill:floor,radius}=wallFit(w,h);
  const ceiling = space?.ceilY ?? 1.2;
  const lane = (w*.5+radius)*.5;
  // Small mouths need the landing inboard of the cheek. On wide walls
  // follow the same course outwards, keeping a clear approach above it.
  const nest = [min(.38*w,max(.29*w,w*.5-.235)),-.175*h,-.26];
  const anchors = {
    rightFlight:[min(lane,.303*w),.015*h,-.128],
    leftFlight:[-.34*w,.008*h,-.59],
  };
  return {
    floor,ceiling,anchors,roost:{nest,scale:min(.48,w*.34)},
    destination:{perch:new Vector3(-lane*1.38,.04*h,-1.95),cargoScale:.32},
  };
}

export function grottoStone(w,h,space,home,fit,backingOnly=false) {
  const {floor,ceiling}=fit;
  const positions=[],index=[],shades=[];
  let seed=8246;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const scale=min(.133,w*.083,h*.144);
  // Keep the whole lip on the chosen opening, including at 60 x 40 cm.
  // Ease the outermost rock faces around the sill instead of slicing them.
  function shoulder(t) {
    if(t<=0) return t;
    return .34*scale*Math.tanh(t/(.34*scale));
  }
  function vertex(x,y,z,shade,moss) {
    // Cut a saddle in the upper lip, leaving the oak fork and hanging
    // crystals in front of stone. The same offset applies inside and out.
    const crown=saturate((y/h-.24)*5)*saturate((.381-abs(x)/w)*5.8);
    z-=.147*crown*crown*(3-2*crown)*saturate((z+.42)*4);
    if(z>0) {
      // Recess the Home socket. Keep solids under the rear shelf and
      // under the lantern brackets. Only the low buttresses reach farther.
      const gap=saturate((hypot(x-home.x,y-home.y)-.133)/.16);
      const depth=.065+.071*saturate((-.34-y/h)*7)+.032*saturate((abs(x)/w-.32)*7);
      const seat=gap*gap*(3-2*gap);
      z=depth*Math.tanh(z/depth)*seat-.025*(1-seat);
    }
    // The PP15 upper forks turn back into the opening. Keep the tunnel
    // lining behind them, even on narrow walls. The outer seal stays put.
    if(backingOnly && z<0) {
      const shoulder=saturate((y/h-.15)*6);
      z-=.266*shoulder*shoulder*(3-2*shoulder)*saturate(1+z/1.4);
    }
    // Ease across the wall plane as well. This preserves the roll into
    // the tunnel when seen from one side. Only deep cave rock is unclipped.
    const blend=saturate(1+z/.12);
    const edge=w/2-.34*scale;
    x+=(Math.sign(x)*(edge+shoulder(abs(x)-edge))-x)*blend;
    const rim=h/2-.34*scale;
    y+=(Math.sign(y)*(rim+shoulder(abs(y)-rim))-y)*blend;
    positions.push(x,min(ceiling-.015,y),z);
    shades.push(shade,moss);
  }
  function grid(cols,rows,write,poles=false) {
    const base=positions.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      write(i/cols,j/rows);
      if(!i || !j) continue;
      const q=base+j*(cols+1)+i;
      if(!poles || j>1) index.push(q-cols-2,q-cols-1,q);
      if(!poles || j<rows) index.push(q-cols-2,q,q-1);
    }
  }

  // One continuous reveal rolls through z=0, widens, then disappears into
  // darkness. Irregularities are in metres so even a wide wall has a lip.
  function rim(a) {
    const c=cos(a),s=sin(a),n=s>0?2.52:4.6;
    const k=(abs(c)**n+abs(s)**n)**(-1/n);
    const fold=.20*sin(5*a+.8)+.13*cos(9*a-1)+.082*sin(13*a);
    return new Vector3(c*(w*.5*k-scale*(.44+fold))+.022*s*w,
      s*(h*.5*k-scale*(.36+.68*fold)),0);
  }
  const loops=[.012,.049,.032,0,-.048,-.133,-.216,-.34,-.55,-.73,-1,-1.41,-1.91,-2.46,-3];
  const cols=96;
  grid(cols,loops.length,(u,t)=>{
    const row=Math.round(t*loops.length);
    if(row===loops.length) return vertex(0,0,-3,0,0);
    const a=tau*u;
    // Seal the full rectangular aperture immediately behind the dressed
    // rim. The final section remains closed even on a deep sideways lean.
    if(backingOnly && row===0) {
      const r=1/max(abs(cos(a)),abs(sin(a)));
      // Flare the hidden top of the seal outside the aperture. A straight
      // bevel from the wall plane to the recessed lining crosses the fork
      // between the crystal hooks. PORTAL_CLIP trims the return per eye.
      const lift=saturate((r*sin(a)-.08)*2.4);
      positions.push((.5*w+.38*lift)*r*cos(a),(.5*h+.48*lift)*r*sin(a),0);
      shades.push(.23,0);
      return;
    }
    const z=backingOnly && row<=4 ? -.017*row : loops[row],d=max(0,-z);
    const p=rim(a);
    const cut=scale*([.66,.03,-.32,-.39][row]??(-.39+.17*sin(11*a+7*d)+.14*sin(17*a-2*d)));
    const flare=1+d*(.57+.11*sin(5*a+3*d));
    vertex((p.x+cut*cos(a))*flare,(p.y+cut*sin(a))*flare,z,backingOnly?.28:.49,backingOnly?0:.28);
  });

  function geometry() {
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    geo.setAttribute('stone',new Float32BufferAttribute(shades,2));
    geo.setIndex(index);
    geo.computeVertexNormals();
    return geo;
  }
  if(backingOnly) return geometry();

  // A small set of cleaved slate profiles. The same blocks straddle
  // the mouth, turn the corners and recur deeper along the tunnel.
  const forms=[
    [1.46,.94,.82,.48], [1.25,.72,1.18,.58], [1.83,.63,.74,.39],
    [1.18,1.07,1.14,.62], [1.58,.82,1.12,.49], [.88,.7,.75,.69],
  ];
  function block(x,y,z,r,angle,form,moss,flatTop=false) {
    const [sx,sy,sz,power]=forms[form];
    const phase=random()*tau, ca=cos(angle),sa=sin(angle);
    const value=.72+random()*.49;
    // Keep the full profile at the mouth. The inky inner courses and
    // the small rubble need fewer facets than a near, mossy boulder.
    const far=z<-.34, small=form===5;
    grid(far?8:small?9:12,far?5:small?6:8,(u,t)=>{
      const a=tau*u,b=PI*(t-.5);
      const f=t===0||t===1 ? 0 : pow(cos(b),power);
      const cross=f*pow(cos(a),power), depth=f*pow(sin(a),power);
      const v=pow(sin(b),power);
      const fracture=.065*sin(3*a+phase+2*b)+.068*cos(a*5+phase-b)+.04*sin(7*b);
      const dx=sx*cross*(1+fracture)+.13*v*sin(phase);
      const dy=sy*v*(1+.105*cross+.065*depth)+.052*cross*sin(phase+a);
      const dz=sz*depth*(1+fracture)-.12*cross*cos(phase);
      vertex(x+r*(dx*ca-dy*sa),y+r*(flatTop?min(.55,dy):dx*sa+dy*ca),
        z+r*dz,value*(.76+.21*v+fracture),moss);
    },true);
  }
  // Sample by perimeter length, then vary block sizes and bedding. A
  // second staggered course disappears behind the front boulders.
  const contour=Array.from({length:cols+1},(_,i)=>rim(tau*i/cols));
  const length=[0];
  for(let i=1;i<=cols;i++) length.push(length[i-1]+contour[i].distanceTo(contour[i-1]));
  for(const depth of [0,.122,.38,.78]) {
    const flare=1+depth*.58;
    const total=length.at(-1);
    for(let s=depth*.43,i=1; s<total;) {
      while(i<cols && length[i]<s) i++;
      const p=contour[i-1].clone().lerp(contour[i],(s-length[i-1])/(length[i]-length[i-1]));
      const tangent=contour[i].clone().sub(contour[i-1]).normalize();
      let angle=Math.atan2(tangent.y,tangent.x);
      // Keep the top faces of the side stones upright.
      if(abs(angle)>PI/2) angle-=Math.sign(angle)*PI;
      const form=Math.floor(random()*5);
      const r=scale*(.74+.57*random())+depth*.19;
      const offset=r*(.36*random()-.08);
      const x=p.x*flare+offset*tangent.y,y=p.y*flare-offset*tangent.x;
      const z=depth ? -depth-r*.31 : -.25*r;
      block(x,y,z,r,angle+.4*(random()-.5),form,depth<.2?.68+.5*random():.04);
      if(!depth && random()<.58) {
        block(x-r*.5*tangent.x,y-r*.5*tangent.y,.018,r*.49,angle+.35,5,.86);
      }
      s+=forms[form][0]*r*(1.14+.34*random())/flare;
    }
  }
  // Two staggered beds support the outer toes at the window sill.
  // The number of stones grows with width, never with room-floor height.
  for(const side of [-1,1]) {
    const count=max(2,Math.ceil(.32*w/(scale*1.86)));
    for(let j=0;j<count;j++) {
      const t=(j+.5)/count;
      const r=scale*(.78+.34*random());
      const x=side*w*(.13+.32*t);
      block(x,floor+scale*(.43+.31*random()),.046,r,side*.17*sin(j+side),j%2?2:4,.92);
      if(j%2===0) block(x+.62*r,floor+.26*r,.086,r*.49,.19*side,5,.85);
    }
  }
  const [x,y,z]=fit.roost.nest, ledge=min(.12,.09*w);
  block(x,y-.55*ledge,z,ledge,0,4,.92,true);
  block(x+ledge*.7,y-ledge,z-.048,ledge*.93,.21,3,.37);
  return geometry();
}

// The atlas is shared. Lay out in metres and transform the individual
// solids before batching so the moss stays upright on every opening.
export const ROCKS=['Footstone','Pillar','Cleavage','Keystone','Perch','Chock'];

export function slateKit(modules,w,h,fit,home) {
  const xyz=[],uv=[],normals=[],index=[];
  const p=new Vector3(),n=new Vector3();
  const half=w/2,top=h/2;
  const unit=min(1.16,w/.99,h/.86);
  function place(name,x,y,z,size,yaw,tilt=0) {
    const geo=modules.get(name),attr=geo.attributes;
    const start=xyz.length/3;
    const cy=cos(yaw),sy=sin(yaw),ct=cos(tilt),st=sin(tilt);
    function rotate(v) {
      const a=v.x*ct-v.y*st,b=v.x*st+v.y*ct;
      return v.set(a*cy+v.z*sy,b,v.z*cy-a*sy);
    }
    let x0=Infinity,x1=-Infinity,y0=Infinity,y1=-Infinity,z1=-Infinity;
    for(let i=0;i<attr.position.count;i++) {
      rotate(p.fromBufferAttribute(attr.position,i)).multiplyScalar(size);
      rotate(n.fromBufferAttribute(attr.normal,i));
      x0=min(x0,p.x); x1=max(x1,p.x);
      y0=min(y0,p.y); y1=max(y1,p.y); z1=max(z1,p.z);
      xyz.push(p.x,p.y,p.z);
      normals.push(n.x,n.y,n.z);
      uv.push(attr.uv.getX(i),attr.uv.getY(i));
    }
    if(z+z1>0) {
      // Shift a whole block. Never squash an individual shoulder or cut
      // a triangle at the plane. Clear the socket and rear glasses.
      x=max(-half-x0,min(half-x1,x));
      y=max(-top-y0,min(top-y1,y));
      const socket=x+x1>home.x-.14 && y+y1>home.y-.14 && y+y0<home.y+.14;
      z=min(z,(socket?-.025:name==='Footstone'||name==='Chock'?.126:.074)-z1);
    }
    // The upper forks of the fitted oak curl back through the wall.
    // Recess whole lintel stones so their faces cannot cut off a branch.
    const upperCheek=(name==='Pillar' || name==='Chock') && y+y1>top*.39;
    if((y+y1>top*.73 || upperCheek) && name!=='Perch') {
      z=min(z,-.265-z1);
    }
    for(let i=start*3;i<xyz.length;i+=3) {
      xyz[i]+=x; xyz[i+1]+=y; xyz[i+2]+=z;
    }
    for(const i of geo.index.array) index.push(start+i);
  }
  for(const side of [-1,1]) {
    const tight=side<0 && h<.54 && w<.99;
    const foot=side*(half-.174*unit);
    place('Footstone',foot,-top,.007,unit,.21*side);
    place('Chock',side*(half-.26*unit),-top,.045,unit*.88,-.22*side);
    const cheek=min(unit,w*(side<0?.48:.62));
    const broad=w>=1.04 && h>=.81;
    const rows=max(1,Math.ceil((h-.19*unit)/((broad?.342:.304)*cheek)));
    for(let j=0;j<rows;j++) {
      const phase=side+4.31*j;
      // Keep the lower passage clear for the return flight. Build the
      // upper cheeks out of larger, offset shoulders and tipped wedges.
      const bed=-top+.11*unit+j*(h-.2*unit)/rows;
      const shoulder=broad && (bed>.01 || side<0 && bed<-.34);
      const size=cheek*(shoulder ? 1.05+.145*cos(phase) : .89+.095*sin(phase));
      const y=bed+(shoulder?.044*size*sin(phase):0);
      // Vary the exposed shoulder, including showing the back of alternate
      // pieces. Keep the moss upright and turn the high stones behind Oak.
      const yaw=(j%3===1?PI:0)+.3*sin(phase);
      const recess=y>.19*h?.102:.029+.022*cos(phase);
      if(tight && y<.07 && y+.39*size>-.07) {
        place('Pillar',-half-.009,y,-.19*size,size,yaw);
      } else if(shoulder) {
        place('Pillar',side*(half-(.108+.039*sin(phase))*size),y,
          -recess-.013*size,size,yaw+.41*cos(phase),side*(.13+.22*sin(phase)));
        if(bed>.01 && j%2===1) {
          place('Chock',side*(half-.115*size),y+.09*size,-.016,size*.84,-yaw,.28*side);
        }
      } else place('Pillar',side*(half-.092*size),y,-recess,size,yaw,.062*sin(phase));
    }
    // Turn bare slate under each shoulder and into the first return.
    // Leave room for the bird on both sides of the trunk.
    const corner=min(cheek*.84,h*.93);
    place('Cleavage',side*(half-.083*corner),top-.125*corner,-.048*corner,
      corner,side*.28,side*(1.02+.22*side));
    const size=min(.97,unit*1.12,w*.72),courses=Math.ceil(h/(.263*size));
    for(let j=0;j<courses;j++) {
      const y=-top+(j+.5)*h/courses;
      const turn=side*(1.06+.18*cos(j+side));
      place('Cleavage',side*(half+(tight?.184:side<0?.108:.056)*size),y,-.183,size,turn,.21*sin(4*j+side));
      place('Cleavage',side*(half*1.24+.11*size),y,-.47,size*1.18,turn*.81,-.16*cos(j));
    }
  }
  const columns=max(2,Math.ceil(w/(.347*unit)));
  for(let j=0;j<columns;j++) {
    const x=w*((j+.5)/columns-.5),a=sin(1.81*j+1);
    const size=min(unit*1.02,w/columns*(2.83+.23*a));
    // Break up the straight band of backing. Bring the inner brow over
    // the deep gap, recess the shoulders behind the two fork silhouettes.
    const saddle=.063+.108*sin(PI*abs(2*x/w));
    // Seat the centre key in the back course, with adjoining blocks
    // overlapping its shoulders. A face-on isolated slab reads as loose.
    const centre=abs(x)<.12*w;
    const tilt=columns>3 && !centre ? .21*a-.085*Math.sign(x) : .093*a;
    place('Keystone',x,top-(.038+.033*a)*unit,-(saddle+(centre?.075:0))*size,size,
      .19*a+(columns>3 && !centre && j%3===2?PI:0),tilt);
    // A centred slab at full size can obstruct a loaded flight in front
    // of the sill, particularly on wide, shallow walls.
    const toe=x<0 ? min(size,h*.78) : size;
    place('Cleavage',x,-top+.063*unit,-.058,toe,.17*a,.085*cos(j));
    place('Keystone',x*1.04,top*1.02,-.225,size*1.15,-.16*a,-.1*a);
  }
  // Run the stepped landing into the first return. Its centre is 2.8 mm
  // below the exported top pivot. Put the feet there, clear of the wall.
  const [x,y,z]=fit.roost.nest;
  const size=min(1,max(.52,w*.76));
  place('Cleavage',x+.147*size,y-.18*size,z-.052*size,size,.19,.048);
  place('Perch',x,y,z,size,0);
  const batch=new BufferGeometry();
  for(const [key,data,n] of [['position',xyz,3],['normal',normals,3],['uv',uv,2]]) {
    batch.setAttribute(key,new Float32BufferAttribute(data,n));
  }
  batch.setIndex(index);
  batch.computeBoundingBox();
  batch.computeBoundingSphere();
  return batch;
}
