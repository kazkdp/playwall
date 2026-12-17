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
    // A cool foreground under the plant, a diagonal sunbreak above the
    // bend. Light falls across the slopes independently of the player.
    const west=smooth(-x*1.69)*smooth((z+5.7)*.53);
    const stripe=1-smooth(abs(z+2.55-.48*x+breakUp)*1.65);
    const glow=smooth(shade+.17)*(.69+.31*smooth(abs(x)*1.26-.08));
    return glow*(1-.38*west)+stripe*west*.43;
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
    // The Glassvine grows on a low promontory. Bow the shoreline round
    // it without moving the soil joint, the stalk or the floor contact.
    const point=.53*smooth(1-Math.abs(x+.228)/.26);
    const inlet=.19*smooth(1-Math.abs(x+.49)/.16);
    const d=t*reach+(point-inlet)*smooth((t-.56)/.51);
    return [x*size.x,t===0 ? -.5*size.y : y+(level-.098-y)*roll*roll,-d];
  }
  // Sample the last crossing of the waterline on this same grid.
  const columns=76,lip=new Float32Array(columns+1);
  grid(b,columns,30,(u,t)=>{
    const x=(u-.5)*2.08,v=t*1.3;
    const rootX=x-soil.x/w,rootZ=v+soil.z/shelfDepth(w);
    const patch=Math.hypot(rootX*1.37,rootZ*.51)+.008*sin(44*v+65*x)+.009*cos(91*x);
    const bare=1-smooth((patch-.03)/.089);
    const p=shelf(x,v);
    const k=paint(p,1-.21*bare,smooth((v-.8)*4));
    if(t>0 && p[1]<level) {
      const i=(k-columns-1)*3,prev=b.xyz[i+1];
      if(prev>=level) lip[Math.round(u*columns)]=-p[2]+(p[2]-b.xyz[i+2])*(level-p[1])/(prev-p[1]);
    }
    // Leave a warm pocket beneath the bells for the existing dose light.
    b.rgb[3*k]*=1+bare*1.04;
    b.rgb[3*k+1]*=1-bare*.54;
    b.rgb[3*k+2]*=1-bare*.54;
    return k;
  });
  function shore(x) {
    const u=columns*clamp(.5+x/(2.08*size.x));
    const i=min(columns-1,Math.floor(u));
    return lip[i]+(lip[i+1]-lip[i])*(u-i);
  }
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

  function slope(side,d,r) {
    const {x,width}=course(d);
    const shoulder=.7+.30*smooth((d-1.16)/1.04);
    const surf=1-Math.exp(-3.5*r);
    const swell=.55+.23*cos(d*1.86+side*.8)+.21*sin(2.1*r+.97*d)+.11*sin(3.1*d+4*r);
    const rolling=.147+.033*cos(4*d+side)+(.29+.43*min(1,d/5))*swell*clamp(r*.38);
    const abutment=.49*smooth(1-abs(d-BRIDGE)/1.21);
    // Cross the banks over the very end of the course, behind the
    // skiff's last visible position and under the distant foliage.
    const end=smooth((d-EXIT+.24)/.51);
    const bank=width*(.953+.023*sin(9*d+side)+.014*cos(27*d))*(1-1.06*end);
    // Drop the bridge approaches towards the outlet.
    const crest=.09+.07*sin(1.83*r+side*3.4)+.054*cos(4*r+side);
    const ridge=1-(1-crest)*smooth((d-7.38)/2.55);
    const px=x+side*(bank+r);
    // Two offset shoulders descend towards the notch in the painting.
    // Neither crosses the channel, including its hidden final turn.
    const field=side>0 ? 10.36+.18*px : 9.22-.09*px;
    const hill=.28*smooth(1-abs(field-d)/1.26)*smooth((side*px+.38)/2.66);
    // Keep a continuous bank above the entire water skirt. In the
    // distance it rises into one ridgeline behind both wooded slopes.
    const far=smooth((d-9.55)/2.49);
    const horizon=.128+.19*smooth((abs(px-.38)-.3)/2.8)+.042*sin(px*2.55)+.027*cos(px*4.2);
    const land=max(.144,rolling*ridge*smooth((d-1.06)/1.01)+hill+abutment);
    const y=level-.029+shoulder*surf*(land*(1-far)+horizon*far)+.116*end*(1-smooth(r/1.15));
    return [px,y,-d];
  }
  const across=20,starts={};
  const radial=(u,d)=>u*(.87+u*(4.22+.78*d))+u**4*3.4;
  for(const side of [-1,1]) {
    starts[side]=b.xyz.length/3;
    grid(b,across,rows,(u,t)=>{
      const d=depth(t),r=radial(u,d);
      const p=slope(side,d,r);
      const meadow=smooth((d-8.2)*1.2)*smooth(r*2);
      const k=paint(p,.94+.14*smooth(r*2)+.19*meadow,1-smooth(r*6));
      b.rgb[3*k]*=1+.23*meadow;
      return k;
    });
  }
  // Seat plants and limestone on the actual triangles. The continuous
  // design surface can sit well above a coarse triangle on a steep bend.
  function hillside(side,d,r) {
    const row=rows*(d-depth(0))/(depth(1)-depth(0)),j=Math.floor(row),v=row-j;
    let i=0;
    while(i<across-1 && radial((i+1)/across,d)<r) i++;
    const a=radial(i/across,d),u=(r-a)/(radial((i+1)/across,d)-a);
    const k=starts[side]+j*(across+1)+i;
    const corner=k+(u>v?1:across+1),last=k+across+2;
    return [0,1,2].map(c=>b.xyz[k*3+c]*(1-max(u,v))+
      b.xyz[corner*3+c]*abs(u-v)+b.xyz[last*3+c]*min(u,v));
  }
  const terrain=b.xyz.length;
  const {ledge,hedge,bridge,shadows}=bankDetails(b,level,random);
  bridge();

  // The broken limestone seam reappears lower on the opposite bank.
  // Keep the inside bend clear at the skiff.
  for(const [side,d,r,s,thick] of [
    [1,2.22,.17,.37,.60],[1,2.52,.24,.31,.75],[1,2.07,.16,.22,.46],
    [1,2.82,.12,.17,.5],[1,1.98,.16,.15,.54],
    [-1,2.08,.11,.17,.54],[-1,2.26,.19,.22,.37],[-1,2.48,.09,.089,.53],
    [-1,3.38,.19,.24,.65],[-1,3.63,.12,.19,.53],[-1,3.21,.15,.11,.59],
    [1,5.28,.2,.27,.56],[1,5.03,.13,.18,.49],[1,5.41,.17,.16,.66],
    [-1,6.48,.18,.31,.6],[-1,6.21,.12,.19,.53],
  ]) ledge(hillside(side,d,r),s,thick);
  for(const [x,t,r] of [[-.375,.56,.13],[-.351,.46,.086],[-.413,.53,.074],
    [.389,.324,.128],[.358,.25,.09],[.39,.78,.157],[.42,.64,.103]]) {
    ledge(shelf(x,t),r*min(1,size.y));
  }
  for(const [x,r] of [[-.318,.111],[-.29,.082],[-.272,.046],[-.156,.071],[-.14,.033]]) {
    const px=x*size.x;
    ledge([px,level+.011,-shore(px)],r,.6);
  }
  for(const side of [-1,1]) {
    // Small, uneven gravel pockets. Keep the navigable channel clear.
    for(const d of [2.6,3.3,5.1,6.26]) for(let i=0;i<4;i++) {
      ledge(hillside(side,d+.31*random(),.05+.11*random()),.026+.081*random()**2);
    }
    // Groups of foliage separate the banks in stereo. Tall silhouettes
    // frame the bridge, leaving the mountain pass open in the centre.
    for(const [d,r,s] of [[3.49,1.92,.415],[4.81,.84,.285],[5.18,1.82,.55],
      [6.57,.69,.31],[7.36,1.17,.406],[8.26,1.88,.41]]) {
      const offset=side<0?-.52:.16;
      for(let i=0;i<4;i++) {
        hedge(hillside(side,d+offset+.54*random(),r+.81*random()),s*(.54+.64*random()));
      }
    }
    const trees=side<0 ? [[5.3,2.24,.47,2],[6.98,1.31,.56,3],[8.25,.88,.367,2]]
      : [[5.58,2.09,.40,2],[6.81,.79,.48,3],[7.18,1.8,.58,2],[8.25,2.26,.385,2]];
    for(const [d,r,s,n] of trees) {
      for(let i=0;i<n;i++) {
        hedge(hillside(side,d-.3*random(),r+i*.24),s*(.59+random()*.47),true);
      }
    }
  }
  // Hedgerows turn away from the river at different depths. Leave sky
  // and the sunlit head of the pass visible between their silhouettes.
  for(const [side,d,r,n] of [[-1,8.78,.32,8],[-1,9.9,.65,5],
    [1,9.28,.59,5],[1,10.11,2.57,8],[1,10.9,1.05,6]]) {
    for(let i=0;i<n;i++) {
      const p=hillside(side,d+.045*i+.13*random(),r+.215*i);
      hedge(p,.115+.175*random());
      if(i===2 || i===6) hedge(p,.138+.068*random(),true);
    }
  }
  // The last low copses sit across the outlet, on the ground behind
  // the skiff's turn. Preserve the sunlit opening above the arch.
  for(let i=0;i<17;i++) {
    const r=1.19+.137*i;
    hedge(hillside(1,11.38+.09*sin(3*r),r),.066+.103*random());
  }
  // The stem casts a small, cool contact at the bellflowers' foot.
  const foot=soil.x/scale.x,root=soil.z/scale.z;
  shadows.push({x:foot,z:root,rx:.156,rz:.127,dark:.67},
    {x:foot+.088,z:root-.048,rx:.245,rz:.154,dark:.42});
  b.shade(shadows,terrain);

  // A few real seed heads and curved blades break the contours. The
  // finer swathes of flowers come from the painted ground underneath.
  b.paper=INK;
  function grass(p,r,flowers,violet=false) {
    const [x,y,z]=p;
    const light=.61+.57*sun(p);
    const colour=violet?0x73ac72:random()<.51?0xc6d540:0x92c149;
    const lean=.21+.16*sin(x*8+z*5);
    for(let j=-1;j<=1;j++) {
      const a=r*(.49+.59*random()),dx=(.52*j+lean)*a,thick=.067*a;
      const k=b.pt([x-thick,y-.18*a,z],colour,.39*light);
      b.pt([x+thick,y-.18*a,z],colour,.54*light);
      if(j!==0 || a<.056) {
        b.pt([x+dx,y+a,z+.18*a],violet?0xabc570:0xe2df66,light,a);
        b.idx.push(k,k+1,k+2);
      } else {
        b.pt([x+dx*.41-thick,y+.68*a,z+.13*a],colour,.92*light,a*.45);
        b.pt([x+dx*.41+thick,y+.68*a,z+.13*a],colour,light,a*.45);
        b.pt([x+dx,y+a,z+.18*a],0xfde16c,light,a);
        b.idx.push(k,k+1,k+2,k+1,k+3,k+2,k+2,k+3,k+4);
      }
      if(j===0 && flowers) {
        const petal=violet?0xb6a4ff:random()<.3?0xfffce0:0xffc744;
        const l=(violet?.215:.177)*a,top=x+dx;
        const start=b.pt([top-l,y+a,z],petal,light,a);
        b.pt([top,y+a+l,z-.5*l],violet?0xffe6ff:petal,light,a);
        b.pt([top+l,y+a,z],petal,light,a);
        b.pt([top,y+a-l,z+l],violet?0x5855b1:0xffab3e,light,a);
        b.idx.push(start,start+1,start+2,start,start+2,start+3);
      }
    }
  }
  for(let i=0;i<455;i++) {
    const side=random()<.5?-1:1;
    const x=side*(.085+.50*random()),t=.02+.92*random();
    const p=i<214?shelf(x,t):hillside(side,1.88+random()*5.6,.084+random()**2*1.98);
    if(p[1]<level-.017 && i>=214) continue;
    const accent=abs(x)>.245 && random()<.55;
    grass(p,(.025+random()**2*.112)*(accent?1:.51)*min(1,size.y),accent);
  }
  // Carry the bellflowers' hue back into the shady bank in three
  // low drifts. Leave space around the mouth of the stem and its pulse.
  for(const [x,t] of [[-.395,.39],[-.24,.641],[-.176,.744]]) {
    for(let i=0;i<20;i++) {
      const dx=.077*(random()-.5),v=t+dx+.092*(random()-.5);
      grass(shelf(x+dx,v),.044+.057*random(),i%3!==0,true);
    }
  }
  // Reeds soften the near waterline without hiding the inlet.
  for(const [cx,ct] of [[-.34,.79],[-.195,.85],[-.142,.862],[.075,.83]]) {
    for(let j=0;j<18;j++) {
      const x=cx+.069*(random()-.5);
      const p=shelf(x,ct+.081*(random()-.5));
      if(p[1]>level) grass(p,.038+.072*random(),false);
    }
  }
  // Put the brightest flowers in drifts instead of sprinkling the
  // entire river edge. Each patch catches one of the ledges' highlights.
  for(const [side,d,r] of [[1,2.1,.74],[-1,3.71,.48],[1,5.48,.58],[-1,5.2,.67]]) {
    for(let i=0;i<31;i++) {
      const drift=random()-.5;
      grass(hillside(side,d+.61*drift,r+.27*random()-.16*drift),.043+.074*random(),true,side<0);
    }
  }
  if(grassReach>0) for(let j=0;j<182;j++) {
    const x=edgeX(random()),t=.07+.89*random();
    grass(verge(x,t),min(.036,.22*grassReach)*(.41+.54*random())*(1-.46*t)/scale.y,j%18===0);
  }
  installLandscape(parent,b,params,soil);
  river(parent,params,shadows,shore);
}
