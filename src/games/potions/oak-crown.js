// Permanent oak leaves. Build the rosettes once at actual bark contacts.
// They share the masked garden draw. The separate flowering vines grow
// over them, so the first rack and the mature crown have different outlines.
import { Color, Vector3 } from 'three';

const {sin,cos,min,max,abs,PI}=Math;
const turns=2.39996323;
// Master x,y,z, crown radius, outward pitch. A little air between fans
// keeps the lower cut and the tall right fork legible in silhouette.
const buds=[
  [-.808,.387,.012,.127,-.71],[-.644,.533,-.10,.161,-.57],
  [-.514,.542,-.06,.122,.04],[-.408,.603,-.04,.164,.26],
  [-.151,.512,-.10,.117,.58],[.146,.372,-.14,.096,-.32],
  [.531,.721,-.15,.159,-.39],[.822,.644,.065,.14,.35],
  [.82,.345,.218,.119,.61],
];
const greens=[0x88ab3e,0x699b3e,0xa6bf40,0x57953f,0x83ad39,0x467f37];
// Pairs of rounded lobes, narrowing to a final lobe at the tip.
const outline=[.014,.129,.225,.17,.31,.235,.33,.204,.227,.142,.012];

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
    const dir=new Vector3(sin(theta),cos(theta),tilt).normalize();
    const side=new Vector3(cos(theta),-sin(theta),0).applyAxisAngle(dir,.8*sin(7.7*seed));
    const normal=new Vector3().crossVectors(side,dir);
    const colour=greens[seed%greens.length];
    const curl=.19+.11*sin(seed*13);
    for(let j=0;j<outline.length;j++) {
      const t=j/(outline.length-1),width=outline[j],arch=sin(PI*t);
      for(let s=-1;s<=1;s++) {
        p.copy(base).addScaledVector(dir,length*t)
          .addScaledVector(side,length*(s*width+.09*arch*cos(seed)))
          .addScaledVector(normal,length*(.17*arch-abs(s)*width*.37+curl*t*t));
        p.y-=length*(upper?.23:.39)*t*t;
        if(p.y>top || abs(p.x)>w/2-.004) return false;
        vertex(p,s,-1-t,colour,(upper?.74:.46)*(.44+.57*t+.15*(1-abs(s))+.12*sin(seed)));
        const i=xyz.length/3-1;
        if(j && s>-1) index.push(i-4,i-3,i,i-4,i,i-1);
      }
    }
    return true;
  }
  buds.forEach(([x,y,z,r,bend],i)=>{
    const seat=anchors.socket(x,y,z);
    if(!seat) return;
    const size=r*scale;
    for(let branch=0;branch<4;branch++) {
      const angle=bend+[0,-1.25,1.32,2.97][branch];
      const end=seat.clone().add(new Vector3(.41*sin(angle),.31+.34*cos(angle),
        .18+.15*branch).multiplyScalar(size));
      // Keep the central sprays behind all possible rear glass positions.
      const limit=abs(end.x)<w*.31?.081:.263;
      end.z=min(end.z,limit-.78*size);
      end.y=min(end.y,top-.012);
      end.x=max(-w/2+.014,min(w/2-.014,end.x));
      if(end.y<seat.y-size || seat.z>limit) continue;
      const root=seat.clone();root.z-=.006;
      twig(root,end,.046*size);
      const count=branch===0?12:8;
      for(let j=0;j<count;j++) {
        const seed=100*i+16*branch+j;
        const length=size*(.65+.18*sin(seed*7.14))*(branch===0?1:.88);
        const start=xyz.length,n=index.length;
        const ok=leaf(end,length,j*turns+angle,.27+.48*cos(seed*11),seed,branch<2);
        // Cull a whole blade at a low ceiling instead of clipping the tip.
        if(!ok) {
          xyz.length=tint.length=start;
          uv.length=start/3*2;
          index.length=n;
        }
      }
    }
  });
}
