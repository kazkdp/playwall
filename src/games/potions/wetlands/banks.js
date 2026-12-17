// The first few centimetres and the far hills see the same sunlight.
// Bake the broad washes into the grid, leave fine detail to the painting.
import { rng } from './sky.js';
import { ground, shelfDepth, shelfRise, soilPoint } from './meadow.js';
import { BRIDGE, EXIT, course } from './course.js';
import { bankDetails } from './crossing.js';
import { depth,grid,river,rows } from './river.js';
import { Landscape,INK,installLandscape } from './pigment.js';

const {abs,sin,cos,max,min,PI}=Math;
const clamp=x=>max(0,min(1,x));
const smooth=x=>{const k=clamp(x);return k*k*(3-2*k);};

export function banks(parent,params,grassReach=0) {
  const b=new Landscape(),random=rng(82537);
  const size=params.size.value,scale=params.metric.value,level=params.level.value;
  const w=size.x*scale.x,h=size.y*scale.y;
  const reach=shelfDepth(w)/scale.z,rise=shelfRise(w,h)/scale.y;
  const soil=soilPoint(w,h);

  function sun([x,y,z]) {
    const breakUp=.11*sin(9*x+2*z)+.08*cos(13*z-7*x)+.05*sin(34*x-12*z);
    const shade=.43+.31*sin(2.86*x+3.42*z-.9)+.24*sin(1.7*z-1.68*x+1.5*y)+breakUp;
    // Keep the pouring lane in a pool of cooler light.
    return smooth(shade+.17)*(.69+.31*smooth(abs(x)*1.26-.08));
  }
  function paint(p,light,wet=0) {
    const s=sun(p);
    const k=b.pt(p,0xffffff,light);
    b.rgb[3*k]*=(.54+.88*s)*(1-.38*wet);
    b.rgb[3*k+1]*=(.69+.51*s)*(1-.41*wet);
    b.rgb[3*k+2]*=(.95-.14*s)*(1-.13*wet);
    return k;
  }
  // Roll the turf into the channel. Never open a gap behind the near
  // edge when the player looks steeply down or stands off to one side.
  function shelf(x,t) {
    const surface=-.5*size.y+rise*ground(x,t);
    const y=max(surface,level+.043*clamp(t*2)-max(0,.55-t)*.75);
    const roll=clamp((t-.77+.047*cos(17*x)+.074*sin(8*x))/.32);
    return [x*size.x,t===0 ? -.5*size.y : y+(level-.098-y)*roll*roll,-t*reach];
  }
  grid(b,76,30,(u,t)=>{
    const x=(u-.5)*2.08,v=t*1.3;
    const bare=1-smooth((Math.hypot((x+.285)*1.37,(v-.37)*.52)-.03)/.074);
    const k=paint(shelf(x,v),1-.30*bare,smooth((v-.8)*4));
    b.rgb[3*k]*=1+bare*.73;
    b.rgb[3*k+1]*=1-bare*.48;
    b.rgb[3*k+2]*=1-bare*.49;
    return k;
  });
  // Continue the same texture and vertices over the floor-level lip.
  const edgeX=u=>((21+34*u)/76-.5)*2.08;
  function verge(x,t) {
    const margin=clamp(1-(x/.466)**2);
    const edge=margin**.62*(.73+.08*cos(27*x)+.079*sin(73*x)+.036*cos(127*x));
    const z=t*edge*grassReach;
    const y=min(.012,.08*grassReach)*sin(t*PI)*edge;
    return [x*size.x,-.5*size.y+y/scale.y,z/scale.z];
  }
  if(grassReach>0) grid(b,34,5,(u,t)=>paint(verge(edgeX(u),t),1-.61*t**5));

  function hillside(side,d,r) {
    const {x,width}=course(d);
    const shoulder=clamp((d-.82)/1.18);
    const surf=1-Math.exp(-3.5*r);
    const swell=.55+.23*cos(d*1.86+side*.8)+.21*sin(2.1*r+.97*d)+.11*sin(3.1*d+4*r);
    const rolling=.147+.033*cos(4*d+side)+(.29+.43*min(1,d/5))*swell*clamp(r*.38);
    const abutment=.45*smooth(1-abs(d-BRIDGE)/1.21);
    // Cross the banks over the very end of the course, behind the
    // skiff's last visible position and under the distant foliage.
    const end=smooth((d-EXIT+.24)/.51);
    const bank=width*(.953+.023*sin(9*d+side)+.014*cos(27*d))*(1-1.06*end);
    // Lower the ground beyond the arch to reveal the painted foothills.
    // Vary the horizon laterally so the far edge isn't a straight seam.
    const crest=.09+.07*sin(1.83*r+side*3.4)+.054*cos(4*r+side);
    const ridge=1-(1-crest)*smooth((d-7.38)/2.55);
    const y=level-.031+shoulder*surf*(rolling*ridge+abutment)+.076*end;
    return [x+side*(bank+r),y,-d];
  }
  for(const side of [-1,1]) {
    grid(b,18,rows,(u,t)=>{
      const d=depth(t),r=u*(.87+u*(4.22+.78*d));
      const p=hillside(side,d,r);
      return paint(p,.94+.14*smooth(r*2),1-smooth(r*6));
    });
  }
  const terrain=b.xyz.length;
  const {ledge,hedge,bridge,shadows}=bankDetails(b,level,random);
  bridge();

  // Hero shelf of overlapping stone on the right. Leave the inside
  // bend at the skiff open. Only a few broken stones on the other side.
  for(const [side,d,r,s,thick] of [
    [1,2.17,.17,.42,.60],[1,2.52,.24,.34,.75],[1,1.94,.23,.29,.46],
    [1,2.82,.12,.17,.5],[1,1.77,.16,.15,.54],
    [-1,3.38,.19,.24,.65],[-1,3.63,.12,.19,.53],[-1,3.21,.15,.11,.59],
    [1,5.28,.2,.27,.56],[1,5.03,.13,.18,.49],[1,5.41,.17,.16,.66],
    [-1,6.48,.18,.31,.6],[-1,6.21,.12,.19,.53],
  ]) ledge(hillside(side,d,r),s,thick);
  for(const [x,t,r] of [[-.375,.56,.13],[-.351,.46,.086],[-.413,.53,.074],
    [.389,.324,.128],[.358,.25,.09],[.39,.78,.157],[.42,.64,.103]]) {
    ledge(shelf(x,t),r*min(1,size.y));
  }
  for(const side of [-1,1]) {
    // Small, uneven gravel pockets. Keep the navigable channel clear.
    for(const d of [2.6,3.3,5.1,6.26]) for(let i=0;i<6;i++) {
      ledge(hillside(side,d+.31*random(),.05+.11*random()),.026+.081*random()**2);
    }
    // Groups of foliage separate the banks in stereo. Tall silhouettes
    // frame the bridge, leaving the mountain pass open in the centre.
    for(const [d,r,s] of [[3.49,1.92,.415],[4.81,.84,.285],[5.18,1.82,.55],
      [6.57,.69,.31],[7.36,1.17,.406],[8.26,1.88,.41],[9.44,.68,.23]]) {
      const offset=side<0?-.52:.16;
      for(let i=0;i<4;i++) {
        hedge(hillside(side,d+offset+.54*random(),r+.81*random()),s*(.54+.64*random()));
      }
    }
    for(const [d,r,s] of [[5.3,2.24,.46],[6.81,.79,.48],[7.18,1.38,.59],[8.25,2.26,.385]]) {
      for(let i=0;i<3;i++) {
        hedge(hillside(side,d-.3*random(),r+i*.26),s*(.5+random()*.54),true);
      }
    }
  }
  // The stem casts a small, cool contact at the bellflowers' foot.
  shadows.push({x:soil.x/scale.x,z:soil.z/scale.z,rx:.19,rz:.15,dark:.69});
  b.shade(shadows,terrain);

  // A few real seed heads and curved blades break the contours. The
  // finer swathes of flowers come from the painted ground underneath.
  b.paper=INK;
  function grass(p,r,flowers) {
    const [x,y,z]=p;
    const light=.65+.57*sun(p);
    const colour=random()<.51?0xc6d540:0x92c149;
    for(let j=-1;j<=1;j++) {
      const a=r*(.49+.59*random()),dx=.52*a*j,thick=.067*a;
      const k=b.pt([x-thick,y-.18*a,z],colour,.39*light);
      b.pt([x+thick,y-.18*a,z],colour,.54*light);
      if(j!==0 || a<.056) {
        b.pt([x+dx,y+a,z+.18*a],0xe2df66,light,a);
        b.idx.push(k,k+1,k+2);
      } else {
        b.pt([x+dx*.41-thick,y+.68*a,z+.13*a],colour,.92*light,a*.45);
        b.pt([x+dx*.41+thick,y+.68*a,z+.13*a],colour,light,a*.45);
        b.pt([x+dx,y+a,z+.18*a],0xfde16c,light,a);
        b.idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
      }
      if(j===0 && flowers) {
        const petal=random()<.3?0xfffce0:0xffc744;
        const l=.177*a;
        const start=b.pt([x-l,y+a,z],petal,light,a);
        b.pt([x,y+a+l,z-.5*l],petal,light,a);
        b.pt([x+l,y+a,z],petal,light,a);
        b.pt([x,y+a-l,z+l],0xffab3e,light,a);
        b.idx.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
  }
  for(let i=0;i<740;i++) {
    const side=random()<.5?-1:1;
    const x=side*(.085+.50*random()),t=.02+.92*random();
    const p=i<352?shelf(x,t):hillside(side,1.88+random()*5.6,.084+random()**2*1.98);
    if(p[1]<level-.017 && i>=352) continue;
    const accent=abs(x)>.245 && random()<.55;
    grass(p,(.025+random()**2*.112)*(accent?1:.51)*min(1,size.y),accent);
  }
  // Put the brightest flowers in drifts instead of sprinkling the
  // entire river edge. Each patch catches one of the ledges' highlights.
  for(const [side,d,r] of [[1,2.1,.74],[-1,3.71,.48],[1,5.48,.58],[-1,5.2,.67]]) {
    for(let i=0;i<31;i++) {
      const drift=random()-.5;
      grass(hillside(side,d+.61*drift,r+.27*random()-.16*drift),.043+.074*random(),true);
    }
  }
  if(grassReach>0) for(let j=0;j<182;j++) {
    const x=edgeX(random()),t=.07+.89*random();
    grass(verge(x,t),min(.036,.22*grassReach)*(.41+.54*random())*(1-.46*t)/scale.y,j%18===0);
  }
  installLandscape(parent,b,params,soil);
  river(parent,params,shadows);
}
