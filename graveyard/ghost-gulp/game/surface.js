import { BufferAttribute, BufferGeometry, DataTexture, LinearFilter, Mesh, ShaderMaterial, Vector4 } from '@iwsdk/core';
import { CELL } from './floor.js';
import { WET } from './soup.js';
import { clamp } from './math.js';

// Bicubic B-spline reconstruction with four bilinear taps. A padded border
// represents dry floor. The exact same contour shapes the mesh and its lip.
const field= `
  uniform sampler2D depths;
  uniform vec4 grid, bite, swim[3], drift[3];
  uniform float clock;
  varying vec2 at;
  varying vec3 toEye;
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
  // Bulge, V-shaped wake and leak ripples of each swimmer, as a height for
  // the mesh or as a strength for the colour.
  vec3 wakes(vec2 p,bool lift) {
    vec3 w=vec3(0.);
    for(int i=0;i<3;i++){
      vec2 delta=p-swim[i].xy;
      if(dot(delta,delta)>.5) continue;
      vec2 dir=drift[i].xy;
      float along=-dot(dir,delta),side=abs(dot(vec2(dir.y,-dir.x),delta));
      float bump=exp(-dot(delta,delta)*49.);
      float trail=(1.-smoothstep(0.,.055,abs(side-.57*along-.065)))*
        smoothstep(-.07,.1,along)*(1.-smoothstep(.12,.49,along));
      float ripple=sin(39.*length(delta)-15.*clock)*drift[i].z*exp(-dot(delta,delta)*6.);
      w[i]=swim[i].w*(lift?bump*swim[i].z+.022*trail+.019*ripple:bump+.56*trail+.19*ripple);
    }
    return w;
  }
  float depth(vec4 d,vec2 p) {
    float wave=sin(27.*clock-19.*p.x+12.*p.y);
    // Roll the outer lip inwards before the last triangle ends.
    return d.r-1.25*(1.-d.b)+.083*d.g*wave;
  }
`;

const vertexShader=field+`
  uniform mat4 glass;
  uniform float level;
  void main() {
    at=position.xz;
    vec4 data=sampleSoup(at);
    float d=depth(data,at);
    float edge=smoothstep(wet-.08,.94,d);
    float lip=1.-smoothstep(0.,.29,abs(d-.56));
    float r=distance(at,bite.xy);
    float lift=bite.z*(.19*exp(-r*r*87.)-.042*exp(-160.*(r-.18)*(r-.18)));
    float bob=.004*sin(4.*clock+at.y*13.)+.003*cos(12.*at.x-clock*3.);
    float height=edge*(.1+bob+lift)+lip*(.029+.018*data.g*sin(clock*30.));
    vec3 wake=wakes(at,true);
    height+=(wake.x+wake.y+wake.z)*smoothstep(.48,.87,data.b);
    toEye=(glass*vec4(cameraPosition,1.)).xyz-vec3(at.x,height+level,at.y);
    gl_Position=projectionMatrix*modelViewMatrix*vec4(at.x,height,at.y,1.);
  }`;

const fragmentShader=field+`
  float hash(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711056,.00583715))));}
  void main() {
    vec4 data=sampleSoup(at);
    float d=depth(data,at);
    float aa=max(.005,fwidth(d));
    float cover=smoothstep(wet-aa,wet+aa,d);
    vec3 wake=wakes(at,false);
    float foam=max(wake.x,max(wake.y,wake.z));
    cover=max(cover,smoothstep(.07,.56,foam)*smoothstep(.66,.85,data.b));
    if(cover<.001 && data.g<.01) discard;
    // The colour lies at the bottom of the jelly and the gloss on top of it,
    // so each eye sees the thickness.
    vec3 v=normalize(toEye);
    vec2 sunk=at-v.xz/max(.42,v.y)*.085*smoothstep(wet,1.,d);
    vec2 slope=vec2(sampleSoup(at+vec2(.03,0.)).r,sampleSoup(at+vec2(0.,.03)).r)-data.r;
    slope=slope*2.6+.075*vec2(cos(at.x*7.+clock*1.3+2.*sin(at.y*3.1)),cos(at.y*6.3-clock*1.1+2.*sin(at.x*2.7)))
      +.04*vec2(sin(at.y*17.+clock*2.3),sin(at.x*19.-clock*2.));
    vec3 here=wakes(at,true),there=wakes(at+vec2(.012,0.),true)-here;
    slope.x+=9.*(there.x+there.y+there.z)/.12;
    there=wakes(at+vec2(0.,.012),true)-here;
    slope.y+=9.*(there.x+there.y+there.z)/.12;
    vec3 n=normalize(vec3(-clamp(slope,-1.6,1.6),1.).xzy);
    vec2 p=sunk*4.;
    vec2 eddy=vec2(sin(.35*clock+1.94*p.y),cos(.39*clock+1.37*p.x));
    p+=.32*eddy+.24*vec2(cos(p.x+p.y+.38*clock),sin(p.y-p.x-.17*clock));
    p+=.58*vec2(sin(p.y*1.25+.61*clock+sin(p.x)),cos(p.x+.39*clock));
    float tint=.5+.5*sin(p.x+.6*sin(2.*p.y)+p.y+.4*clock);
    vec3 c=mix(vec3(.15,.046,.59),vec3(.006,.76,.69),tint);
    float ribbon=sin(2.*p.x+1.4*p.y+.8*clock+sin(p.y));
    c=mix(c,vec3(1.,.22,.55),.38*smoothstep(.48,1.,ribbon));
    c=mix(c,vec3(.27,1.,.84),.47*smoothstep(.72,.97,-ribbon));
    // A dark trough then a bright crest gives a submerged head a
    // silhouette even against light passthrough.
    c*=1.-.48*smoothstep(.09,.27,foam);
    vec3 dye=mat3(.13,1.,.72, 1.,.12,.36, .54,.16,1.)*max(wake,vec3(0.));
    c+=dye+.24*smoothstep(.41,.78,foam);
    c+=vec3(.39,.79,1.)*(1.-smoothstep(.01,.11,abs(foam-.5)));
    float streak=sin(4.*p.x+2.*p.y+eddy.x+sin(2.*p.y+.5*clock));
    c+=vec3(.24,.39,.46)*smoothstep(.947,1.,streak)*smoothstep(.42,.96,tint);
    c+=.48*smoothstep(.58,.83,foam)*smoothstep(-.7,.75,streak);
    vec2 cell=(at+sunk)*3.;
    float h=hash(floor(cell));
    vec2 ring=fract(cell)-.5+.22*vec2(cos(clock*.78+h*78.),sin(clock*.57+h*43.));
    float radius=.035+.077*h;
    float bubble=1.-smoothstep(.003,.017,abs(length(ring)-radius));
    float glint=1.-smoothstep(.009,.026,length(ring+vec2(.48,.65)*radius));
    c+=(.29*bubble+.73*glint)*smoothstep(.37,.65,h)*(.63+.36*sin(clock*2.+94.*h));
    float lip=1.-smoothstep(.36,.75,d);
    c=mix(c,vec3(.18,.99,.90),lip*.77);
    c+=vec3(.68,.78,1.)*(1.-smoothstep(.008,.047,abs(d-.48)));
    // A soft window and a warm lamp, mirrored in the wobbling skin.
    vec3 r=reflect(-v,n);
    float rim=pow(1.-max(0.,dot(n,v)),3.);
    float window=smoothstep(.955,.985,dot(r,vec3(-.42,.78,-.46)));
    float lamp=smoothstep(.985,.997,dot(r,vec3(.48,.80,-.36)));
    c*=.72+.42*max(0.,dot(n,vec3(-.35,.87,-.35)));
    c+=vec3(.42,.72,.95)*rim*.36+vec3(.75,1.,1.)*window*.30+vec3(1.,.87,.72)*lamp*.6;
    if(bite.w>0.) {
      float streaks=cos(47.*distance(at,bite.xy)-clock*(-24.)+sin(12.*at.x));
      c+=bite.w*smoothstep(.74,1.,streaks)*vec3(.48,.75,.83);
    }
    vec2 tile=floor(at*13.);
    float seed=hash(tile);
    vec2 q=fract(at*13.)-.5;
    float flash=max(0.,sin(clock*19.+seed*43.))*data.g*step(.61,seed);
    float star=flash*(1.-smoothstep(.0,.023,abs(q.x*q.y)+.13*dot(q,q)));
    if(cover+star<.003) discard;
    gl_FragColor=vec4(c+star, min(.6,.53*cover+.07*lip*cover+.46*star));
    #include <colorspace_fragment>
  }`;

export function surface(parent,base) {
  // playSpace is capped at 10 x 5.7 m; active cells at 10 square metres.
  const width=130,height=76,pixels=new Uint8Array(width*height*4);
  const depths=new DataTexture(pixels,width,height);
  depths.minFilter=depths.magFilter=LinearFilter;
  const level={value:0},grid=new Vector4(),bite=new Vector4();
  const swim=Array.from({length:3},()=>new Vector4()),drift=swim.map(()=>new Vector4());
  const material=new ShaderMaterial({transparent:true,vertexShader,fragmentShader,
    uniforms:{glass:base.glass,level,swim:{value:swim},drift:{value:drift},clock:base.clock,grid:{value:grid},bite:{value:bite},depths:{value:depths}}});
  const geometry=new BufferGeometry(),limit=Math.floor(10/(CELL*CELL));
  const xyz=new BufferAttribute(new Float32Array(limit*27),3);
  const index=new BufferAttribute(new Uint16Array(limit*24),1);
  geometry.setAttribute('position',xyz);geometry.setIndex(index);
  const mesh=new Mesh(geometry,material);
  mesh.frustumCulled=false;mesh.renderOrder=1;parent.add(mesh);
  let previous;
  function bind(g) {
    previous=g;
    mesh.position.y=level.value=g.y;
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
    bite.set(s.spot.x,s.spot.z,s.pull,s.phase==='gulped'?clamp(1-s.time/1.2):0);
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
