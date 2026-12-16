// Wall-local metres. The wall centre is the origin, not the floor.
// No eye-dependent geometry: the two eyes must see the same rock at the lip.
import { BufferGeometry, Float32BufferAttribute, Vector3 } from 'three';
import { trunkRadius } from './tree-shape.js';

const {abs, sin, cos, PI, min, max, hypot} = Math;
const tau = 2*PI;
const pow = (x,k)=>Math.sign(x)*abs(x)**k;
const saturate = t=>min(1,max(0,t));

export function caveLayout(w,h,space) {
  const floor = space?.floorY ?? -1.4;
  const ceiling = space?.ceilY ?? 1.2;
  const lane = (w*.5+trunkRadius(w))*.5;
  const nest = [lane*1.06,-.175*h,-.26];
  const anchors = {
    PondFlight:[lane,.015*h,-.128],
    WalkFlight:[-lane*1.16,.045*h,-.59],
  };
  return {
    floor,ceiling,anchors,spring:{nest,scale:min(.48,w*.34)},
    destination:{perch:new Vector3(-lane*1.38,.04*h,-1.95),cargoScale:.32},
  };
}

export function grottoStone(w,h,space,home,fit) {
  const {floor,ceiling}=fit;
  const positions=[],index=[],shades=[];
  let seed=8246;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const scale=min(.133,w*.083,h*.144);
  const left=space?.scanned ? min(-w/2,space.x0+.018) : -w/2-.16;
  const right=space?.scanned ? max(w/2,space.x1-.018) : w/2+.16;
  function vertex(x,y,z,shade,moss) {
    // Cut a saddle in the upper lip, leaving the oak fork and hanging
    // crystals in front of stone. The same offset applies inside and out.
    const crown=saturate((y/h-.24)*5)*saturate((.381-abs(x)/w)*5.8);
    z-=.147*crown*crown*(3-2*crown)*saturate((z+.42)*4);
    if(z>0) {
      // Recess the Home socket. Keep solids under the rear shelf and
      // under the lantern brackets. Only the low buttresses reach farther.
      const gap=saturate((hypot(x-home.x,y-home.y)-.133)/.16);
      const depth=.065+.13*saturate((-y-h/2-.08)*3)+.045*saturate((abs(x)-.315)*6)*saturate((.39-y/h)*8);
      const seat=gap*gap*(3-2*gap);
      z=depth*Math.tanh(z/depth)*seat-.025*(1-seat);
      x=min(right,max(left,x));
      y=min(ceiling-.015,y);
    }
    positions.push(x,max(floor,y),z);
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
    const z=loops[row],d=max(0,-z),a=tau*u;
    const p=rim(a);
    const cut=scale*([.66,.03,-.32,-.39][row]??(-.39+.17*sin(11*a+7*d)+.14*sin(17*a-2*d)));
    const flare=1+d*(.57+.11*sin(5*a+3*d));
    vertex((p.x+cut*cos(a))*flare,(p.y+cut*sin(a))*flare,z,.49,.28);
  });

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
  // The adult can place the wall well above the floor. Its feet have
  // their own courses instead of stretching the cave or moving the rack.
  for(const side of [-1,1]) {
    const drop=-h*.5-floor;
    if(drop<.035) continue;
    const n=max(1,Math.ceil(drop/(scale*2.03)));
    const foot=side*w*(side<0?.379:.407);
    // A continuous foundation behind the stepped slabs. At compact wall
    // sizes a metre of stone can be exposed between the lip and the floor.
    // Interlock both ends of each slab with this face, even on a side view.
    const bed=t=>.54+.11*sin(10*t+side)+.21*(1-t);
    grid(24,16,(u,t)=>{
      const a=tau*u;
      const ridge=sin(5*a+3*t)+.48*cos(9*a-7*t);
      const axis=side*w*(.306+.022*sin(7*t+side));
      const radius=w*(.138+.046*(1-t))+.014*ridge;
      const x=axis+radius*cos(a);
      const y=floor+(drop+scale*.51)*t;
      const z=.033+.062*sin(a)*bed(t)+.012*ridge;
      vertex(x,y,z,.64+.088*ridge+.06*sin(24*t+side),.29);
    });
    for(let j=0;j<n;j++) {
      const t=(j+.5)/n, r=max(drop/n*.82,scale*.91)*(.85+random()*.27);
      const x=foot+side*scale*(.37*sin(j*4+side)+.26*(1-t));
      block(x,floor+drop*t,.008,r,(side<0?.41:-.23)+.52*(random()-.5),j%2?0:3,.89);
      block(x-side*r*.34,floor+drop*t,.061,r*.52,.51*side,j%2?4:1,.98);
      if(!j || j%3===2) block(x-side*r*.83,floor+drop*j/n+r*.36,.062,r*.86,.13*side,2,1);
    }
    for(let j=0;j<5;j++) {
      const size=scale*(.43+random()*.53);
      block(foot+side*scale*(j-2.63),floor+size*.31,.09+random()*.084,
        size,(random()-.5)*.86,j%3===1?2:5,.87);
    }
  }
  const [x,y,z]=fit.spring.nest, ledge=min(.12,.09*w);
  block(x,y-.55*ledge,z,ledge,0,4,.92,true);
  block(x+ledge*.7,y-ledge,z-.048,ledge*.93,.21,3,.37);
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(positions,3));
  geo.setAttribute('stone',new Float32BufferAttribute(shades,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}
