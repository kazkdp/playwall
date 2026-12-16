// Small-scale woodland at the lip. Everything is built once relative
// to the 78 x 60 mm opening. One mesh, including the growing primroses.
import { CatmullRomCurve3, Float32BufferAttribute, Vector3 } from 'three';
import { sculpt } from './harvest-art.js';

const {sin,cos,PI}=Math,tau=2*PI;

export function rootGarden(grotto=false) {
  const g=sculpt();
  // The roots start inside the root flare, roll around the outer wall of
  // the cavity and disappear into its underside. Never cross the pour.
  function root(knots,width) {
    // The grotto already has a structural hollow and sweeping roots.
    if(grotto) return;
    const curve=new CatmullRomCurve3(knots.map(a=>new Vector3(...a)));
    const n=22,frame=curve.computeFrenetFrames(n,false),p=new Vector3();
    g.surface(10,n,(u,t,add)=>{
      const i=Math.round(n*t), a=tau*u;
      const r=width*(.035+.965*sin(PI*t)**.52)*(1-.58*t*t)*(.97+.10*sin(3*a+7*t)+.06*cos(5*a-8*t));
      curve.getPointAt(t,p);
      p.addScaledVector(frame.normals[i],r*cos(a)).addScaledVector(frame.binormals[i],r*sin(a));
      add(p.x,p.y,p.z,0xffdeac,u,t,.42+.25*sin(a)+.12*cos(a*3+t*8));
    });
  }
  root([[-.025,.018,-.101],[-.078,.051,-.072],[-.123,.028,-.048],
    [-.123,-.023,.014],[-.074,-.054,.05],[-.018,-.078,.034],[.039,-.055,0]],.029);
  root([[.023,.026,-.103],[.073,.064,-.074],[.103,.004,-.018],
    [.088,-.033,.038],[.046,-.061,.057],[-.021,-.082,.022],[-.105,-.06,-.086]],.023);
  root([[-.064,-.018,-.091],[-.159,-.046,-.041],[-.121,-.061,.005],
    [-.075,-.047,.044],[-.058,-.019,.048]],.016);
  root([[.056,-.029,-.082],[.115,-.059,-.039],[.094,-.044,.011],
    [.06,-.018,.048],[.038,-.022,.045]],.016);

  // UV bands select bark, moss, leaves, spotted caps and two luminous
  // species without extra materials. Soft moss mounds seat each stalk.
  function moss(x,y,z,w,h,d,seed) {
    g.surface(10,5,(u,v,add)=>{
      const a=tau*u, k=sin(PI*v)*(1+.09*cos(a*4+seed)+.06*sin(3*a-seed));
      const up=-cos(PI*v);
      add(x+w*k*cos(a),y+h*up+.003*k*sin(3*a),z+d*k*sin(a),
        seed%2?0x799237:0x567636,2+u,v,.45+.48*up+.15*k*sin(a));
    });
  }
  moss(-.121,.008,-.004,.052,.022,.038,1);
  moss(-.155,-.018,-.022,.044,.024,.034,2);
  moss(-.089,-.036,.042,.043,.017,.021,3);
  moss(-.045,-.061,.048,.027,.013,.016,4);
  moss(.099,-.022,.028,.032,.016,.032,5);
  moss(.098,.029,-.025,.028,.02,.041,6);
  moss(.038,-.058,.064,.031,.011,.014,7);
  moss(-.106,.038,-.044,.036,.019,.029,8);
  moss(-.071,.045,-.046,.033,.017,.021,9);

  function fern(x,y,z,side,size,seed) {
    for(let i=0;i<5;i++) {
      const s=size*(.76+.25*cos(seed+4*i)),dx=side*(.25+.19*i);
      const dy=1.19-.16*i, dz=.39*sin(i*2.4+seed);
      g.surface(4,10,(u,v,add)=>{
        const t=2*u-1, curve=sin(PI*v);
        const w=.16*curve**.63*t*(.86+.14*cos(v*PI*10));
        add(x+s*(dx*v+w*dy),y+s*(dy*v+.25*curve-.35*v*v-w*dx),
          z+s*(dz*v+.14*curve*(1-.74*t*t)),i%2?0x64962d:0x97b440,4+u,v,
          (.24+.75*v+.21*curve)*(1+.18*t+.23*(t===0)));
      });
    }
  }
  fern(-.138,.003,-.032,-1,.096,1);
  fern(-.11,.021,-.065,-1,.083,2);
  fern(-.078,-.032,.041,-1,.042,3);
  fern(.10,.028,-.021,1,.064,5);
  fern(.10,-.019,.03,1,.043,6);

  // Paired leaflets turn along the arch of a narrow central rib. Let
  // two fronds trail over the front, with a third behind the red caps.
  function frond(x,y,z,dx,dy,dz,lift) {
    const at=t=>new Vector3(x+dx*t,y+dy*t+lift*sin(PI*t),z+dz*t);
    g.surface(4,16,(u,t,add)=>{
      const p=at(t),r=.0017*(1-.82*t);
      add(p.x,p.y+r*cos(tau*u),p.z+r*sin(tau*u),0x97b446,4+u,t,.45+.51*t);
    });
    for(let i=2;i<16;i++) {
      const t=i/16,base=at(t),next=at(t+.116);
      const w=.017*(1-.79*t*t),s=i%2?1:-1;
      g.surface(2,4,(u,v,add)=>{
        const p=base.clone().lerp(next,v);
        const k=sin(PI*v),a=(u-.5)*.010*k;
        add(p.x+a,p.y+s*w*v+.003*k,p.z+.004*k+.003*v-.73*Math.abs(a),
          s<0?0x669944:0x89ba42,4+u,v,.34+.5*v+.24*t+.21*(u===.5));
      });
    }
  }
  frond(-.114,.014,.022,-.089,-.022,.021,.024);
  frond(-.067,-.041,.051,.069,-.032,.032,.007);
  frond(.096,-.023,.05,-.064,-.024,.026,.002);
  frond(-.098,.037,-.038,.054,.051,.021,.018);

  function mushroom(x,y,z,h,r,lean,kind) {
    g.surface(8,4,(u,v,add)=>{
      const a=tau*u,w=r*(.38-.18*sin(v*2.4));
      add(x+lean*v*v+w*cos(a),y+h*v,z+w*sin(a),0xffe0a4,4+u,v,.36+.42*v+.14*sin(a));
    });
    // Inturned gills, a pale rolled edge and a domed, off-centre crown.
    const profile=[[0,-.23],[.74,-.09],[.96,-.02],[1,.06],[.88,.38],[.53,.75],[0,.88]];
    g.surface(14,6,(u,v,add)=>{
      const a=tau*u,i=Math.round(v*6),[width,rise]=profile[i];
      const w=r*width*(1+.065*sin(a*3+x*83)),dx=w*cos(a);
      const hex=i<3?0xffe5b5:[0xe23822,0xefa135,0x30b3c1][kind];
      add(x+lean+dx,y+h+r*rise-dx*lean/h,z+w*sin(a),hex,6+kind*2+u,v,
        i<3?.42+.18*cos(a*7):.22+.76*v+.13*sin(a));
    });
  }
  mushroom(-.128,.016,.004,.049,.031,-.009,0);
  mushroom(-.155,-.002,.001,.032,.019,-.012,0);
  mushroom(-.11,.015,.018,.023,.014,.003,0);
  for(const [x,y,z,k] of [[-.092,-.033,.047,1],[.093,-.018,.048,2]]) {
    for(let i=0;i<3;i++) mushroom(x+.011*(i-1),y,z+.007*cos(i*3),
      [.021,.036,.027][i],[.008,.011,.009][i],(i-1)*.006,k);
  }

  const buds=[];
  for(const [x,y,z,start] of [[-.145,-.01,.026,.04],[.11,.026,-.02,.24],
    [-.068,-.032,.053,.45],[.055,-.046,.075,.65],[-.115,.005,.025,.79]]) {
    const size=.009+.003*cos(x*86);
    const origin=new Vector3(x,y,z);
    const first=g.count();
    g.surface(4,1,(u,v,add)=>add(x+.0014*cos(tau*u),y-.012+.022*v,
      z-.013+.018*v+.0014*sin(tau*u),0x728632,4+u,v,.46+.38*v));
    if(grotto) g.surface(6,2,(u,v,add)=>{
      const r=size*(.12+.35*v);
      add(x+r*cos(tau*u),y+.005+.005*v,z+.005+r*sin(tau*u),0x80a336,4+u,v,.48+.32*v);
    });
    g.oval(x,y+.01,z+.005,size*.44,size*.44,size*.33,0xffcb36,0,6);
    for(let i=0;i<5;i++) g.surface(2,4,(u,v,add)=>{
      const a=tau*i/5+x*23, w=(u-.5)*sin(PI*v)**.7;
      add(x+size*(v*cos(a)-w*sin(a)),y+.01+size*(v*sin(a)+w*cos(a)),
        z+.005+size*(.49*v*v-.25*w*w),start>.4?0xf893d5:0xa6a4ff,4+u,v,.55+.61*v);
    });
    buds.push({first,end:g.count(),origin,start});
  }
  const geo=g.geometry();
  const grow=new Float32BufferAttribute(geo.attributes.position.count*4,4);
  for(const {first,end,origin,start} of buds) for(let i=first;i<end;i++) {
    const {x,y,z}=origin;
    grow.setXYZW(i,x,y,z,start);
  }
  geo.setAttribute('bud',grow);
  return geo;
}
