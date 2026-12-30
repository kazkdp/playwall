import { Color, Vector3 } from 'three';
import { clamp, layers } from './layout.js';

// A free surface follows effective gravity, lagging when the bottle
// accelerates. Work in the courtyard frame so spinning the glass through
// a full turn never spins the contents through a full turn.
export function resetLiquid(b){
  b.liquid=b.m.ml>0&&b.m.neck>0;
  b.tiltX=b.tiltZ=b.rateX=b.rateZ=b.ripple=b.phase=b.film=0;
  b.resistance=b.m.slime?14:b.m.shape==='jug'?2.8:6.2;
}

export function slosh(b,dt){
  const jug=b.m.shape==='jug';
  // Slime follows late and does not swing back.
  const {slime}=b.m, frequency=slime?5:jug?9:12, damping=slime?9.5:jug?6.8:7.6;
  const dx=b.v.x-b.incoming.x, dz=b.v.z-b.incoming.z;
  const landing=Math.max(0,b.v.y-b.incoming.y);
  // Integrate the velocity change as an impulse. The bottom of rotating
  // glass draws liquid with it. Slip keeps fast spins from locking it in.
  const drag=(jug?.085:.13)*b.m.r;
  const k=frequency*frequency;
  const impulse=k/9.81;
  const rx=b.rateX+impulse*dx-dt*(k*(b.tiltX+drag*b.w.z)+damping*b.rateX);
  const rz=b.rateZ+impulse*dz-dt*(k*(b.tiltZ-drag*b.w.x)+damping*b.rateZ);
  b.rateX=clamp(rx,-9,9);b.rateZ=clamp(rz,-9,9);
  b.tiltX=clamp(b.tiltX+b.rateX*dt,-.63,.63);
  b.tiltZ=clamp(b.tiltZ+b.rateZ*dt,-.63,.63);
  b.ripple=clamp(b.ripple*(1-dt*damping*.54)+.22*landing+.18*(Math.abs(dx)+Math.abs(dz)));
  // A residual collar drains more slowly than the free surface.
  const coat=Math.min(1,b.ripple+.36*Math.hypot(b.tiltX,b.tiltZ));
  b.film=Math.max(coat*(jug?.035:.145),b.film-dt*(jug?.17:.075));
  b.phase=(b.phase+dt*frequency*1.4)%(2*Math.PI);
}

// A small part of the existing liquid mass moves with the free
// surface. Couple it to the shell through drag at the displaced centre.
// Only transfer opposing torque, with a conservative energy bound.
const arm=new Vector3(), slip=new Vector3(), impulse=new Vector3();
export function reactLiquid(b,dt,engine){
  if(b.w.lengthSq()<.04)return;
  const r=b.m.r*.52;
  arm.set(-r*b.tiltX,-r,-r*b.tiltZ);
  slip.crossVectors(b.w,arm);
  slip.x+=r*b.rateX;slip.z+=r*b.rateZ;
  impulse.crossVectors(arm,slip).multiplyScalar(-b.mobileMass*dt*b.resistance);
  const work=-impulse.dot(b.w);
  if(work<=1e-9)return;
  const inertia=b.mass*Math.min(...b.properties[2]);
  impulse.multiplyScalar(Math.min(1,inertia*work/impulse.lengthSq()));
  engine.react(b,impulse);
}

// Quantiles of the interior volume for each inclination. A horizontal
// cross-section of the lathed profile is a disk. Integrate chord lengths
// along its diameter, then invert the cumulative volume once at setup.
// Only two interpolations per dimension remain for each rendered bottle.
const angles=64, fills=48, bins=768;
const lowest=.04, span=.88;
const levels=new Map();
export function volumeTable(path){
  if(levels.has(path))return levels.get(path);
  const table=new Float32Array((angles+1)*(fills+1)), hist=new Float32Array(bins);
  const samples=48, radii=new Float32Array(samples);
  const y0=path[0][1], step=(path.at(-1)[1]-y0)/samples;
  for(let i=0,j=1;i<samples;i++){
    const y=y0+(i+.5)*step;
    while(path[j][1]<y)j++;
    const [r,h]=path[j-1], [r1,h1]=path[j];
    radii[i]=r+(r1-r)*(y-h)/(h1-h);
  }
  for(let a=0;a<=angles;a++){
    const ny=Math.cos(a*Math.PI/angles),nx=Math.sin(a*Math.PI/angles);
    hist.fill(0);
    let volume=0;
    for(let j=0;j<samples;j++){
      const x=2*(j+.5)/samples-1,chord=Math.sqrt(1-x*x);
      for(let i=0;i<samples;i++){
        const r=radii[i],w=chord*r*r;
        const d=ny*(y0+(i+.5)*step)+nx*x*r;
        hist[Math.floor((d+1.5)*bins/3)]+=w;
        volume+=w;
      }
    }
    let sum=0,idx=0;
    for(let f=0;f<=fills;f++){
      const target=volume*(lowest+span*f/fills);
      while(idx<bins-1 && sum+hist[idx]<target)sum+=hist[idx++];
      table[a*(fills+1)+f]=3*(idx+(target-sum)/hist[idx])/bins-1.5;
    }
  }
  levels.set(path,table);
  return table;
}

export function fillLevel(table,ny,fill){
  const a=Math.acos(clamp(ny,-1,1))*angles/Math.PI;
  const f=clamp((fill-lowest)/span)*fills;
  const i=Math.min(a|0,angles-1), j=Math.min(f|0,fills-1);
  const lo=i*(fills+1)+j,hi=lo+fills+1;
  const v=table[lo]+(f-j)*(table[lo+1]-table[lo]);
  return v+(a-i)*(table[hi]+(f-j)*(table[hi+1]-table[hi])-v);
}

// The cap and bottle sides share one instanced draw. The cap is a
// tessellated plane tagged in UV.x. Its rim follows the same inner profile
// as the volume integral, even through the shoulder and narrow neck.
export const surfaceVertex=`
  vec3 axis=params.xyz;
  vec3 across=abs(axis.y)>.9999?vec3(1.,0.,0.):normalize(vec3(axis.z,0.,-axis.x));
  vec3 along=cross(axis,across);
  if(uv.x>1.5){
    float u=position.x;
    float bow=aux.x*(u*u-.24);
    p=across*u+along*position.y+axis*(params.w+bow);
    localNormal=axis-across*(2.*u*aux.x);
  }
  coord.y=dot(p,across);
  localNormal/=max(vec3(.0000001),vec3(
    dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
    dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),
    dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz)));
`;

const glsl=c=>'vec3('+new Color(c).toArray().map(v=>v.toFixed(4)).join()+')';
export const layerGLSL=`vec3 layer(float k){return k<.5?${glsl(layers[0])}:k<1.5?${glsl(layers[1])}:k<2.5?${glsl(layers[2])}:${glsl(layers[3])};}`;
export function surfaceFragment(path){
  let radius=path[0][0].toFixed(4);
  for(let i=1;i<path.length;i++){
    const [r0,h0]=path[i-1],[r1,h1]=path[i];
    if(r0===r1)continue;
    radius+=' + ('+(r1-r0).toFixed(4)+')*clamp((p.y - ('+h0.toFixed(4)+'))/'+(h1-h0).toFixed(4)+',0.,1.)';
  }
  return `
    float gap=dot(p,data.xyz)-data.w-extra.x*(coord.y*coord.y-.24);
    vec3 dye=tint;
    if(extra.z>1.5){
      // Slime: slow swirls, trapped bubbles and glitter.
      vec2 q=vec2(atan(p.x,p.z)*2.4,p.y*3.2),k=floor(q*2.),o=fract(q*2.)-.5;
      float pick=fract(sin(dot(k,vec2(12.9898,78.233)))*43758.5),e=length(o+.25*vec2(pick-.5,.5-fract(pick*7.)))/(.12+.2*fract(pick*13.));
      dye=mix(dye,vec3(1.),.06+.05*sin(3.*q.y+2.*sin(2.*q.x)));
      if(pick>.6)dye=mix(dye,vec3(1.),.3*(1.-smoothstep(.8,1.,e))*smoothstep(.2,.75,e)+.06*step(e,.9));
      vec2 w=floor(q*13.);
      dye+=step(.95,fract(sin(dot(w,vec2(39.3,11.1)))*9543.1))*.7*max(0.,sin(20.*R.x+9.*w.x));
    }else if(extra.z>.5){
      // Colours poured in one on top of the other stay level when it tilts.
      float deep=max(0.,-gap)/.4+.09*sin(7.*coord.y+3.*p.x);
      vec3 next=layer(floor(deep)+1.);
      dye=mix(layer(floor(deep)),next,smoothstep(.86,1.,fract(deep)));
    }
    if(coord.x>1.5){
      if(p.y<${path[0][1].toFixed(4)} || p.y>${path.at(-1)[1].toFixed(4)})discard;
      float r=${radius};
      float inset=r-length(p.xz);
      if(inset<0.)discard;
      float rimWet=1.-smoothstep(0.,.051,min(inset,.98-abs(p.y)));
      vec3 sky=vec3(.51,.79,1.);
      c=dye*(.95+.28*max(light,0.))+sky*(.14+.47*fres)+.79*gloss;
      c=mix(c,vec3(1.,.96,.84),rimWet*(.37+.48*extra.x*6.));
    }else{
      float film=extra.y;
      if(gap>.002+film*(.72+.28*sin(23.*p.x+15.*p.z)))discard;
      float line=smoothstep(-.043,.0,gap);
      // Sunlight that went in at the top and comes out towards the eye.
      float ndv=abs(dot(N,V)), through=.34*pow(1.-ndv,1.5)+.2*max(0.,-dot(key,V))*ndv;
      c=dye*(.65+.44*max(light,0.)+.13*line)+sqrt(dye)*dye*through+.24*gloss+line*(.17+.22*abs(extra.x)*7.);
      if(gap>.002)c=mix(dye,vec3(.88,.95,1.),.32+.44*fres)+.4*gloss;
    }`;
}
