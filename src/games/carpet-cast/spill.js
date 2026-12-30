import * as T from 'three';
import { clamp, clear, ease } from './placement.js';
import { vertexSpace } from './portals.js';
import { lightField } from './water.js';

// Stage metres. The fall meets the first row of the surge at the sill's foot.
// The withdrawing tide reveals the coves before the hand is centred.
export const spillDuration=5.6;
export const foot=.22;
export const lip=s=>Math.min(.96,s.width*.48);
export function waterLevel(t,s,eye){
  const depth=clamp(Math.min((eye.y-s.floor)*.17,(-s.height*.44-s.floor)*.48),0,.26);
  return depth*ease((t-.72)/1.32)*(1-ease((t-3.24)/1.92));
}

// Fill only floor connected to the wall. A scanned partition stops the
// surge, while a chair leaves a dry island. Reuse the queue across scans.
export function floodGrid(s,positions,wet,queue,cols,rows){
  const stride=cols+1,dx=(s.x1-s.x0)/cols,dz=(s.z1-foot)/rows;
  const pad=Math.min(.069,Math.hypot(dx,dz)*.52);
  let tail=0;
  for(let j=0,k=0;j<=rows;j++)for(let i=0;i<=cols;i++,k++){
    const x=s.x0+i*dx,z=foot+j*dz;
    positions.setXYZ(k,x,s.floor,z);
    const open=clear(s,x,s.floor+.3,z,pad,true);
    wet[k]=open?0:-1;
    if(open&&j===0&&Math.abs(x)<lip(s)*1.11){
      wet[k]=1;queue[tail++]=k;
    }
  }
  function visit(k){
    if(wet[k]===0){wet[k]=1;queue[tail++]=k;}
  }
  for(let head=0;head<tail;head++){
    const k=queue[head];
    if(k%stride)visit(k-1);
    if(k%stride<cols)visit(k+1);
    if(k>=stride)visit(k-stride);
    if(k<rows*stride)visit(k+stride);
  }
  // A narrow band of white water at the limits of each connected patch.
  for(let i=0;i<tail;i++){
    const k=queue[i];
    if(wet[k-1]<0||wet[k+1]<0||wet[k+stride]<0||wet[k-stride]<0)wet[k]=.55;
  }
}

// Tileable ocean slopes. Bake a small spectrum of crossed travelling waves
// once. Two moving samples give per-eye reflections without a scene capture.
function swellMap(){
  const n=128,data=new Uint8Array(n*n*4),cos=new Float32Array(n);
  for(let i=0;i<n;i++)cos[i]=Math.cos(2*Math.PI*i/n);
  const waves=[[1,3],[-3,2],[4,1],[2,-5],[5,4],[-4,7],[1,8],[-9,3],[7,-8],
    [10,6],[-6,12],[5,15],[14,-3],[17,7],[-13,15],[4,22],[-19,9],[23,-8]];
  for(let y=0,k=0;y<n;y++)for(let x=0;x<n;x++){
    let a=0,b=0,h=0;
    for(let i=0;i<waves.length;i++){
      const [u,v]=waves[i],p=u*x+v*y+i*i*13;
      const tilt=cos[p&127]/(5+i);
      a+=u*tilt;b+=v*tilt;h+=cos[(p-32)&127]/(5+i);
    }
    data[k++]=255*clamp(.5+a*.114);
    data[k++]=255*clamp(.5+b*.114);
    data[k++]=255*clamp(.5+h);
    data[k++]=255;
  }
  const map=new T.DataTexture(data,n,n);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

const oceanVertex=vertexSpace+`
  uniform float age,level,halfWidth;
  uniform vec4 hole;
  attribute float wet;
  varying vec4 flow;
  varying vec2 slope;
  void main(){
    vec3 p=position;
    vec2 q=p.xz;
    float flank=max(0.,abs(q.x)-halfWidth);
    float run=length(vec2(flank,q.y-${foot}));
    // A lifted leading edge, a trailing swell, then an inward-breaking
    // ring. The last small vortex vanishes inside the brass aperture.
    float outward=(age-.78)*2.05-run;
    float inward=hole.w*.66+max(0.,5.22-age)*2.65-length(q-hole.xz);
    float front=min(outward,inward);
    // Curl the sides around the sill instead of exposing the grid edge.
    float back=q.y-${foot}+.64-.68*smoothstep(.0,.39,flank);
    front=min(front,back+.055*sin(q.x*13.+age*1.7));
    float a=dot(q,vec2(3.8,8.4))-age*5.7;
    float b=dot(q,vec2(-7.1,4.6))-age*4.1;
    float c=run*11.-age*7.;
    float crest=1.-smoothstep(.0,.44,abs(front-.24));
    float ramp=smoothstep(-.09,.31,front);
    float swell=.066*sin(a)+.041*sin(b)+.038*sin(c);
    p.y+=.008+ramp*(level*(1.+swell)+crest*.084);
    slope=level*(vec2(.25,.55)*cos(a)+vec2(-.29,.19)*cos(b));
    flow=vec4(front,wet,crest,run);
    projectPoint(p);
  }`;

const oceanFragment=lightField+`
  uniform float age,level;
  uniform sampler2D slopes;
  uniform vec4 hole;
  varying vec3 localP,eyeP;
  varying vec4 flow;
  varying vec2 slope;
  void main(){
    if(flow.y<.28||flow.x<-.12)discard;
    vec2 q=localP.xz;
    vec2 delta=q-hole.xz;
    float drain=smoothstep(3.1,4.86,age);
    vec2 pull=(delta+vec2(-delta.y,delta.x)*.52)/(.45+length(delta));
    vec2 uv=q+pull*drain*.51;
    vec3 a=texture2D(slopes,uv*.57-age*vec2(.025,.15)).rgb-.5;
    vec3 b=texture2D(slopes,uv.yx*1.31+age*vec2(-.19,.055)+a.xy*.048).rgb-.5;
    vec3 cells=texture2D(water,uv*1.12+a.xy*.13-vec2(.04,.18)*age).rgb;
    float d=flow.x+.19*a.z+.09*b.z;
    if(d<-.04)discard;
    vec2 tilt=slope+.48*a.xy+.24*b.yx;
    vec3 N=normalize(vec3(-tilt.x,1.,-tilt.y));
    vec3 V=normalize(eyeP-localP),R=reflect(-V,N);
    float facing=clamp(dot(N,V),0.,1.);
    float fresnel=pow(1.-facing,3.);
    // A cool reflected sky, broad shaft from the tank and broken sun
    // highlights. All lighting is analytic, including the grazing angles.
    float sky=smoothstep(.04,.88,R.y);
    vec3 reflection=mix(vec3(.79,.94,1.),vec3(.12,.38,.64),sky);
    float shaft=1.-smoothstep(.05,.53,abs(R.x+.22*R.z));
    float glint=max(0.,dot(R,normalize(vec3(-.24,.69,-.64))));
    vec3 sea=mix(vec3(.012,.12,.28),vec3(.015,.54,.67),
      clamp(.48+a.z*.52+b.z*.24+.28*flow.z,0.,1.));
    sea=mix(sea,reflection,.13+.66*fresnel);
    sea+=vec3(.32,.54,.61)*shaft*(.21+fresnel+.36*sky);
    sea+=vec3(1.,.99,.85)*(.51*pow(glint,22.)+.94*pow(glint,200.));
    float shore=1.-smoothstep(.52,.92,flow.y);
    float front=1.-smoothstep(.01,.32,d);
    float churn=(1.-smoothstep(.0,.42,flow.w))*(1.-smoothstep(2.,3.15,age));
    float froth=front+.59*shore+.69*churn+.17*flow.z;
    float foam=smoothstep(.54,.91,froth+.32*cells.r+.31*cells.g+.19*b.z);
    sea=mix(sea,vec3(.86,1.,1.),foam);
    float alpha=smoothstep(-.04,.036,d)*smoothstep(.28,.52,flow.y);
    alpha*=1.-smoothstep(4.91,5.22,age);
    gl_FragColor=vec4(sea,alpha*min(.99,.65+level*.69+.19*fresnel+.27*foam));
  }`;

const curtainVertex=vertexSpace+`
  uniform float age;
  varying vec2 st;
  varying float mask;
  uniform float level;
  attribute float wet;
  void main(){
    st=uv;mask=wet;
    vec3 p=position;
    float roll=sin(3.14159*uv.y);
    p.y+=level*.77*(1.-uv.y)*(1.-uv.y);
    p.z+=roll*(.025*sin(uv.x*19.-age*4.+uv.y*5.)+.012*sin(uv.x*39.+age*6.));
    projectPoint(p);
  }`;

const curtainFragment=lightField+`
  uniform float age;
  varying vec2 st;
  varying float mask;
  void main(){
    float t=1.-st.y;
    vec2 q=vec2(st.x,t);
    vec3 w=texture2D(water,q*vec2(1.65,.5)-vec2(.04,.67)*age).rgb;
    vec3 wave=texture2D(water,q*vec2(3.4,.21)+w.gb*.09-vec2(-.03,.45)*age).rgb;
    float edge=abs(2.*st.x-1.)+.11*(w.g-.5)+.055*(wave.g-.5);
    float u=age-.16-.62*t;
    float d=min(.985-edge,min(u*2.8,2.27-u)+.19*(w.b-.5)-.10*edge*edge);
    if(d<0.||mask<.28)discard;
    float crash=smoothstep(.72,1.,t);
    float froth=1.-smoothstep(.01,.106+.07*w.r,d);
    froth+=crash*(.5+.75*wave.r+.45*w.g);
    float glint=smoothstep(.57,.88,wave.g+.16*w.r);
    vec3 c=mix(vec3(.015,.19,.46),vec3(.03,.82,.88),w.g*.74+wave.b*.34);
    c+=vec3(.42,.51,.47)*glint+vec3(.05,.12,.16)*w.r;
    c=mix(c,vec3(.87,1.,1.),min(1.,froth));
    float alpha=smoothstep(0.,.036,d)*smoothstep(.28,.8,mask)*(1.-smoothstep(1.78,2.34,u));
    gl_FragColor=vec4(c,alpha*min(.99,.61+.22*w.b+.29*froth));
  }`;

export function spill(root,shared){
  const age={value:0},level={value:0},halfWidth={value:0};
  function grid(cols,rows,vertexShader,fragmentShader,extra){
    const geo=new T.PlaneGeometry(1,1,cols,rows);
    geo.setAttribute('wet',new T.BufferAttribute(new Float32Array(geo.attributes.position.count),1));
    const mesh=new T.Mesh(geo,new T.ShaderMaterial({
      transparent:true,side:T.DoubleSide,depthWrite:false,
      uniforms:{...shared,age,...extra},vertexShader,fragmentShader,
    }));
    mesh.material.forceSinglePass=true;
    mesh.frustumCulled=false;mesh.renderOrder=3;root.add(mesh);
    return mesh;
  }
  const cols=80,rows=60,queue=new Uint16Array((cols+1)*(rows+1));
  const sea=grid(cols,rows,oceanVertex,oceanFragment,{level,halfWidth,slopes:{value:swellMap()}});
  const fall=grid(40,28,curtainVertex,curtainFragment,{level});
  fall.renderOrder=2;
  let scan;
  return (s,state)=>{
    if(!state.flood){
      fall.visible=sea.visible=false;
      scan=null;
      return;
    }
    age.value=state.elapsed;
    fall.visible=age.value>.1&&age.value<3.16;
    sea.visible=age.value>.71&&age.value<5.22;
    if(!fall.visible&&!sea.visible)return;
    level.value=state.level;
    if(scan===s)return;
    scan=s;
    halfWidth.value=lip(s)*1.11;
    const surface=sea.geometry.attributes;
    floodGrid(s,surface.position,surface.wet.array,queue,cols,rows);
    surface.position.needsUpdate=surface.wet.needsUpdate=true;
    const {position,uv,wet}=fall.geometry.attributes;
    for(let i=0;i<position.count;i++){
      const u=uv.getX(i)*2-1,t=1-uv.getY(i);
      const x=lip(s)*(1+.11*t)*u;
      const y=-s.height*.445+(s.floor+.008+s.height*.445)*t*t;
      const z=s.glass+.012+(foot-s.glass-.012)*t+.069*Math.sin(Math.PI*t)*(1-u*u);
      position.setXYZ(i,x,y,z);
      wet.setX(i,clear(s,x,y,z,.047)?1:0);
    }
    position.needsUpdate=wet.needsUpdate=true;
  };
}
