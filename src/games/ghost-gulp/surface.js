import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, ShaderMaterial, Vector4 } from '@iwsdk/core';
import { CELL } from './floor.js';
import { WET } from './soup.js';
import { clamp } from './math.js';

// Bicubic B-spline reconstruction with four bilinear taps. A padded border
// represents dry floor. The exact same contour shapes the mesh and its lip.
const field= `
  uniform sampler2D depths;
  uniform vec4 grid, bite, swim[3], drift[3];
  varying vec3 wake;
  uniform float clock;
  varying vec2 at;
  const float wet=${WET};
  vec4 sampleSoup(vec2 p) {
    vec2 uv=(p-grid.xy)/${CELL} + 1.5;
    vec2 a=fract(uv),b=1.-a;
    vec2 w0=b*b*b/6.,w3=a*a*a/6.;
    vec2 w1=(4.-6.*a*a+3.*a*a*a)/6.;
    vec2 lo=w0+w1,hi=1.-lo;
    vec2 l=(floor(uv)+.5-w0/lo)*grid.zw;
    vec2 h=(floor(uv)+1.5+w3/hi)*grid.zw;
    return mix(mix(texture2D(depths,l),texture2D(depths,vec2(h.x,l.y)),hi.x),
               mix(texture2D(depths,vec2(l.x,h.y)),texture2D(depths,h),hi.x),hi.y);
  }
  float depth(vec4 d,vec2 p) {
    float wave=sin(27.*clock-19.*p.x+12.*p.y);
    return d.r-.20*(1.-d.b)+.083*d.g*wave;
  }
`;

const vertexShader=field+`
  void main() {
    at=position.xz;
    vec4 data=sampleSoup(at);
    float d=depth(data,at);
    float edge=smoothstep(wet-.07,.83,d);
    float lip=1.-smoothstep(0.,.29,abs(d-.56));
    float r=distance(at,bite.xy);
    float lift=bite.z*(.19*exp(-r*r*87.)-.042*exp(-160.*(r-.18)*(r-.18)));
    float bob=.004*sin(4.*clock+at.y*13.)+.003*cos(12.*at.x-clock*3.);
    float height=edge*(.1+bob+lift)+lip*(.029+.018*data.g*sin(clock*30.));
    wake=vec3(0.);
    for(int i=0;i<3;i++){
      vec2 delta=at-swim[i].xy;
      vec2 dir=drift[i].xy;
      float along=-dot(dir,delta),side=abs(dot(vec2(dir.y,-dir.x),delta));
      float bump=exp(-dot(delta,delta)*49.);
      float trail=max(0.,1.-abs(side-.57*along-.065)*22.)*
        smoothstep(-.07,.1,along)*(1.-smoothstep(.12,.49,along));
      float ripple=sin(39.*length(delta)-15.*clock)*drift[i].z*exp(-dot(delta,delta)*6.);
      wake[i]=swim[i].w*(bump+.56*trail+.19*ripple);
      height+=swim[i].w*(bump*swim[i].z+.022*trail+.019*ripple);
    }
    gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x,height,at.y,1.);
  }`;

const fragmentShader=field+`
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  void main() {
    vec4 data=sampleSoup(at);
    float d=depth(data,at);
    float aa=max(.005,fwidth(d));
    float cover=smoothstep(wet-aa,wet+aa,d);
    float foam=max(wake.x,max(wake.y,wake.z));
    cover=max(cover,smoothstep(.07,.56,foam));
    if(cover<.001 && data.g<.01) discard;
    vec2 p=at*4.;
    p+=.58*vec2(sin(p.y*1.25+.61*clock+sin(p.x)),cos(p.x+.39*clock));
    float tint=.5+.5*sin(p.x+.6*sin(2.*p.y)+p.y+.4*clock);
    vec3 c=mix(vec3(.15,.046,.59),vec3(.006,.76,.69),tint);
    float ribbon=sin(2.*p.x+1.4*p.y+.8*clock+sin(p.y));
    c=mix(c,vec3(1.,.22,.55),.38*smoothstep(.48,1.,ribbon));
    c=mix(c,vec3(.27,1.,.84),.47*smoothstep(.72,.97,-ribbon));
    c+=mat3(.24,.85,.68, .98,.23,.4, .57,.31,1.)*wake;
    c+=vec3(.53,.85,1.)*smoothstep(.22,.55,foam);
    vec2 cell=at*6.;
    float h=hash(floor(cell));
    vec2 ring=fract(cell)-.5+.22*vec2(cos(clock*.78+h*78.),sin(clock*.57+h*43.));
    float radius=.035+.077*h;
    float bubble=1.-smoothstep(.003,.017,abs(length(ring)-radius));
    float glint=1.-smoothstep(.009,.026,length(ring+vec2(.48,.65)*radius));
    c+=(.29*bubble+.73*glint)*smoothstep(.37,.65,h)*(.63+.36*sin(clock*2.+94.*h));
    float lip=1.-smoothstep(.36,.75,d);
    c=mix(c,vec3(.52,1.,.97),lip*.87);
    c+=vec3(.67,.68,.8)*(1.-smoothstep(.02,.067,abs(d-.49)));
    vec2 tile=floor(at*13.);
    float seed=hash(tile);
    vec2 q=fract(at*13.)-.5;
    float flash=max(0.,sin(clock*19.+seed*43.))*data.g*step(.61,seed);
    float star=flash*(1.-smoothstep(.0,.023,abs(q.x*q.y)+.13*dot(q,q)));
    gl_FragColor=vec4(c+star, min(.6,.5*cover+.1*lip*cover+.46*star));
    #include <colorspace_fragment>
  }`;

export function surface(parent,base) {
  // playSpace is capped at 10 x 5.7 m; active cells at 10 square metres.
  const width=130,height=76,pixels=new Uint8Array(width*height*4);
  const depths=new DataTexture(pixels,width,height);
  depths.minFilter=depths.magFilter=LinearFilter;
  const grid=new Vector4(),bite=new Vector4();
  const swim=Array.from({length:3},()=>new Vector4()),drift=swim.map(()=>new Vector4());
  const material=new ShaderMaterial({transparent:true,vertexShader,fragmentShader,
    uniforms:{swim:{value:swim},drift:{value:drift},clock:base.clock,grid:{value:grid},bite:{value:bite},depths:{value:depths}}});
  const geometry=new BufferGeometry(),limit=Math.floor(10/(CELL*CELL));
  const xyz=new BufferAttribute(new Float32Array(limit*27),3);
  const index=new BufferAttribute(new Uint16Array(limit*24),1);
  geometry.setAttribute('position',xyz);geometry.setIndex(index);
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=1;parent.add(mesh);
  let previous;
  function bind(g) {
    previous=g;
    mesh.position.y=g.y;
    grid.set(g.x0,g.z0,1/width,1/height);
    pixels.fill(0);
    let n=0,m=0;
    for(let k=0;k<g.floor.length;k++) if(g.floor[k]) {
      for(let j=0;j<=2;j++) for(let i=0;i<=2;i++) {
        if(i<2 && j<2) {
          index.array.set([n,n+3,n+1,n+1,n+3,n+4],m);m+=6;
        }
        xyz.setXYZ(n++,g.x0+(k%g.nx+i*.5)*CELL,0,g.z0+(Math.floor(k/g.nx)+j*.5)*CELL);
      }
    }
    geometry.setDrawRange(0,m);
    xyz.needsUpdate=index.needsUpdate=true;
  }
  return s=>{
    const g=s.grid;
    if(g!==previous) bind(g);
    for(const w of s.ghosts) {
      const speed=Math.hypot(w.vx,w.vz)||1;
      swim[w.kind].set(w.x,w.z,.052+.046*w.dive,w.live && w.state!=='flop'?1:0);
      drift[w.kind].set(w.vx/speed,w.vz/speed,w.splash*2,0);
    }
    bite.set(s.spot.x,s.spot.z,s.pull,0);
    for(let j=0,k=0;j<g.nz;j++) {
      let p=4*((j+2)*width+2);
      for(let i=0;i<g.nx;i++,k++,p+=4) {
        pixels[p]=255*g.soup[k];
        pixels[p+1]=255*clamp(1-2*(s.elapsed-g.cleaned[k]));
        pixels[p+2]=255*g.floor[k];
      }
    }
    depths.needsUpdate=true;
  };
}
