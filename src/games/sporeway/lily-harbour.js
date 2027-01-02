import { Clay,TAU,spline } from './craft.js';
import { V,ease } from './layout.js';
import { blend,BRASS,PETAL,CUT } from './joinery.js';
import { slice } from './shipyard.js';

const {sin,cos,abs,PI,max,min}=Math;
const line=(n,fn)=>Array.from({length:n+1},(_,i)=>fn(i/n));
const gold=0xffc45a,wood=0x813643,cream=0xffdf99;
const VEIN=23,DEW=24,SAIL=3,SILK=5,METAL=7;

// Two index ranges share the same positions, smooth normals and shader.
// From across the bridge skip alternate rings and facets. Keep every
// change in the hull profile, socket, walking surface and rolled edge.
class Lotus extends Clay {
  distant=[];
  grid(n,m,fn,closed=true){
    const base=this.parts.length,w=closed?n:n+1;
    super.grid(n,m,fn,closed);
    const kind=Math.round(this.parts[base]);
    const pad=kind>=20&&kind<=22;
    const dx=pad||!closed||n<6?1:2,dy=pad||m<4?1:2;
    for(let j=0;j<m;j+=dy)for(let i=0;i<n;i+=dx){
      const row=base+j*w,next=min(i+dx,n),stride=min(dy,m-j)*w;
      const a=row+i,b=row+next%w;
      this.distant.push(a,b,a+stride,b,b+stride,a+stride);
    }
  }
  *pour(){
    const geo=yield* super.pour();
    geo.userData.full=this.index.length;
    geo.setIndex(this.index.concat(this.distant));
    geo.setDrawRange(0,this.index.length);
    return geo;
  }
}

function* dock(g,l,wall){
  const depth=wall?.038:.046;
  const {at,length,path}=slice(g,l,wall,{
    top:(t,d)=>blend(blend(0x178a77,0x8ac95a,abs(t)),0xe1ec79,
      abs(t)===1?.85:abs(t)<.03?.57:.14+.13*cos(d*53+3*t)),
    rim:[0xfdd869,0xeda039,0xab4034,0x671938,0x842547],
    belly:t=>blend(0xfc9545,0x82203d,abs(t)),depth,edge:()=>.003
  });
  // The rim turns under the walking surface. Thicken the two ends
  // where the binding on the bridge sits against the leaf.
  const lip=path.map(([t,d])=>at(t*(wall?1:.94),d,-.0075));
  lip.push(lip[0]);
  g.tag=METAL;
  g.cord(lip,lip.map(p=>.0054+.0013*(2*p.z/length)**4),0xe9b047,7);
  g.tag=0;
  g.cord(path.concat([path[0]]).map(([t,d])=>at(t,d,-.015)),.004,0x9f2f3f,5);
  yield;
  // Branch from the navel. The red underside has broad tendons, the
  // upper branches flatten out almost flush with the walking lane.
  const stem=.54*length;
  for(const side of [-1,1]){
    for(let i=0;i<7;i++){
      const tip=length*(.055+.147*i);
      const rib=(v,h,branch=0)=>at(side*.99*v,stem+(tip-stem)*v*(1.36-.36*v)-branch,h);
      g.tag=0;
      g.cord(line(9,v=>rib(v,-depth*(1-.46*v*v))),line(9,v=>.0055-.0043*v),0xffa24b,5);
      g.tag=VEIN;
      g.cord(line(10,v=>rib(v,-.0011)),line(10,v=>.003-.00175*v),0xc4e477,5);
      for(const q of [.38,.66]){
        g.cord(line(4,v=>{
          const u=q+.26*v;
          return rib(u,-.0006,length*.045*v*v);
        }),[.0014,.0013,.001,.0008,.0001],0x9ed669,4);
      }
    }
    yield;
  }
  // A twisting calyx and a cluster of tapering roots under each pad.
  const base=at(0,stem,-depth+.01);
  g.tag=0;
  const root=t=>base.clone().add(V(.027*sin(5*t)*t,-.133*t,.036*length*sin(7*t)));
  g.cord(line(16,root),line(16,t=>.006+.028*(1-t)**4),0x466738,9);
  for(let i=0;i<7;i++){
    const a=TAU*i/7,start=root(.56+.054*i);
    g.cord(line(10,t=>start.clone().add(V(.067*t*sin(a+t*3),-.065*t-.022*sin(t*PI),.19*length*t*cos(a+t*3)))),
      line(10,t=>.005*(1-t)+.00035),i%2?0xd8853d:0x9d4b36,5);
  }
  yield;
  // Opaque meniscus, dark footprint and a pair of reflected highlights.
  for(const [t,v,r] of [[-.52,.59,.026],[-.67,.47,.01],[-.37,.48,.006],[.65,.23,.011],[.5,.32,.004]]){
    const p=at(t,v*length);
    const w=min(r,.13*length);
    g.tag=DEW;
    g.bean(p.x,p.y,p.z,r,.18*r,w,0x2cbfb7,11,5);
    g.bean(p.x-.32*r,p.y+.16*r,p.z+.26*w,.22*r,.032*r,.13*w,0xf0ffff,7,3);
  }
}

function* door(g){
  const wood=25,light=2;
  const arch=(r,z)=>{
    const p=[V(-r,0,z)];
    for(let i=0;i<=28;i++)p.push(V(-r*cos(i*PI/28),.104+r*sin(i*PI/28),z));
    p.push(V(r,0,z));return p;
  };
  g.tag=wood;
  for(const side of [-1,1])g.grid(36,7,(t,v)=>{
    const x=.094*(t*2-1),y=v*(.104+Math.sqrt(Math.max(0,.094**2-x*x)));
    g.vertex(x,y,side*(.007+.005*sin(t*PI)),blend(0x633344,0xb96a43,t),.71+.29*v);
  },false);
  yield;g.tag=CUT;g.cord(arch(.109,0),.016,0x843741,9);
  for(const side of [-1,1]){
    g.tag=light;g.cord(arch(.094,side*.009),.0037,0xffaf38,6);
    g.tag=BRASS;g.cord(arch(.1,side*.014),.0027,0xffc456,5);
    for(let i=0;i<=14;i++){
      const a=PI*i/14,x=.111*cos(a),y=.104+.111*sin(a);
      g.tag=PETAL;
      g.grid(6,6,(t,v)=>{
        const d=.037*v,w=(2*t-1)*.015*sin(PI*v);
        g.vertex(x+d*cos(a)-w*sin(a),y+d*sin(a)+w*cos(a),
          side*(.01+.014*sin(v*PI)-abs(w)*.42),blend(0xb5264c,0xffbc82,v));
      },false);
      g.tag=BRASS;g.bean(x,y,side*.016,.004,.004,.004,0xffca5e,6,3);
    }
    for(const dx of [-1,1]){
      g.tag=BRASS;
      for(const y of [.035,.113])g.bean(dx*.078,y,side*.011,.022,.006,.004,0xffb348,7,4);
    }
  }
  g.tag=CUT;g.cord([V(-.12,0,0),V(.12,0,0)],.01,0x763440,9);
}

// Plank coordinates run from hinge to landing. Make the solid and
// the two rolled hems in metres before mapping them onto the hinge.
function plank(g){
  g.tag=12;
  const first=g.pos.length;
  const edge=v=>.039+.012*sin(PI*v);
  g.grid(20,16,(t,v)=>{
    const a=TAU*t,w=cos(a);
    g.vertex(v*.17,-.005+.005*sin(a)+.006*w*w,-.09+w*edge(v),
      blend(0xffde87,0xe75658,abs(w)),.83+.15*cos(v*10*PI+3*w*w));
  });
  for(const side of [-1,1]){
    g.cord(line(16,t=>V(.17*t,.002,-.09+side*edge(t))),.0038,gold,6);
    for(let i=1;i<7;i++){
      g.cord(line(4,t=>V(.17*(i/8-.055*t),.0001+.004*t*t,-.09+side*.041*t)),
        [.0019,.0015,.0012,.0009,.0001],0xffebad,4);
    }
  }
  for(const x of [0,.17])g.cord([V(x,-.003,-.13),V(x,-.003,-.05)],.005,wood,7);
  for(let j=first;j<g.pos.length;j+=3)g.pos[j]/=.17;
}

// Sections of a boat-builder's mould, from the shallow afterdeck to
// the long rising prow. Both gunwales open down to the gangway.
function hull(g){
  const width=z=>.153*max(.0001,1-abs((z-.008)/.25)**4)**.58;
  const rise=z=>.052*ease((abs(z)-.15)/.1)*(z>0?1.3:.65);
  const rail=z=>rise(z)+.026*ease((abs(z+.09)-.053)/.047);
  const section=(z,k,h)=>V(k*width(z),h,z);
  const rows=[[0,0,0xf7be6a],[.65,0,0xe69a4d],[.91,0,0xb56035],[.94,0,wood],
    [.958,.92,wood],[.98,1,0xffbc64],[1,.93,0xf38538],[1,0,wood],
    [.91,-.027,0x9d2944],[.58,-.05,0x72213e],[0,-.065,0x4d1933]];
  for(const side of [-1,1]){
    g.tag=0;
    g.grid(rows.length-1,38,(u,v,i)=>{
      const z=v*.5-.242,[k,h,col]=rows[i];
      const y=h>0?rail(z)*h:h+rise(z);
      g.vertex(side*k*width(z),y,z,col,.85+.09*cos(z*195)+.06*cos(z*83));
    },false);
    g.tag=METAL;
    g.cord(line(38,t=>{
      const z=.5*t-.242;return section(z,side*.975,rail(z));
    }),.0041,gold,6);
    // Bent ribs cradle the lower hull.
    g.tag=0;
    for(let i=0;i<9;i++){
      const z=-.18+.046*i;
      g.cord(line(8,t=>section(z,side*sin(t*PI/2),rise(z)-.065*cos(t*PI/2))),
        .0045,0xc77338,5);
    }
    for(let i=0;i<6;i++){
      const z=-.152+.055*i;
      g.cord([section(z,0,.0001),section(z,side*.94,.0001)],.00085,0x924735,4);
    }
  }
  g.cord(line(24,t=>{
    const z=.5*t-.242;return section(z,0,rise(z)-.065);
  }),.008,wood,8);
}

// Each strake is a closed, convex petal, curling up and over the next.
// A fine raised vein follows its spine all the way to the pointed end.
function* petals(g){
  for(const side of [-1,1]){
    for(let i=0;i<6;i++){
      const z0=-.225+i*.074;
      const petal=(t,w,thickness)=>{
        const z=z0+.092*t-.056*w*sin(t*PI);
        const k=sin(t*PI)**.7;
        const bend=t*1.82;
        const h=-.066*cos(bend)-.007*k*thickness+.015*t**4;
        const taper=max(.001,1-abs((z-.008)/.25)**4)**.58;
        const x=.164*sin(bend)+.012*k+.007*thickness*k;
        const gate=ease((abs(z+.09)-.053)/.04);
        return V(side*taper*x,(h>0?h*gate:h)+.044*ease((abs(z)-.15)/.1)-.003,z);
      };
      g.tag=SILK;
      g.grid(14,12,(u,t)=>{
        const a=TAU*u,p=petal(t,cos(a),sin(a));
        const col=blend(0x841342,0xff5965,t*1.5);
        g.vertex(p.x,p.y,p.z,blend(col,0xffdf94,t**4+.42*abs(cos(a))**5),.68+.3*sin(a)+.26*t);
      });
      g.tag=METAL;
      g.cord(line(10,t=>petal(t,0,1)),line(10,t=>.0004+.0014*sin(t*PI)),0xffaa56,4);
    }
    yield;
  }
  // A closed lotus bud swallows the end of the keel.
  g.tag=0;
  g.cord(spline([V(0,-.05,.19),V(0,.01,.254),V(0,.09,.293)],6),.013,0x934138,8);
  for(let i=0;i<7;i++){
    const a=TAU*i/7;
    g.tag=SILK;
    g.grid(10,10,(u,t)=>{
      const r=(.042+.009*cos(TAU*u))*sin(PI*t)**.79;
      const q=a+.62*sin(TAU*u)+t*.56;
      g.vertex(r*sin(q),.024+.139*t,.259+.031*t+r*cos(q),
        blend(0xbf1741,0xffc184,t),.62+.3*cos(TAU*u)+.32*t);
    });
  }
  yield;
}

// Swollen foot and wind-curled tip. The spars and the stitches share the
// sail's displacement, including along the turned-over edges.
function sail(g){
  const point=(w,t,d=0)=>{
    const spread=.164*(.03+.97*sin(PI*(.27+.73*t))**.76);
    return V(.054*t*t+w*spread,.14+.264*t+.038*w*w*(1-t),
      .17+.093*sin(PI*t)*(.94-.51*w*w)+.04*w*(1-t)-.054*t**4+d);
  };
  g.tag=SAIL;
  g.grid(48,21,(u,t)=>{
    const a=TAU*u,w=cos(a),p=point(w,t,.003*sin(a));
    const goldEdge=abs(w)**12+.6*t**3;
    const col=blend(blend(0xd71958,0xff9858,t),0xffefad,goldEdge);
    g.vertex(p.x,p.y,p.z,col,.78+.22*abs(sin(a))+.082*cos(w*38+t*4));
  });
  for(const side of [-1,1]){
    g.cord(line(20,t=>point(side,t)),.0027,cream,5);
    for(let j=1;j<7;j++){
      const k=j/7;
      for(const face of [-1,1])g.cord(line(12,t=>point(side*k*(1-.12*sin(PI*t)),t,face*.0026)),
        line(12,t=>.0015-.0012*t),0xffbe71,4);
    }
  }
  g.cord(line(16,t=>point(2*t-1,0)),.004,wood,6);
  g.cord(line(20,t=>point(0,t,-.004)),.0034,cream,6);
  g.tag=0;
  g.cord(line(24,t=>V(.056*t*t,.407*t,.177-.059*t**4)),line(24,t=>.009-.005*t),wood,8);
  g.tag=METAL;
  for(const y of [.012,.021,.132,.141,.15,.4]){
    const t=y/.407;
    g.lathe(.056*t*t,y,.177-.059*t**4,[[-.004,.01],[0,.012],[.004,.01]],gold,9);
  }
  g.bean(.056,.41,.118,.01,.014,.01,gold,9,5);
  for(const side of [-1,1]){
    const peg=V(side*.145,.03,.058);
    g.tag=0;
    g.cord([peg.clone().setY(-.008),peg],.005,wood,6);
    g.tag=METAL;g.bean(peg.x,peg.y,peg.z,.007,.006,.007,gold,7,4);
    g.tag=SAIL;
    for(const tip of [point(side,0),point(0,1)]){
      g.cord(line(12,t=>{
        const p=peg.clone().lerp(tip,t);p.y-=.025*sin(t*PI);
        return p;
      }),.00165,cream,5);
    }
    g.tag=0;
    for(let j=1;j<=3;j++)g.lathe(peg.x,.03-.004*j,peg.z,[[0,.005],[.002,.007],[.004,.005]],cream,7);
  }
}
function lantern(g){
  const hook=spline([V(0,-.015,-.21),V(0,.036,-.251),V(-.01,.143,-.25),
    V(-.044,.174,-.239),V(-.083,.168,-.235),V(-.093,.146,-.235)],4);
  g.tag=0;
  g.cord(hook,line(hook.length-1,t=>.012-.009*t),wood,8);
  g.bean(0,-.004,-.225,.031,.032,.027,wood,10,6);
  g.tag=METAL;
  for(const y of [.037,.05])g.lathe(0,y,-.25,[[-.006,.01],[0,.015],[.006,.01]],gold,10);
  const x=-.093,z=-.235;
  g.cord(line(12,t=>V(x+.009*cos(TAU*t),.139+.009*sin(TAU*t),z)),.002,gold,5);
  for(const side of [-1,1]){
    g.lathe(x,.102+side*.026,z,[[-.006,.009],[0,.019],[.004,.01],[.006,0]],gold,10);
  }
  for(let i=0;i<5;i++){
    const a=i*TAU/5;
    g.cord(line(8,t=>{
      const r=.013+.009*sin(PI*t);
      return V(x+r*sin(a),.076+.052*t,z+r*cos(a));
    }),.0017,wood,4);
  }
  g.tag=6;
  g.bean(x,.102,z,.021,.029,.021,0xffbd45,13,8);
  g.bean(x,.065,z,.004,.007,.004,0xff8b28,8,5);
}
function* ship(g){
  hull(g);yield;
  yield* petals(g);
  sail(g);yield;
  lantern(g);
}

export const lily={name:'Petal',model:Lotus,ship,door,dock,plank,
  motion:`
    if(kind==3.)p.z+=.009*sin(clock*2.6+position.x*12.)*sin(3.14159*clamp((position.y-.14)/.264,0.,1.));
  `,
  light:`
    if(kind==3.||kind==5.){
      float lightThrough=.23+.32*key+.22*rim;
      pigment+=color*vec3(1.,.58,.22)*lightThrough;
    }
    if(kind==7.||kind==24.){
      vec3 h=normalize(normalize(normalMatrix*sun)+normalize(viewDir));
      float shine=pow(abs(dot(normalize(normalMatrix*n),h)),20.);
      pigment+=vec3(.98,.84,.57)*shine;
      if(kind==24.)pigment+=vec3(.27,.61,.75)*(.12+.93*rim);
    }
    if(kind==6.)pigment+=vec3(.94,.46,.10)*face;
    if(kind==20.)pigment*=.87+.13*cos((part-20.)*72.+local.z*25.);
  `,
  surface:`
    if(k==25.){
      float x=local.x*34.+.5;
      float seam=1.-smoothstep(.006,.036,abs(fract(x)-.5));
      c*=.91+.10*sin(x*25.+4.*sin(43.*local.y+sin(9.*x)))-.53*seam;
    }
  `
};
