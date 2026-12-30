import * as T from 'three';
import { far, near } from './layout.js';
import { firstLanding, onLanding, rows } from './film.js';

// The colours of the pool, carried along by a real flow on the graphics chip.
// Every frame each point fetches the colour that was upstream of it a moment
// ago, so nothing ever restarts or repeats. The film still decides where there
// is paint and how deep. This only says what colour the top of it has.
const size=[208,448], drops=6;
// One big turn with smaller ones wandering through it, still at the walls.
// The same sum in the shader and for whatever floats on the pool.
const waves=[[.022,3.4,1.3,.31],[.017,-2.3,4.1,-.23],[.01,6.3,5.2,.43]];
function stream(x,y,t){
  const a=2*x-1,b=2*y-1;
  let sum=.036;
  for(const [k,v,u,w] of waves)sum+=k*Math.sin(v*b+u*a+t*w);
  return (1-a*a)*(1-b*b)*sum;
}
// Metres per second at a place on the landing.
export function current(out,film,x,z){
  const e=.004, u=x/film.width+.5, v=(-z-near)/(far-near), k=film.push/(2*e), t=film.wander;
  out.x=k*(stream(u,v+e,t)-stream(u,v-e,t))/(far-near);
  out.z=-k*(stream(u-e,v,t)-stream(u+e,v,t))/film.width;
  return out;
}
const quad=new T.BufferGeometry();
quad.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));

export function swirl(renderer,film,map){
  if(!renderer?.setRenderTarget)return null;
  const float=renderer.extensions?.has('EXT_color_buffer_float')||renderer.extensions?.has('EXT_color_buffer_half_float');
  const target=()=>new T.WebGLRenderTarget(...size,{type:float?T.HalfFloatType:T.UnsignedByteType,depthBuffer:false,stencilBuffer:false,generateMipmaps:false});
  let from=target(),to=target();
  const uniforms={dye:{value:null},film:{value:map},dt:{value:0},time:{value:0},push:{value:0},
    drop:{value:Array.from({length:drops},()=>new T.Vector4())},ink:{value:Array.from({length:drops},()=>new T.Vector3())}};
  const mat=new T.ShaderMaterial({uniforms,depthTest:false,depthWrite:false,toneMapped:false,
    vertexShader:'varying vec2 p;void main(){p=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}',
    fragmentShader:`
      precision highp float;
      varying vec2 p;
      uniform sampler2D dye,film;uniform float dt,time,push;uniform vec4 drop[${drops}];uniform vec3 ink[${drops}];
      const vec2 metres=vec2(${film.width.toFixed(4)},${(far-near).toFixed(4)}),texels=vec2(${size.map(v=>v.toFixed(1)).join()});
      // As stream() above.
      float stream(vec2 q){
        vec2 a=q*2.-1.;
        float hold=(1.-a.x*a.x)*(1.-a.y*a.y);
        return hold*(.036+${waves.map(([k,v,u,w])=>`${k}*sin(${v.toFixed(2)}*a.y+${u.toFixed(2)}*a.x+${w.toFixed(2)}*time)`).join('+')});
      }
      vec3 fetch(vec2 q){
        // Catmull-Rom in five taps keeps the streaks sharp.
        vec2 s=q*texels,c=floor(s-.5)+.5,f=s-c;
        vec2 w0=f*(-.5+f*(1.-.5*f)),w1=1.+f*f*(-2.5+1.5*f),w2=f*(.5+f*(2.-1.5*f)),w3=f*f*(-.5+.5*f),w=w1+w2;
        vec2 A=(c-1.)/texels,B=(c+w2/w)/texels,C=(c+2.)/texels;
        vec3 m=texture2D(dye,B).rgb,l=texture2D(dye,vec2(A.x,B.y)).rgb,r=texture2D(dye,vec2(C.x,B.y)).rgb,
          d=texture2D(dye,vec2(B.x,A.y)).rgb,u=texture2D(dye,vec2(B.x,C.y)).rgb;
        float wm=w.x*w.y,wl=w0.x*w.y,wr=w3.x*w.y,wd=w.x*w0.y,wu=w.x*w3.y;
        vec3 v=(m*wm+l*wl+r*wr+d*wd+u*wu)/(wm+wl+wr+wd+wu);
        return clamp(v,min(m,min(min(l,r),min(d,u))),max(m,max(max(l,r),max(d,u))));
      }
      void main(){
        vec4 f=texture2D(film,vec2(p.x,(${firstLanding.toFixed(1)}+p.y*${onLanding.toFixed(1)})/${rows.toFixed(1)}));
        const float e=.004;
        vec2 v=vec2(stream(p+vec2(0.,e))-stream(p-vec2(0.,e)),stream(p-vec2(e,0.))-stream(p+vec2(e,0.)))/(2.*e*metres.yx);
        // Thin paint clings to the stone.
        v*=push*smoothstep(.5,2.4,f.a);
        vec3 c=fetch(clamp(p-v*dt/metres,.5/texels,1.-.5/texels));
        vec3 own=f.a>.02?f.rgb/f.a:c;
        // New colour comes in off the last step and wherever the stone has only just got wet.
        float fresh=max(1.-smoothstep(.5,1.2,f.a),(1.-smoothstep(.02,.12,p.y))*min(1.,dt*7.));
        c=mix(c,own,fresh);
        // Stirred paint would end up as mud. Faded colour slowly comes back.
        float grey=dot(c,vec3(.3,.55,.15)),most=max(c.r,max(c.g,c.b)),pale=1.-(most-min(c.r,min(c.g,c.b)))/max(most,.01);
        c=max(vec3(0.),mix(vec3(grey),c,1.+.7*dt*push*smoothstep(.15,.6,pale)));
        for(int i=0;i<${drops};i++)if(drop[i].z>0.){
          vec2 o=(p-drop[i].xy)*metres;
          float a=atan(o.y,o.x),r=drop[i].z*(.8+.16*sin(3.*a+drop[i].w)+.1*sin(7.*a+2.*drop[i].w));
          c=mix(c,ink[i],1.-smoothstep(.82,1.,length(o)/r));
        }
        gl_FragColor=vec4(c,1.);
      }`});
  const scene=new T.Scene(),mesh=new T.Mesh(quad,mat),camera=new T.Camera();
  mesh.frustumCulled=false;scene.add(mesh);scene.matrixWorldAutoUpdate=false;
  let working=true;
  // Runs before the picture is drawn and leaves the renderer as it found it.
  function pass(dt){
    const old=renderer.getRenderTarget(),face=renderer.getActiveCubeFace(),mip=renderer.getActiveMipmapLevel();
    const {enabled}=renderer.xr,{autoClear}=renderer;
    uniforms.dye.value=from.texture;uniforms.dt.value=dt;uniforms.time.value=film.wander;uniforms.push.value=film.push;
    try{
      renderer.xr.enabled=false;renderer.autoClear=false;
      renderer.setRenderTarget(to);renderer.render(scene,camera);
      [from,to]=[to,from];
    }catch(e){
      // The pool keeps the plain colours of the film.
      working=false;console.warn('Drop & Smash pool:',e);
    }finally{
      renderer.xr.enabled=enabled;renderer.autoClear=autoClear;
      renderer.setRenderTarget(old,face,mip);
    }
  }
  pass(0);
  return {
    get texture(){return working?from.texture:null;},
    update(dt,changed){
      const {splats}=film;
      if(!working||!changed&&!film.push&&!splats.length)return;
      for(let i=0;i<drops;i++){
        const a=splats[i];
        if(!a){uniforms.drop.value[i].z=0;continue;}
        uniforms.drop.value[i].set(a.x,a.y,a.r,a.seed);uniforms.ink.value[i].set(a.red,a.green,a.blue);
      }
      splats.length=0;
      pass(dt);
    },
    dispose(){from.dispose();to.dispose();mat.dispose();},
  };
}
