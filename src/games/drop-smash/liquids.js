import * as T from 'three';
import { pane } from './stage.js';
import { clamp, frameGLSL, rise } from './layout.js';
import { lift } from './debris.js';

// Decals and runoff share the same liquid response. Geometry never writes
// depth. In particular the growth animation changes only the footprint.
function material(L,clock,runoff=false) {
  return new T.ShaderMaterial({
    ...pane, uniforms:{clock}, defines:runoff?{RUNOFF:1}:{},
    transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-2,
    side:T.DoubleSide,forceSinglePass:true,
    vertexShader:`
      ${frameGLSL(L)}
      uniform float clock;
      attribute vec4 params,aux;
      varying vec4 info,bounds;
      varying vec3 tint,V,N;
      varying vec2 uvLocal,hit;
      void main(){
        if(instanceMatrix[3].w==0.){gl_Position=vec4(2.,2.,2.,1.);return;}
        info=params; bounds=aux; tint=instanceColor; uvLocal=uv*2.-1.;
        vec3 p=position;
        #ifndef RUNOFF
          float t=clamp((clock-params.z)/(params.y>1.5?.56:.22),0.,1.);
          p.xz*=1.-.86*pow(1.-t,3.);
        #endif
        vec4 local=instanceMatrix*vec4(p,1.);
        hit=local.xz;
        local.x+=frameOffset(local.xyz);
        vec4 mv=modelViewMatrix*local;
        V=-mv.xyz;
        N=normalMatrix*mat3(instanceMatrix)*normal;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader:`
      varying vec4 info,bounds;
      varying vec3 tint,V,N;
      varying vec2 uvLocal,hit;
      float hash(vec2 p){
        vec3 q=fract(p.xyx*vec3(.1031,.11369,.13787));
        q+=dot(q,q.yzx+19.19);
        return fract((q.x+q.y)*q.z);
      }
      float noise(vec2 p){
        vec2 a=floor(p),f=fract(p);
        f=f*f*(3.-2.*f);
        return mix(mix(hash(a),hash(a+vec2(1,0)),f.x),
          mix(hash(a+vec2(0,1)),hash(a+1.),f.x),f.y);
      }
      float splat(vec2 uv,float seed){
        // Displace the whole field before sampling its folded edge.
        vec2 q=uv+(.21*vec2(noise(uv*2.3+seed),noise(uv*2.7-seed))-.105);
        float a=atan(q.y,q.x+.00001);
        float lobes=3.+floor(mod(seed*3.,3.));
        float fold=.5+.5*sin(a*lobes+seed+1.8*noise(q*3.+seed));
        float streak=pow(fold,6.)*(.12+.22*noise(q*4.1-seed));
        float edge=.365+.16*fold+streak+.115*noise(q*7.+seed)+.039*noise(q*19.);
        float field=length(q)-min(.88,edge);
        // Sparse disconnected beads, different spacing on each spill.
        vec2 cell=uv*6.+seed;
        float id=hash(floor(cell)+seed);
        float bead=length(fract(cell)-.5)*.16667-.014-.029*id;
        if(id>.89 && dot(uv,uv)<.88)field=min(field,bead);
        return field;
      }
      void main(){
        vec2 uv=uvLocal;
        float seed=info.x, kind=info.y;
        #ifdef RUNOFF
          float along=mix(bounds.x,bounds.y,uv.y*.5+.5);
          float axis=.19*sin(19.*along+seed)+.08*cos(43.*along-seed);
          float edge=abs(uv.x-axis)-.53-.14*noise(vec2(along*26.,seed));
        #else
          if(hit.x<bounds.x || hit.x>bounds.y || -hit.y<bounds.z || -hit.y>bounds.w)discard;
          float edge=splat(uv,seed);
        #endif
        float aa=clamp(fwidth(edge),.006,.065);
        float coverage=1.-smoothstep(-aa,.0,edge);
        if(coverage<.01)discard;
        float rim=1.-smoothstep(.0,.066,-edge);
        vec3 eye=normalize(V), n=normalize(N);
        if(!gl_FrontFacing)n=-n;
        vec3 sun=mat3(viewMatrix)*normalize(vec3(-.45,.85,.35));
        vec3 reflected=reflect(-eye,n);
        float fres=pow(1.-clamp(dot(eye,n),0.,1.),3.);
        float spec=pow(max(0.,dot(sun,reflected)),82.);
        float sky=clamp(dot(reflected,mat3(viewMatrix)*vec3(0.,1.,0.)),0.,1.);
        vec3 sheen=mix(vec3(.37,.68,1.),vec3(.92,.98,1.),sky);
        float mineral=noise(hit*154.);
        vec3 c;
        float alpha;
        if(kind<.5){
          c=tint*(.92+.07*mineral-.26*rim)+sheen*(.08+.24*fres)*(1.-rim);
          alpha=.97;
        }else if(kind<1.5){
          c=vec3(.19,.18,.17)*(.87+.19*mineral)+sheen*(.16+.72*fres+.18*rim);
          alpha=.59+.24*fres+.1*rim;
        }else{
          float bubbles=noise(hit*85.+seed);
          float collar=smoothstep(-.16,-.032,edge+.096*(bubbles-.5));
          c=mix(vec3(.115,.029,.006)+sheen*(.045+.16*fres),
            vec3(1.,.951,.81)*(.82+.24*bubbles),collar);
          alpha=mix(.89,.99,collar);
        }
        // Local streak of courtyard sky in the wet rim.
        float window=1.-smoothstep(.02,.08,abs(reflected.x+.27+.08*mineral));
        c+=sheen*window*(.09+.18*fres)*smoothstep(.02,.44,reflected.y);
        vec2 seam=abs(fract(hit/.45)-.5);
        if(bounds.y<0.)c*=1.-.24*smoothstep(.481,.5,max(seam.x,seam.y));
        c+=vec3(1.,.98,.92)*(1.45*spec+.12*rim*fres);
        gl_FragColor=vec4(c,coverage*alpha);
        #include <colorspace_fragment>
      }`,
  });
}

export function liquidView(court,s,instances){
  const {L,fx}=s, clock={value:0};
  const plane=()=>new T.PlaneGeometry(2,2).rotateX(-Math.PI/2);
  const films=instances(court,plane(),material(L,clock),fx.marks.length+fx.trails.length,'Wet spills and tracks',2);
  const streams=instances(court,plane(),material(L,clock,true),fx.flows.length*3,'Stair rivulets',3);
  const {m}=films, p=new T.Vector3();
  const down=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-Math.PI/2);
  const layers=[fx.marks,fx.trails];
  m.instanceMatrix.array.fill(0);
  // Slot identity is independent of how many earlier marks have been
  // washed away. Never compact or sort by view distance or age.
  function syncFilms(){
    let start=m.instanceMatrix.count,end=0,count=0;
    for(const list of layers)for(const a of list){
      if(a.active)count=a.slot+1;
      if(!a.dirty)continue;
      start=Math.min(start,a.slot);end=a.slot+1;a.dirty=false;
      if(!a.active){
        m.instanceMatrix.array.fill(0,a.slot*16,(a.slot+1)*16);
        continue;
      }
      const g=a.g, zone=g===L.deck?L.pit:L.stairs;
      m.count=a.slot;
      films.put(a.p,null,a.r,1,a.rz,a.color,a.seed,a.kind,a.birth,0,
        g.id>=0?L.rails[0]+.028:zone.min,g.id>=0?L.rails[1]-.028:zone.max,g.near,g.far);
    }
    m.count=count;films.finish(start,end);
  }
  function runoff(a){
    const d=-a.p.z, lip=a.g.far, y=a.g.y+lift(a.slot);
    // Draw the receding tail on the previous tread until it clears the
    // riser. Its texture stays anchored even as the leading edge moves.
    if(a.tail>0 && a.age<.2){
      const tail=a.tail*clamp(1-a.age/.1);
      if(tail>.001){
        p.set(a.p.x,y+rise,-d+tail/2);
        streams.put(p,null,a.r,1,tail/2,a.color,a.seed,a.kind,0,0,d-tail,d);
      }
      const h=rise*clamp((.2-a.age)/.1);
      p.set(a.p.x,y+h/2,-d-lift(a.slot));
      streams.put(p,down,a.r,1,h/2,a.color,a.seed,a.kind,0,0,d+rise-h,d+rise);
    }
    if(a.g.id<0)return;
    const length=Math.min(lip-d,a.speed*a.age);
    if(length>.001){
      p.set(a.p.x,y,-d-length/2);
      streams.put(p,null,a.r,1,length/2,a.color,a.seed,a.kind,0,0,d,d+length);
    }
    const t=clamp((a.age-(lip-d)/a.speed)/a.hang);
    if(t>0){
      const h=rise*t*t;
      p.set(a.p.x,y-h/2,-lip-lift(a.slot));
      streams.put(p,down,a.r,1,h/2,a.color,a.seed,a.kind,0,0,lip,lip+h);
    }
  }
  return ()=>{
    clock.value=s.clock-s.lag;syncFilms();
    streams.m.count=0;
    for(const a of fx.flows)if(a.active)runoff(a);
    streams.finish();
  };
}
