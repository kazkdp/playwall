// Permanent oak leaves. Build the sprays once at actual bark contacts.
// They share the masked garden draw. The separate flowering vines grow
// over them, so the first rack and the mature crown have different outlines.
import { Color, Uint8BufferAttribute, Vector3 } from 'three';

const {sin,cos,min,max,abs,PI}=Math;
// Offset each little crown along its own limb. The back row catches
// the key, while the skirt hangs in front of the twig in half light.
const sprays=[
  [-.39,.26,.09,8], [.25,.51,.16,9], [.51,.08,.28,7], [-.05,.014,.46,7],
];
// Master x,y,z, crown radius, outward pitch. A little air between fans
// keeps the lower cut and the tall right fork legible in silhouette.
const buds=[
  [-.789,.382,.012,.156,-.71],[-.644,.533,-.10,.185,-.57],
  [-.514,.542,-.06,.147,.04],[-.408,.603,-.04,.192,.26],
  [-.138,.512,-.10,.119,.58],[.146,.372,-.14,.097,-.32],
  [.531,.721,-.15,.192,-.39],[.797,.588,.065,.17,.35],
  [.789,.339,.218,.152,.61],
  [-.752,.138,.187,.114,-1.22],[.682,.289,.156,.094,.56],
];
const greens=[0x8ca032,0x63862c,0x9cb437,0x458239,0x80962b,0x346237];
// Lobes have round outer shoulders and narrow valleys. Bias the two
// halves slightly along the rib so they do not form symmetric chevrons.
const outline=[.009,.018,.132,.162,.145,.072,.212,.251,.221,.105,
  .246,.279,.249,.119,.209,.236,.194,.092,.122,.117,.089,.006];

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
  function twig(a,b,radius) {
    const start=xyz.length/3;
    const dir=b.clone().sub(a).normalize();
    const axis=new Vector3(-dir.y,dir.x,0).normalize();
    const up=new Vector3().crossVectors(axis,dir);
    for(let i=0;i<2;i++) for(let j=0;j<4;j++) {
      const a0=PI*j/2,r=radius*(1-.64*i);
      p.copy(i?b:a).addScaledVector(axis,r*cos(a0)).addScaledVector(up,r*sin(a0));
      vertex(p,0,-3,0x877035,.55+.18*sin(a0));
      const m=start+j,n=start+(j+1)%4;
      if(i) index.push(m,n,m+4,m+4,n,n+4);
    }
  }
  function leaf(base,length,theta,tilt,seed,upper) {
    const start=xyz.length,n=index.length;
    const dir=new Vector3(sin(theta),cos(theta),tilt).normalize();
    const side=new Vector3(cos(theta),-sin(theta),0).applyAxisAngle(dir,.67*sin(7.7*seed));
    const normal=new Vector3().crossVectors(side,dir);
    const colour=greens[seed%greens.length];
    const curl=.011+.097*sin(seed*13);
    for(let j=0;j<outline.length;j++) {
      const t=j/(outline.length-1),width=outline[j],arch=sin(PI*t);
      for(let s=-1;s<=1;s++) {
        const bend=arch*sin(seed+4*t);
        const along=t+arch*s*(.018*sin(seed*7)+.012*bend);
        p.copy(base).addScaledVector(dir,length*along)
          .addScaledVector(side,length*(s*width*(1.07+.12*cos(seed))+.062*arch*cos(seed)))
          .addScaledVector(normal,length*(.176*arch-abs(s)*width*(.31+.124*bend)+curl*t*t));
        p.y+=length*(.146*arch-(upper?.205:.34)*t*t);
        // Cull whole blades at a low ceiling. Keep the projecting edge
        // well behind the back glasses and the crystal swing.
        const lamp=anchors.lights[p.x<0?0:1];
        const inLamp=p.z>lamp.z-.043*lamp.scale && abs(p.x-lamp.x)<.046*lamp.scale
          && abs(p.y-lamp.y)<.061*lamp.scale;
        if(inLamp || p.y>top || p.z>.289 || abs(p.x)>w/2-.004 || (abs(p.x)<w*.32 && p.z>.082)) {
          xyz.length=tint.length=start;
          uv.length=start/3*2;
          index.length=n;
          return;
        }
        const light=(upper?1.04:.415)*(.20+.71*t+.14*(1-abs(s))+.074*sin(seed));
        vertex(p,s,-1-t,colour,light);
        const i=xyz.length/3-1;
        if(j && s>-1) index.push(i-4,i-3,i,i-4,i,i-1);
      }
    }
  }
  buds.forEach(([x,y,z,r,bend],i)=>{
    const seat=anchors.socket(x,y,z);
    if(!seat) return;
    const size=r*scale;
    const small=i>=9;
    let blades=0;
    const side=x<0?-1:1;
    for(let branch=0;branch<(small?2:4);branch++) {
      const [dx,dy,dz,count]=sprays[branch];
      const end=seat.clone().add(new Vector3(
        .54*bend+side*dx+.11*cos(i*7+branch),
        dy+.093*sin(23*i+5*branch),dz).multiplyScalar(size));
      // Keep the central sprays behind all possible rear glass positions.
      const limit=abs(end.x)<w*.31?.081:.275;
      end.z=min(end.z,limit-(small?.38:.65)*size);
      end.y=min(end.y,top-.012);
      end.x=max(-w/2+.014,min(w/2-.014,end.x));
      if(end.y<seat.y-size || seat.z>limit) continue;
      const root=seat.clone();root.z-=.006;
      const start=xyz.length/3;
      const first=index.length;
      twig(root,end,.043*size);
      const stalk=xyz.length;
      for(let j=0;j<count;j++) {
        const seed=100*i+16*branch+j;
        const length=size*(.76+.161*sin(seed*7.14))*(branch<2?1:.87);
        // Curved fans that roll out left and right, with younger
        // upright shoots breaking through the sunlit upper tier.
        const sweep=j/(count-1)*2-1;
        const fan=PI+.39*bend+2.32*sweep+.28*sin(11*seed);
        const theta=branch%2===0 ? j*2.399963+1.14*i+bend : fan;
        const tilt=.38+.49*cos(seed*7.7);
        leaf(end,length,theta,tilt,seed,branch<2);
      }
      if(xyz.length===stalk) {
        // The lamp or ceiling culled every leaf on this stalk.
        xyz.length=tint.length=start*3;
        uv.length=start*2;
        index.length=first;
      } else {
        blades+=(xyz.length-stalk)/(9*outline.length);
      }
    }
    if(blades) shelters.push({seat,size,density:min(.62,.032*blades)});
  });
  shadeForks(anchors.wood,shelters);
  // A few quiet trailers hug the outer elbows. Keep them well away
  // from the shelf and omit them where the wall is too small.
  if(w<1.22 || h<.86) return;
  for(const [x,y,z,sign] of [[-.746,.094,.195,-1],[.688,.281,.162,1],[-.66,.33,-.11,1],[.79,.525,.031,1]]) {
    let joint=anchors.socket(x,y,z);
    if(!joint) continue;
    const count=y>.4?5:9;
    for(let i=0;i<count;i++) {
      const u=i/(count-1);
      const tip=joint.clone().add(new Vector3(.009*sign*cos(6*u),-.029,.017*(1-u)**3).multiplyScalar(scale));
      // The first joint of a trailer can sit on the rising side
      // of the cut. Skim over it instead of running through it.
      const face=anchors.contact(tip.x,tip.y);
      if(face && face.z>tip.z && face.z-tip.z<.045) tip.z=face.z+.003;
      if(tip.z>.274 || abs(tip.x)<.332*w) break;
      twig(joint,tip,.0021*scale);
      const size=scale*(.053-.024*u);
      leaf(tip,size,PI+sign*(i%2?-1.14:.89),.24,121+i,i<3);
      joint=tip;
    }
  }
}


// Soft contact under the actual surviving leaf clusters. Compute once
// in fitted metres. The permanent foliage is still except at the tips.
function shadeForks(wood,shelters) {
  const p=wood.attributes.position;
  const sun=new Uint8Array(p.count).fill(255);
  for(const {seat,size,density} of shelters) {
    const radius=size*1.23;
    for(let i=0;i<p.count;i++) {
      const dy=p.getY(i)-seat.y;
      if(dy>radius || dy< -radius) continue;
      const dx=p.getX(i)-seat.x+.43*dy;
      const dz=p.getZ(i)-seat.z-.36*dy;
      const d=(dx*dx+.73*dy*dy+dz*dz)/(radius*radius);
      if(d<1) sun[i]*=1-density*(1-d)*(1-d);
    }
  }
  wood.setAttribute('exposure',new Uint8BufferAttribute(sun,1,true));
}
