import * as T from 'three';
import { pane } from './stage.js';
import { count, far, near } from './layout.js';
import { across, eddies, onRiser, onTread, pool, rows } from './film.js';

// Half floats for the texture. Depths stay between nothing and 14 mm, so none
// of the special cases of a general converter are needed.
const single=new Float32Array(1), bits=new Uint32Array(single.buffer);
function half(v){
  if(v<6.2e-5)return 0;
  single[0]=v;
  return (bits[0]+4096>>13)-114688;
}

// One mesh over the whole flight, two flat quads a step, textured with the
// simulated film. Thickness gives the edge, the bulge and the shine.
export function filmView(court,s){
  const {L,film}=s, perStep=onTread+onRiser, lift=.0022;
  const position=[],strip=[],down=[],index=[];
  function quad(a,b,i0,i1,along){
    const n=position.length/3;
    for(const [y,z,i] of [[...a,i0],[...b,i1]])for(const x of [L.min,L.max]){
      position.push(x,y,z);strip.push((x-L.min)/film.width,i/rows);down.push(...along);
    }
    index.push(n,n+1,n+2,n+1,n+3,n+2);
  }
  for(const g of L.steps){
    const i=g.id*perStep, low=(L.steps[g.id+1]??L.landing).y;
    quad([g.y+lift,-g.near-lift],[g.y+lift,-g.far-lift],i,i+onTread,[0,0,-1]);
    quad([g.y+lift,-g.far-lift],[low+lift,-g.far-lift],i+onTread,i+perStep,[0,-1,0]);
  }
  quad([L.landing.y+lift,-near-lift],[L.landing.y+lift,-far],count*perStep,rows,[0,0,-1]);
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('strip',new T.Float32BufferAttribute(strip,2));
  g.setAttribute('down',new T.Float32BufferAttribute(down,3));
  g.setIndex(index);
  const data=new Uint16Array(4*rows*across), edge=.12;
  const map=new T.DataTexture(data,across,rows,T.RGBAFormat,T.HalfFloatType);
  map.magFilter=map.minFilter=T.LinearFilter;map.needsUpdate=true;
  const mat=new T.ShaderMaterial({...pane,transparent:true,depthWrite:false,side:T.DoubleSide,forceSinglePass:true,
    polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    uniforms:{film:{value:map},cells:{value:new T.Vector2(across,rows)},wave:{value:-1},time:{value:0},turn:{value:0}},
    vertexShader:`
      attribute vec2 strip;attribute vec3 down;
      varying vec2 at;varying vec3 V,A,D,N;varying float shade,tall;
      void main(){
        at=strip;tall=-down.y;
        vec4 mv=modelViewMatrix*vec4(position,1.);
        V=-mv.xyz;A=normalize(normalMatrix*vec3(1.,0.,0.));D=normalize(normalMatrix*down);
        N=normalize(normalMatrix*(down.y<-.5?vec3(0.,0.,1.):vec3(0.,1.,0.)));
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      precision highp float;
      uniform sampler2D film;uniform vec2 cells;uniform float wave,time,turn;
      varying vec2 at;varying vec3 V,A,D,N;varying float tall;
      float hash(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));q+=dot(q,q.yzx+19.19);return fract((q.x+q.y)*q.z);}
      float noise(vec2 p){
        vec2 a=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
      }
      // Smooth B-spline lookup from four bilinear taps, so the cells never show.
      vec4 smoothFilm(vec2 uv){
        vec2 p=uv*cells-.5,i=floor(p),f=p-i;
        vec2 w0=(1.-f)*(1.-f)*(1.-f)/6.,w1=(4.-6.*f*f+3.*f*f*f)/6.,w3=f*f*f/6.,w2=1.-w0-w1-w3;
        vec2 g0=w0+w1,g1=w2+w3,h0=(i-.5+w1/g0)/cells,h1=(i+1.5+w3/g1)/cells;
        return g0.y*(g0.x*texture2D(film,h0)+g1.x*texture2D(film,vec2(h1.x,h0.y)))
          +g1.y*(g0.x*texture2D(film,vec2(h0.x,h1.y))+g1.x*texture2D(film,h1));
      }
      // The same eddies as whirl() in film.js.
      vec2 eddy(vec2 e,vec2 c,float size,float way){
        vec2 d=(e-c)/size;float k=max(0.,1.-dot(d,d)),t=turn*way*k*k;
        return c+size*vec2(cos(t)*d.x-sin(t)*d.y,sin(t)*d.x+cos(t)*d.y);
      }
      void main(){
        // Fray the outline below the size of a cell.
        vec2 q=at*cells;
        vec2 uv=at+(vec2(noise(q*.6),noise(q*.6+37.))-.5)*.9/cells;
        vec4 f=smoothFilm(uv);
        float mm=f.a, line=mm-${edge};
        float aa=clamp(fwidth(line),.004,.2);
        float cover=smoothstep(-aa*.5,aa*.5,line);
        // The rinse: a ragged sheet of water with foam along its front.
        float behind=wave-q.y+7.*noise(vec2(q.x*.17,time*3.)), water=0.;
        vec3 wet=vec3(0.);
        if(wave>0.&&behind>0.){
          float run=noise(vec2(q.x*.42,q.y*.09+time*9.)), froth=noise(q*vec2(.8,.45)+vec2(0.,time*16.));
          float foam=smoothstep(.45,.8,froth+.55*exp(-behind*.16))*exp(-behind*.035);
          water=max(foam*.95,(.22+.3*run)*smoothstep(0.,2.,behind)*exp(-behind*.02));
          wet=mix(vec3(.45,.78,.95)+.3*run,vec3(1.),foam);
        }
        if(cover+water<.01)discard;
        if(cover<.01){gl_FragColor=vec4(wet,water);
          #include <colorspace_fragment>
          return;}
        vec3 tint=f.rgb/max(mm,.001);
        // In the pool the colours are looked up where the eddies brought them from.
        const vec2 middle=vec2(${(pool.x+.5).toFixed(2)},${(pool.i+.5).toFixed(2)}),radii=vec2(${pool.rx.toFixed(2)},${pool.ri.toFixed(2)});
        vec2 e0=(uv*cells-middle)/radii;
        float still=0.;
        if(q.y>${(count*perStep).toFixed(1)}){
          still=smoothstep(.5,1.8,mm)*smoothstep(0.,4.,q.y-${(count*perStep).toFixed(1)});
          if(turn>0.&&dot(e0,e0)<1.){
            vec2 w=e0;
            ${eddies.map(([x,y,size,way])=>`w=eddy(w,vec2(${x.toFixed(3)},${y.toFixed(3)}),${size.toFixed(3)},${way.toFixed(3)});`).join('')}
            vec4 from=smoothFilm((middle+w*radii)/cells);
            tint=mix(tint,from.rgb/max(from.a,.001),smoothstep(.1,.4,from.a));
          }
          // Deep paint is richer than a coat of it.
          float grey=dot(tint,vec3(.3,.55,.15));
          tint=max(vec3(.004),mix(vec3(grey),tint,1.+.4*still));
        }
        vec2 e=1./cells;
        float hx=smoothFilm(uv+vec2(e.x,0.)).a-mm, hd=smoothFilm(uv+vec2(0.,e.y)).a-mm;
        // Surface tension rounds the rim into a bead.
        float bead=exp(-max(0.,line)*3.2);
        vec3 eye=normalize(V),
        // A pool lies level however deep the dish is under it.
        n=normalize(N-(A*hx+D*hd)*(.4+1.3*bead)*(1.-.92*still*(1.-bead))
          +(A*(noise(q*.34)-.5)+D*(noise(q*.34+19.)-.5))*.09*smoothstep(.2,1.4,mm)*(1.-.6*still));
        if(dot(n,eye)<0.)n=normalize(n-eye*dot(n,eye)*1.02);
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35)), up=mat3(viewMatrix)*vec3(0.,1.,0.);
        vec3 R=reflect(-eye,n);
        float fres=.045+.955*pow(1.-clamp(dot(eye,n),0.,1.),4.);
        float lit=.56+.52*max(0.,dot(n,sun))-.05*tall;
        // What it mirrors: a dark hedge line, then bright sky with soft cloud.
        float high=dot(R,up), cloud=smoothstep(.42,.75,noise(R.xy*3.1+4.)*.65+noise(R.xy*7.3)*.35);
        vec3 sky=mix(vec3(.2,.3,.2),mix(vec3(.55,.8,1.),vec3(1.15),cloud),smoothstep(.02,.3,high));
        // A thin smear lets the stone show, a deep pool is saturated.
        float body=smoothstep(${edge},.75,mm);
        vec3 c=pow(tint,vec3(1.+.12*body))*lit*(.86+.14*smoothstep(0.,.5,line));
        c=mix(c,sky,fres*.85);
        // Light coming over the hedge skims every wet edge that faces it.
        vec3 back=mat3(viewMatrix)*normalize(vec3(.25,.62,-.74));
        float skim=max(0.,dot(R,back));
        c+=vec3(1.,.98,.93)*(.8*pow(skim,70.)+.035*pow(skim,8.));
        float hot=max(0.,dot(R,sun));
        c+=vec3(1.,.97,.9)*(1.5*pow(hot,140.)+.2*pow(hot,14.));
        float a=cover*mix(.9,1.,body);
        gl_FragColor=vec4(mix(c,wet,water),a+water*(1.-a));
        #include <colorspace_fragment>
      }`});
  const mesh=new T.Mesh(g,mat);
  mesh.name='Flowing paint';mesh.renderOrder=2;mesh.frustumCulled=false;court.add(mesh);
  const {depth,touched,hue:[red,green,blue]}=film;
  const pigment=new Float32Array(3*depth.length).fill(NaN), light=new Float32Array(3*depth.length);
  return ()=>{
    mat.uniforms.wave.value=film.front;mat.uniforms.time.value=s.clock;mat.uniforms.turn.value=film.turn;
    if(!film.dirty)return;
    film.dirty=false;
    for(let i=0;i<rows;i++)if(touched[i]){
      touched[i]=0;
      for(let k=i*across,j=4*k,end=k+across;k<end;k++,j+=4){
        const h=depth[k];
        if(h>.01){
          // Paint on the move mostly keeps its colour, so remember it. A
          // change under half a per cent cannot be seen.
          const r=red[k]/h,g=green[k]/h,b=blue[k]/h, c=3*k;
          if(!(Math.abs(r-pigment[c])+Math.abs(g-pigment[c+1])+Math.abs(b-pigment[c+2])<.006)){
            pigment[c]=r;pigment[c+1]=g;pigment[c+2]=b;
            light[c]=Math.exp(r);light[c+1]=Math.exp(g);light[c+2]=Math.exp(b);
          }
          data[j]=half(light[c]*h);data[j+1]=half(light[c+1]*h);data[j+2]=half(light[c+2]*h);
          data[j+3]=half(h);
        }else if(data[j+3])data[j]=data[j+1]=data[j+2]=data[j+3]=0;
      }
    }
    map.needsUpdate=true;
  };
}
