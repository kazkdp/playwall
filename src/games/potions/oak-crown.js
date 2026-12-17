// Permanent oak leaves. Build the rosettes once at actual bark contacts.
// They share the masked garden draw. The separate flowering vines grow
// over them, so the first rack and the mature crown have different outlines.
import { Color, Vector3 } from 'three';

const {sin,cos,min,max,abs,PI}=Math;
const turns=2.39996323;
// Master x,y,z, crown radius, outward pitch. A little air between fans
// keeps the lower cut and the tall right fork legible in silhouette.
const buds=[
  [-.789,.382,.012,.156,-.71],[-.644,.533,-.10,.185,-.57],
  [-.514,.542,-.06,.147,.04],[-.408,.603,-.04,.192,.26],
  [-.138,.512,-.10,.119,.58],[.146,.372,-.14,.097,-.32],
  [.531,.721,-.15,.192,-.39],[.797,.588,.065,.17,.35],
  [.82,.345,.218,.139,.61],
];
const greens=[0x8ca533,0x73963c,0xb0bc3c,0x4a8134,0x7f9f34,0x376c39];
// Lobes have round outer shoulders and narrow valleys. Bias the two
// halves slightly along the rib so they do not form symmetric chevrons.
const outline=[.009,.018,.112,.149,.136,.097,.211,.236,.206,.141,
  .246,.267,.241,.155,.19,.197,.164,.093,.115,.095,.061,.006];

export function oakCrown(w,h,space,anchors,xyz,uv,index,tint) {
  const scale=min(1.22,w/1.72,h/1.15);
  const top=(space?.ceilY??Infinity)-.032;
  const p=new Vector3(),colour=new Color();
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
    const side=new Vector3(cos(theta),-sin(theta),0).applyAxisAngle(dir,.8*sin(7.7*seed));
    const normal=new Vector3().crossVectors(side,dir);
    const colour=greens[seed%greens.length];
    const curl=.084+.11*sin(seed*13);
    for(let j=0;j<outline.length;j++) {
      const t=j/(outline.length-1),width=outline[j],arch=sin(PI*t);
      for(let s=-1;s<=1;s++) {
        const bend=arch*sin(seed+4*t);
        const along=t+arch*s*(.018*sin(seed*7)+.012*bend);
        p.copy(base).addScaledVector(dir,length*along)
          .addScaledVector(side,length*(s*width+.074*arch*cos(seed)))
          .addScaledVector(normal,length*(.21*arch-abs(s)*width*(.35+.14*bend)+curl*t*t));
        p.y-=length*(upper?.29:.43)*t*t;
        // Cull whole blades at a low ceiling. Keep the projecting edge
        // well behind the back glasses and the crystal swing.
        const lamp=anchors.lights[p.x<0?0:1];
        const inLamp=p.z>lamp.z-.043*lamp.scale && abs(p.x-lamp.x)<.046*lamp.scale
          && abs(p.y-lamp.y)<.061*lamp.scale;
        if(inLamp || p.y>top || abs(p.x)>w/2-.004 || (abs(p.x)<w*.32 && p.z>.082)) {
          xyz.length=tint.length=start;
          uv.length=start/3*2;
          index.length=n;
          return;
        }
        const light=(upper?.92:.40)*(.25+.63*t+.16*(1-abs(s))+.081*sin(seed));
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
    for(let branch=0;branch<4;branch++) {
      const angle=bend+[0,-1.38,1.28,2.97][branch];
      const end=seat.clone().add(new Vector3(.49*sin(angle),.37+.36*cos(angle),
        .26+.12*branch).multiplyScalar(size));
      // Keep the central sprays behind all possible rear glass positions.
      const limit=abs(end.x)<w*.31?.081:.263;
      end.z=min(end.z,limit-.73*size);
      end.y=min(end.y,top-.012);
      end.x=max(-w/2+.014,min(w/2-.014,end.x));
      if(end.y<seat.y-size || seat.z>limit) continue;
      const root=seat.clone();root.z-=.006;
      twig(root,end,.046*size);
      const count=branch===0?10:7;
      for(let j=0;j<count;j++) {
        const seed=100*i+16*branch+j;
        const length=size*(.71+.17*sin(seed*7.14))*(branch===0?1:.92);
        // Most blades turn out and down, exposing the cup of each spray.
        const theta=j*turns+angle;
        leaf(end,length,theta+.32*sin(theta),.31+.45*cos(seed*11),seed,branch<2);
      }
    }
  });
  // A few quiet trailers hug the outer elbows. Keep them well away
  // from the shelf and omit them where the wall is too small.
  if(w<1.22 || h<.86) return;
  for(const [x,y,z,sign] of [[-.67,.141,.19,-1],[.688,.281,.162,1]]) {
    let joint=anchors.socket(x,y,z);
    if(!joint) continue;
    for(let i=0;i<9;i++) {
      const u=i/8;
      const tip=joint.clone().add(new Vector3(.009*sign*cos(6*u),-.029,.017*(1-u)**3).multiplyScalar(scale));
      twig(joint,tip,.0025*scale);
      const size=scale*(.065-.033*u);
      leaf(tip,size,PI+sign*(i%2?-1.14:.89),.24,121+i,i<3);
      joint=tip;
    }
  }
}
