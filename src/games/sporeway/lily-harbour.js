import { TAU } from './craft.js';
import { V } from './layout.js';
import { blend,BRASS,PETAL,CUT } from './joinery.js';
import { WATER,BOAT } from './ocean-light.js';
import { petalBoat } from './ocean-garden.js';
import { slice } from './shipyard.js';

const {sin,cos,abs,PI}=Math;

function* dock(g,l,wall){
  const {at,length}=slice(g,l,wall,{
    top:t=>abs(t)===1?0xfacd5d:abs(t)>.8?0xa8d95a:t?0x61b875:0x93c965,
    rim:[0xfacd5d,0xe58545,0x9f422e,0x672539,0x812340],
    belly:t=>blend(0xffac50,0x812340,abs(t)),depth:.04,edge:()=>.003
  });
  yield;
  g.tag=0;
  for(const side of [-1,1])for(let i=1;i<=5;i++){
    const d=i*length/6;
    const line=Array.from({length:9},(_,j)=>{
      const t=j/8;
      return at(side*t,d+.016*sin(t*PI),-.04*(1-.46*t*t));
    });
    g.cord(line,[.003,.003,.003,.002,.002,.002,.002,.001,.0001],0xf3a44b,5);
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

function* ship(g){
  // The ocean builds the strakes, rails and rigging in one call. Queue
  // its grids with their original tags so a return visit can spread
  // those strips across frames without a second copy of the model.
  const strips=[],plan=Object.create(g);
  plan.grid=function(n,m,point,closed=true){
    // Keep the petal and hull curves. A rope only needs a thin section.
    if(closed&&n>=5&&n<=9)n=Math.round(n*.76);
    strips.push([this.tag,n,m,point,closed]);
  };
  petalBoat(plan,false,true);
  for(let i=0;i<strips.length;i++){
    const [tag,...args]=strips[i];
    plan.tag=tag;g.grid(...args);
    if(i%5===4)yield;
  }
  yield;
  for(let i=0;i<g.parts.length;i++){
    const j=3*i;
    g.pos[j]*=1.36;g.pos[j+1]=(g.pos[j+1]-WATER-.008)*.85;g.pos[j+2]*=.87;
    g.parts[i]=Math.round((g.parts[i]-BOAT)*20);
  }
  // Closed keel below the overlapping strakes.
  g.tag=0;
  g.grid(10,22,(t,v)=>{
    const k=v*2-1,w=.045*(1-abs(k)**2.5)**.72+.003;
    g.vertex(w*cos(TAU*t),-.029+.062*abs(k)**3+.009*sin(TAU*t),.261*k,0x783925);
  });
  // Lower the rail at the gangway, on either tack.
  for(let i=0;i<g.parts.length;i++)if(!g.parts[i]&&abs(g.pos[i*3+2]+.09)<.055&&g.pos[i*3+1]>.001)
    g.pos[i*3+1]*=.08;
  // Curl the last few centimetres back over the stern. The gangway
  // stays centred on the hatch even with only 48 cm behind the joint.
  for(let j=2;j<g.pos.length;j+=3)if(g.pos[j]<-.18)g.pos[j]=-.18+.69*(g.pos[j]+.18);
}
export const lily={name:'Petal',ship,door,dock,
  motion:'if(kind==3.)p.z+=.015*sin(clock*3.+position.x*12.)*sin(color.y*3.14159);',
  light:`
    if(kind==3.){
      pigment=mix(vec3(.79,.035,.13),vec3(1.,.82,.48),color.y)*(.8+.27*rim);
      local.xy=color.xy;
    }
  `,
  surface:`
    if(k==3.)c*=1.+.16*cos(82.*local.x+sin(7.*local.y));
    if(k==20.||k==22.){
      float a=abs(across)*6.+sin(local.z*18.)*.6;
      float vein=sin(2.7*a+local.z*68.);
      c*=.98+.055*vein+.035*sin(a*8.+local.z*210.);
      c+=vec3(.32,.19,.05)*(max(0.,1.-abs(across)*38.)+.15*pow(max(0.,vein),12.));
    }
    if(k==25.){
      float x=local.x*34.+.5;
      float seam=1.-smoothstep(.006,.036,abs(fract(x)-.5));
      c*=.91+.10*sin(x*25.+4.*sin(43.*local.y+sin(9.*x)))-.53*seam;
    }
  `
};
