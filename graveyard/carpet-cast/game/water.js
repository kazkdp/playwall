// One tile for both oceans, the surface, skin light and metal reflections.
// Bake cell boundaries once. No fragment loops, frame buffers or lighting passes.
import { clamp } from './placement.js';
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping } from 'three';

export function sunlight(){
  const size=192, pixels=new Uint8Array(size*size*4);
  const offsets=new Float32Array(256);
  let seed=117;
  for(let i=0;i<256;i++){
    seed=(1664525*seed+1013904223)>>>0;
    offsets[i]=seed/4294967296;
  }
  function noise(x,y,n){
    const i=Math.floor(x),j=Math.floor(y),a=x-i,b=y-j;
    const u=a*a*(3-2*a),v=b*b*(3-2*b);
    const x0=i&(n-1),x1=(i+1)&(n-1),y0=(j&(n-1))*16,y1=((j+1)&(n-1))*16;
    return (offsets[x0+y0]*(1-u)+offsets[x1+y0]*u)*(1-v)+(offsets[x0+y1]*(1-u)+offsets[x1+y1]*u)*v;
  }
  for(let j=0,k=0;j<size;j++)for(let i=0;i<size;i++){
    const x=i*8/size,y=j*8/size;
    const a=noise(x,y,8),b=noise(x+3,y+1,8);
    const X=x+.53*a+.17*noise(2*x,2*y,16), Y=y+.47*b+.12*noise(2*x+3,2*y,16);
    let near=9,next=9;
    for(let m=Math.floor(Y)-1;m<=Math.floor(Y)+1;m++)for(let l=Math.floor(X)-1;l<=Math.floor(X)+1;l++){
      const cell=((m&7)*8+(l&7))*2;
      const dx=l+.13+.74*offsets[cell]-X,dy=m+.13+.74*offsets[cell+1]-Y;
      const d=dx*dx+dy*dy;
      if(d<near){next=near;near=d;}
      else if(d<next)next=d;
    }
    const gap=Math.sqrt(next)-Math.sqrt(near);
    pixels[k++]=255/(1+gap*gap*480);
    pixels[k++]=255*(.58*a+.28*noise(x*2,y*2,16)+.14*noise(x*4,y*4,16));
    pixels[k++]=255*(.67*b+.33*noise(x*.5,y*.5,4));
    seed=(1664525*seed+1013904223)>>>0;
    pixels[k++]=seed>>>24;
  }
  const map=new DataTexture(pixels,size,size);
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.wrapS=map.wrapT=RepeatWrapping;map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Tileable ocean slopes. Bake a small spectrum of crossed travelling waves
// once. Two moving samples give per-eye reflections without a scene capture.
export function swellMap(){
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
  const map=new DataTexture(data,n,n);
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;map.minFilter=LinearMipmapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

export const lightField=`
  uniform sampler2D water;
  uniform float time;
  vec3 lightAt(vec3 p){
    vec2 q=p.xz+vec2(.32,-.23)*p.y;
    vec3 warp=texture2D(water,q*.34+vec2(.012,.026)*time).rgb;
    vec3 cells=texture2D(water,q*.72+warp.gb*.092-vec2(.026,.011)*time).rgb;
    return vec3(cells.r*(.44+.74*warp.b)+.22*warp.r,cells.g,warp.b);
  }
`;

// Stage-space ripples and glints shared by the pools and brass opening.
// The scoop only disturbs light. It never moves the catch surface or fish.
export const sheenField=lightField+`
  uniform sampler2D slopes;
  uniform vec4 touch;
  vec3 sheen(float scale){
    vec2 q=localP.xz*scale;
    vec3 a=texture2D(slopes,q+vec2(.022,-.054)*time).rgb-.5;
    vec2 b=texture2D(slopes,q.yx*1.86+vec2(-.071,.024)*time+.06*a.xy).rg-.5;
    vec2 offset=localP.xz-touch.xy;
    float d=length(offset)/max(.01,touch.z);
    float wave=sin(11.*d-6.*time)*touch.w*(1.-smoothstep(.46,2.45,d));
    vec2 tilt=.41*a.xy+.18*b.yx+.11*wave*offset/(.012+length(offset));
    vec3 N=normalize(vec3(tilt.x,1.,tilt.y));
    vec3 V=normalize(eyeP-localP),R=reflect(-V,N);
    float fresnel=pow(1.-clamp(dot(N,V),0.,1.),3.);
    float sun=max(0.,dot(R,normalize(vec3(-.31,.73,-.61))));
    float flash=pow(sun,110.)+.32*pow(sun,21.);
    float sky=smoothstep(.45,.94,R.y)*smoothstep(.02,.45,a.z+.12);
    return vec3(fresnel+.13*sky,flash,.13*wave*wave);
  }
`;

export const highlights='varying vec3 localP,eyeP;\n'+sheenField;

// Sky lives behind the geometry. Squeeze the underside of the waves
// towards the horizon and fan streaks away from a warm patch of sunlight.
export const horizon=lightField+`
  varying vec3 point;
  uniform sampler2D slopes;
  uniform float basin;
  void main(){
    vec3 ray=normalize(point);
    vec2 axis=ray.xy;
    vec3 col;
    if(basin>.5){
      float mist=texture2D(water,ray.xz*.32+.004*time).b;
      float drift=texture2D(water,vec2(ray.x+.47*ray.z,time*.009)*1.6).g;
      col=mix(vec3(.001,.009,.062),vec3(.002,.124,.32),mist*mist);
      float glow=1.-smoothstep(.0,.78,length(ray.xz-vec2(-.29,-.47)));
      col+=vec3(.0,.112,.22)*drift*drift*smoothstep(-.54,.18,ray.z);
      col+=vec3(.002,.13,.26)*glow*(.28+.72*mist);
    }else{
      float h=axis.y+.14;
      float s=(axis.x+.24)/max(.44,1.08-axis.y);
      vec3 waves=texture2D(water,vec2(s*.68+.007*time,.35+.018*time)).rgb;
      float ribbon=texture2D(water,vec2(1.27*s-.007*time,.61)).g;
      float sun=1./(1.+18.*pow(length(axis-vec2(-.21,.33)),2.));
      float glow=smoothstep(-.21,.59,h);
      col=mix(vec3(.001,.015,.108),vec3(.002,.32,.60),glow);
      col=mix(col,vec3(.062,.83,.87),sun*.8);
      float veil=.55*waves.g+.31*ribbon+.14*waves.r;
      col+=vec3(.39,.87,.78)*pow(veil,3.)*glow*(.55+sun);
      // Foreshorten the underside of the surface into the distance.
      vec2 roof=vec2(axis.x,.24)/max(.094,h+.019*waves.g);
      vec3 swell=texture2D(slopes,roof*.52+vec2(.016,.051)*time).rgb-.5;
      float cap=smoothstep(.125,.385,h+waves.g*.053+.046*swell.z);
      vec2 uv=vec2(axis.x*.73+time*.009, .39/max(.16,h)+.012*time);
      vec3 sky=texture2D(water,uv).rgb;
      float silver=smoothstep(.04,.37,swell.y+.36*sky.r+.17*swell.z);
      col=mix(col,vec3(.004,.26,.56),cap*(.36-.28*sun));
      col+=cap*vec3(.51,.72,.63)*(.03+sky.r*.38+silver*(.38+sun));
      col+=vec3(.47,.46,.27)*sun*sun;
      // Fine, drifting shafts below the broad light path.
      float beam=texture2D(water,vec2(s*2.98,.38+.006*time)).g;
      float scatter=smoothstep(.32,.86,beam+.29*waves.r);
      col+=vec3(.21,.52,.45)*glow*(.09+.65*scatter)*(.4+sun);
    }
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

export const rockVertex=`
  attribute vec2 joint;
  uniform float time;
  uniform mat4 stage;
  varying vec3 point,paint,localN;
  varying vec2 surface;
  void main(){
    vec3 p=position;
    vec3 n=normal;
    #ifdef USE_INSTANCING
      float current=time*1.32+instanceMatrix[3].x*4.+p.y*2.;
      p.xz+=joint.y*vec2(.088*sin(current),.051*cos(current*.81));
      p=(instanceMatrix*vec4(p,1.)).xyz;
      n=mat3(instanceMatrix)*n;
    #endif
    vec4 world=modelMatrix*vec4(p,1.);
    point=(stage*world).xyz;
    surface=vec2(joint.x,uv.x);
    localN=normalize(mat3(stage*modelMatrix)*n);
    paint=color;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`;

export const rockFragment=lightField+`
  uniform vec4 hole;
  uniform vec3 pane;
  uniform float basin;
  varying vec3 point,paint,localN;
  varying vec2 surface;
  void main(){
    float d=basin>.5?hole.y-point.y:pane.z-point.z;
    if(d<.015)discard;
    vec3 N=normalize(localN);
    vec3 pattern=lightAt(point);
    vec3 grit=texture2D(water,(point.xz+point.y*vec2(.68,.48))*1.85).gba;
    float sun=abs(dot(N,vec3(-.46,.82,.34)));
    float mottling=dot(grit,vec3(.56,.29,.15));
    vec3 c=paint;
    if(surface.x<.5){
      // Under ledges the rock cools to indigo. Lichen follows its upper lip.
      c*=.57+.8*mottling;
      c+=vec3(.016,.107,.055)*smoothstep(.57,.81,grit.x)*surface.y;
    }else if(surface.x<1.5){
      float wave=point.z*47.+5.*grit.y+sin(point.x*6.);
      c*=.91+.09*sin(wave)+.16*(grit.z-.5);
    }else{
      c*=.84+.35*mottling;
      sun=.35+sun*.65;
    }
    vec3 shade=mix(vec3(.25,.40,.66),vec3(1.12,1.09,.94),sun);
    c*=shade*(.72+.55*pattern.z);
    c+=vec3(.42,.79,.73)*pattern.x*sun*sun*(.21+.94*c);
    // Broken sunlight falls across the sand and the canyon shelves.
    float band=texture2D(water,vec2((point.x+.33*point.y)*.53+.013*time,
      point.z*.18-.016*time)).g;
    c*=.76+.56*smoothstep(.24,.71,band);
    c+=vec3(.028,.155,.18)*smoothstep(.57,.86,band)*sun;
    if(basin>.5&&surface.x<.5)c*=mix(vec3(.53,.62,.85),vec3(.13,.25,.45),smoothstep(.32,2.2,d));
    float depth=basin>.5?3.95:6.7;
    float fog=smoothstep(.12,depth,d);
    vec3 waterColor=basin>.5?
      mix(vec3(.003,.19,.33),vec3(.001,.016,.095),smoothstep(.4,4.4,d)):
      mix(vec3(.001,.033,.18),vec3(.004,.32,.51),smoothstep(-2.7,1.2,point.y));
    if(basin<.5){
      waterColor*=.51+.52*smoothstep(3.3,7.2,d);
      waterColor+=vec3(.0,.051,.071)*smoothstep(4.1,8.2,d);
    }
    c=mix(c,waterColor,min(.99,.035+.94*fog));
    c+=vec3(.014,.081,.088)*pattern.z*pattern.z*(1.-fog);
    gl_FragColor=vec4(c,1.);
    #include <colorspace_fragment>
  }`;
