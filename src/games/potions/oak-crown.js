// Permanent fans grow from the fitted wood. They share the masked garden
// draw, leaving the independently fed climbing ivy in the vine draw.
import { Color, Vector3 } from 'three';

const {sin,cos,min,max,abs,PI}=Math;
// Master contact, scale and lean. Leave air under the elbows and
// preserve the low cut, the open saddle and the two crystal trios.
const buds=[
  [-.789,.382,.012,.159,-.68],[-.644,.533,-.10,.188,-.51],
  [-.514,.542,-.06,.137,.1],[-.408,.603,-.04,.192,.33],
  [-.138,.512,-.10,.132,.51],[.146,.372,-.14,.106,-.32],
  [.531,.721,-.15,.181,-.34],[.797,.588,.065,.17,.35],
  [.789,.339,.218,.155,.58],
  [-.752,.138,.187,.127,-1.06],[.682,.289,.156,.102,.52],
];
// Each spray is a drooping fan. Back skirts sit in deep green shade,
// followed by a middle tier, a forward lip and the sunlit upper rosette.
// Offsets, number of blades, relative blade length and exposure.
const sprays=[
  [-.34,.10,.12,6,.76,.31], [.44,.23,.24,6,.80,.60],
  [-.16,.32,.48,7,.85,.98], [.04,.49,.32,6,.71,1.39],
];
const greens=[0x8ca137,0x708f2e,0xa2b336,0x538234,0x809a30,0x659034];
// Cross sections along the midrib, width in units of leaf length.
// Shallower valleys on the first pair and a round terminal lobe keep a
// recognisable oak outline at arm's length. Trailing ivy has its own cut.
const oak=[
  [0,.009],[.09,.013],[.118,.083],[.141,.159],[.178,.192],[.215,.194],
  [.255,.16],[.273,.094],[.296,.101],[.315,.217],[.354,.263],[.396,.281],
  [.437,.266],[.485,.212],[.504,.132],[.526,.138],[.55,.261],[.593,.308],
  [.646,.311],[.687,.28],[.716,.218],[.739,.131],[.76,.128],[.798,.183],
  [.848,.184],[.904,.16],[.955,.11],[.987,.061],[1,.005],
];
const ivy=[[0,.018],[.13,.025],[.17,.29],[.25,.38],[.355,.26],
  [.46,.32],[.62,.21],[.75,.15],[1,.004]];

export function oakCrown(w,h,space,anchors,xyz,uv,index,tint) {
  const scale=min(1.22,w/1.72,h/1.15);
  const top=(space?.ceilY??Infinity)-.032;
  const p=new Vector3(),colour=new Color();
  const shelters=[];
  function vertex(point,s,t,hex,light) {
    xyz.push(point.x,point.y,point.z);
    uv.push(s,t);
    colour.setHex(hex).multiplyScalar(light);
    tint.push(colour.r,colour.g,colour.b);
  }
  function rewind(start,first) {
    xyz.length=tint.length=start;
    uv.length=start/3*2;
    index.length=first;
  }
  function twig(a,b,radius) {
    const start=xyz.length/3;
    const dir=b.clone().sub(a).normalize();
    const axis=new Vector3(-dir.y,dir.x,0).normalize();
    const up=new Vector3().crossVectors(axis,dir);
    for(let i=0;i<2;i++) for(let j=0;j<4;j++) {
      const a0=PI*j/2,r=radius*(1-.64*i);
      p.copy(i?b:a).addScaledVector(axis,r*cos(a0)).addScaledVector(up,r*sin(a0));
      vertex(p,0,-3,0x73582a,.55+.18*sin(a0));
      const m=start+j,n=start+(j+1)%4;
      if(i) index.push(m,n,m+4,m+4,n,n+4);
    }
  }
  function leaf(base,length,angle,lift,depth,seed,light,trail=false) {
    const start=xyz.length,first=index.length;
    const shape=trail?ivy:oak;
    const dir=new Vector3(sin(angle),lift-.68*cos(angle),depth);
    if(!trail) {
      dir.x*=1.17;
      dir.y*=.71;
    }
    dir.normalize();
    const side=new Vector3(cos(angle),sin(angle),0);
    side.addScaledVector(dir,-side.dot(dir)).normalize().applyAxisAngle(dir,.31*sin(7.7*seed));
    const normal=new Vector3().crossVectors(dir,side);
    const hue=greens[seed%greens.length];
    const roll=.36+.13*sin(seed*3.16);
    const breadth=1.06+.14*cos(seed*5);
    const bias=.085*sin(2.8*seed);
    for(const [t,width] of shape) {
      const arch=sin(PI*t);
      for(let s=-1;s<=1;s++) {
        const rim=abs(s)*width;
        const along=t+s*arch*.018*sin(seed*7)+rim*(.12+.07*cos(seed));
        p.copy(base).addScaledVector(dir,length*along)
          .addScaledVector(side,length*(s*width*breadth*(1+s*bias)+bias*t*t))
          .addScaledVector(normal,length*(.097*arch-rim*(roll+.15*s*cos(4*t+seed))));
        p.y+=length*((trail?.06:.19)*arch-(.16+bias)*t*t);
        // Reject the whole blade rather than trimming lobes at a lamp,
        // a low scan or the swept volume of the rear glass and gems.
        const lamp=anchors.lights[p.x<0?0:1];
        const inLamp=p.z>lamp.z-.043*lamp.scale && abs(p.x-lamp.x)<.046*lamp.scale
          && abs(p.y-lamp.y)<.061*lamp.scale;
        if(inLamp || p.y>top || p.y< -h/2 || p.z>.287 || abs(p.x)>w/2-.005 ||
            (abs(p.x)<w*.33 && p.z>.081)) {
          rewind(start,first);
          return false;
        }
        const sun=.24+.65*t+.29*arch+.17*s*side.y+.085*sin(seed)+.12*(1-abs(s));
        vertex(p,s,-1-t,hue,light*sun);
        const i=xyz.length/3-1;
        if(t && s>-1) index.push(i-4,i-3,i,i-4,i,i-1);
      }
    }
    return true;
  }
  buds.forEach(([x,y,z,r,bend],i)=>{
    const seat=anchors.socket(x,y,z);
    if(!seat) return;
    const size=r*scale;
    const side=x<0?-1:1;
    let blades=0;
    for(let branch=0;branch<(i>=9?3:4);branch++) {
      const [dx,dy,dz,count,span,light]=sprays[branch];
      const end=seat.clone().add(new Vector3(
        .42*bend+side*dx+.12*cos(i*7+branch),
        dy+.09*sin(23*i+5*branch),dz).multiplyScalar(size));
      // At a shallow ceiling roll the fan forward and down. Do not
      // slide its base through a slim limb to make room for the tips.
      const limit=abs(end.x)<w*.33?.081:.282;
      const reach=min(.54*size,max(.012,limit-seat.z));
      end.z=min(end.z,limit-reach);
      end.y=min(end.y,top-.043*size);
      end.x=max(-w/2+.021,min(w/2-.021,end.x));
      if(end.y<seat.y-size || seat.z>limit) continue;
      const root=seat.clone();root.z-=.005;
      const start=xyz.length,first=index.length;
      twig(root,end,.039*size);
      const before=blades;
      for(let j=0;j<count;j++) {
        const seed=100*i+16*branch+j;
        const sweep=j/(count-1)*2-1;
        // Crown the horizontal limbs with broad, shallow fans. Break
        // up the outline with a few smaller leaves at the very top.
        const fan=.29*bend+(branch===3?2.26:1.90)*sweep+.16*sin(11*seed);
        const lift=min(.18*branch-.45+.12*sin(seed*1.55),(top-end.y)/size-.21);
        const depth=min(reach/size,.49+.19*cos(seed*2.1));
        const length=size*span*(.93+.16*sin(seed*7.14)+.09*abs(sweep));
        if(leaf(end,length,fan,lift,depth,seed,light)) blades++;
      }
      if(blades===before) rewind(start,first);
    }
    if(blades) shelters.push({seat,size,density:min(.74,.044*blades)});
  });
  shadeForks(anchors.wood,shelters);
  if(w<1.22 || h<.86) return;
  // Short ivy trails follow the wood for a few joints, then fall freely.
  for(const [x,y,z,sign,count] of [[-.746,.094,.195,-1,8],[.688,.281,.162,1,6],
      [-.66,.33,-.11,1,5],[.79,.525,.031,1,7]]) {
    let joint=anchors.socket(x,y,z);
    if(!joint) continue;
    for(let i=0;i<count;i++) {
      const u=i/(count-1);
      const tip=joint.clone().add(new Vector3(.012*sign*cos(7*u),-.031,.016*(1-u)**3).multiplyScalar(scale));
      const face=anchors.contact(tip.x,tip.y);
      if(face && face.z>tip.z && face.z-tip.z<.045) tip.z=face.z+.003;
      if(tip.z>.274 || abs(tip.x)<.332*w || tip.y< -h/2+.06) break;
      twig(joint,tip,.0021*scale);
      leaf(tip,scale*(.062-.029*u),sign*(i%2?-1.03:.96),-.36,.21,121+i,.96-.28*u,true);
      joint=tip;
    }
  }
}

function shadeForks(wood,shelters) {
  const p=wood.attributes.position;
  const sun=wood.attributes.exposure.array;
  for(const {seat,size,density} of shelters) {
    const radius=size*1.26;
    for(let i=0;i<p.count;i++) {
      const dy=p.getY(i)-seat.y;
      if(dy>radius || dy< -radius) continue;
      const dx=p.getX(i)-seat.x+.43*dy;
      const dz=p.getZ(i)-seat.z-.36*dy;
      const d=(dx*dx+.73*dy*dy+dz*dz)/(radius*radius);
      if(d<1) sun[i]*=1-density*(1-d)*(1-d);
    }
  }
}
