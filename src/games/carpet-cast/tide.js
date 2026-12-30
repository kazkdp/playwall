import * as T from 'three';
import { sculpt, tau, tint } from './geometry.js';
import { ease, clear } from './placement.js';
import { lightField } from './water.js';

// A broad curtain rolls over the sill into a single advancing sheet.
// Bake clearance across both grids on a scan, so a chair cuts a local
// gap instead of collapsing an entire row to a thin stream.
function spill(root,shared){
  const g=sculpt(),age={value:0};
  const rows=28,cols=40;
  for(let i=0;i<2;i++)g.patch(rows,cols,(t,u)=>[0,0,0,0xffffff,u*2-1,t,i]);
  const sheet=new T.Mesh(g.finish(),new T.ShaderMaterial({
    transparent:true,side:T.DoubleSide,depthWrite:false,uniforms:{...shared,age},
    vertexShader:`
      attribute vec2 joint;
      varying vec4 run;
      varying vec2 surface;
      uniform float age;
      void main(){
        run=vec4(uv,joint);
        vec3 p=position;
        surface=p.xz;
        float wave=sin(13.*uv.x+8.*uv.y-age*8.)*.007;
        if(joint.x<.5)p.z+=wave*(1.-uv.y);
        else p.y+=wave*uv.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:lightField+`
      varying vec4 run;
      varying vec2 surface;
      uniform float age;
      void main(){
        bool fall=run.z<.5;
        float t=run.y;
        float when=fall?.22+.62*t:.84+.81*t+.18*abs(run.x);
        float u=age-when;
        if(u<-.12||run.w<.8)discard;
        vec2 q=fall?vec2(run.x*.86,t*.53):surface*.79;
        vec3 w=texture2D(water,q-vec2(.04,.62)*age).rgb;
        vec2 flow=fall?vec2(1.9,.46):vec2(1.,1.62);
        vec3 wave=texture2D(water,q*flow+w.gb*.092-vec2(-.036,.39)*age).rgb;
        float edge=abs(run.x)+.13*(w.g-.5)+.062*(wave.g-.5);
        float front=u*2.1+.15*(w.b-.5)-.10*edge*edge;
        float d=min(.98-edge,front);
        if(!fall)d=min(d,1.-t+.1*(wave.b-.5));
        if(d<0.)discard;
        float fade=(1.-smoothstep(.93,1.46,u))*(1.-smoothstep(2.58,2.85,age));
        float crash=fall?smoothstep(.76,1.,t):1.-smoothstep(.0,.23,t);
        float froth=1.-smoothstep(.01,.115+.08*w.r,d);
        froth+=crash*(.49+.76*wave.r+.45*w.g);
        float glint=smoothstep(.57,.88,wave.g+.16*w.r);
        vec3 c=mix(vec3(.015,.19,.46),vec3(.03,.82,.88),w.g*.74+wave.b*.34);
        c+=vec3(.42,.51,.47)*glint+vec3(.05,.12,.16)*w.r;
        c=mix(c,vec3(.87,1.,1.),min(1.,froth));
        float alpha=smoothstep(0.,.036,d)*fade*min(.99,.67+.2*w.b+.29*froth);
        gl_FragColor=vec4(c,alpha);
      }`
  }));
  sheet.material.forceSinglePass=true;
  sheet.frustumCulled=false;sheet.renderOrder=3;root.add(sheet);
  let layout,scan;
  return (s,state)=>{
    age.value=state.elapsed;
    sheet.visible=state.phase==='spill'&&state.elapsed>.2;
    if(!sheet.visible||layout===state.pools&&scan===s)return;
    layout=state.pools;scan=s;
    const {position,joint}=sheet.geometry.attributes;
    const lip=Math.min(.86,s.width*.48),foot=.19;
    let left=-lip,right=lip,end=foot;
    for(const p of [state.opening,...layout]){
      left=Math.min(left,p.x-p.r);right=Math.max(right,p.x+p.r);
      end=Math.max(end,p.z+p.r*.52);
    }
    let k=0;
    for(const fall of [true,false])for(let j=0;j<=rows;j++){
      const t=j/rows,spread=ease(t*2.5);
      for(let l=0;l<=cols;l++){
        const u=2*l/cols-1;
        let x,y,z;
        if(fall){
          x=lip*(1+.13*t)*u;
          y=-s.height*.445+(s.floor+.021+s.height*.445)*t*t;
          z=s.glass+.012+(foot-s.glass-.012)*t+.064*Math.sin(Math.PI*t)*(1-u*u);
        }else{
          x=lip*1.13*u*(1-spread)+(left+(right-left)*l/cols)*spread;
          y=s.floor+.021;
          z=foot+(end-foot)*t;
        }
        position.setXYZ(k,x,y,z);
        joint.setY(k++,clear(s,x,y,z,.027,!fall)?1:0);
      }
    }
    position.needsUpdate=joint.needsUpdate=true;
  };
}

// Tide pools sit just above the carpet. Sand, basalt, starfish and the
// plants use a single indexed mesh, independent of the deep stencil.
function shelf(){
  const g=sculpt();
  for(let i=0;i<21;i++){
    const a=tau*i/21,w=.143+.034*Math.sin(3*a+1.3);
    const r=.843+.018*Math.cos(a*7),h=.161+.095*Math.cos(a*3.5)**2;
    g.patch(5,8,(u,v)=>{
      const b=tau*v,belt=Math.sin(Math.PI*u)**.46;
      const d=r+w*Math.cos(b)*belt,side=.164*Math.sin(b)*belt;
      const c=tint(0x17294a,i%3?0x78939b:0xb3b7aa,u*u);
      return [d*Math.cos(a)+side*Math.sin(a),.006+h*(1-Math.cos(u*Math.PI)),
        d*Math.sin(a)-side*Math.cos(a),c,u,v,1];
    },true);
    if(i%4===0)for(let j=-1;j<=1;j++){
      const b=a+j*.081;
      g.patch(5,2,(u,v)=>{
        const d=.74-.09*u+.046*Math.sin(6*u+i);
        const side=(v-.5)*.074*(1-u*u)+j*.095*u;
        return [d*Math.cos(b)+side*Math.sin(b),.14+u*(.39-.11*j*j),
          d*Math.sin(b)-side*Math.cos(b),tint(0x125976,0x89f489,u),u,v,2];
      });
    }
    if(i%3===1)g.oval(.666*Math.cos(a),.061,.666*Math.sin(a),.074,.06,.064,0xffc68c,2,4,6);
  }
  g.patch(1,56,(u,v)=>[u*.89*Math.cos(tau*v),.01,u*.89*Math.sin(tau*v),0xffffff],true);
  for(let i=0;i<5;i++){
    const a=i*tau/5+.5;
    g.patch(4,4,(u,v)=>{
      const d=.145*u,w=.106*(v-.5)*(1-u*u);
      return [-.41+d*Math.sin(a)+w*Math.cos(a),.016+.05*(1-u)*Math.sin(Math.PI*v),
        .346+d*Math.cos(a)-w*Math.sin(a),tint(0xff4b32,0xffbc6f,u),u,v,2];
    });
  }
  return g.finish();
}

export function tide(root,shared){
  const wash=spill(root,shared),rocks=shelf(),disc=new T.CircleGeometry(.86,56);
  const pools=Array.from({length:3},(_,i)=>{
    const group=new T.Group(),shadow={value:new T.Vector2()};
    const geo=new T.Mesh(rocks,new T.ShaderMaterial({
      side:T.DoubleSide,vertexColors:true,uniforms:{...shared,shadow},
      vertexShader:`
        varying vec3 p,n,c;
        varying float part;
        attribute vec2 joint;
        void main(){
          p=position;n=normal;c=color;part=joint.x;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
        }`,
      fragmentShader:lightField+`
        varying vec3 p,n,c;
        varying float part;
        uniform vec2 shadow;
        void main(){
          vec3 l=lightAt(p*.67);
          float grit=texture2D(water,p.xz*1.99).a;
          vec3 col=c;
          if(part<.5){
            float d=length(p.xz);
            col=mix(vec3(.28,.92,.76),vec3(.005,.18,.32),smoothstep(.12,.77,d+.15*l.y));
            col+=vec3(.3,.52,.45)*l.x+.061*grit;
            col*=.49+.51*smoothstep(.02,.31,length(p.xz-shadow));
          }else{
            float sun=abs(dot(normalize(n),vec3(-.43,.81,.36)));
            col*=.42+.73*sun+.15*grit;
            col+=vec3(.02,.24,.24)*l.x*(1.-smoothstep(.2,.33,p.y));
            col+=vec3(.24,.35,.36)*pow(sun,18.);
          }
          gl_FragColor=vec4(col,1.);
          #include <colorspace_fragment>
        }`
    }));
    const water=new T.Mesh(disc,new T.ShaderMaterial({
      transparent:true,depthWrite:false,uniforms:shared,
      vertexShader:`varying vec2 q;
        void main(){q=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader:lightField+`
        varying vec2 q;
        void main(){
          vec3 w=texture2D(water,q*.48+time*vec2(.021,-.06)).rgb;
          float d=length(q)+w.g*.071;
          float foam=smoothstep(.705,.77,d)*(.46+.61*w.r);
          float ripple=pow(.5+.5*sin(41.*d+time*3.),9.);
          gl_FragColor=vec4(.29+foam+.53*w.r,.96,1.,.067+.22*w.r+.12*ripple+foam);
        }`
    }));
    water.position.y=.238;water.rotation.x=-Math.PI/2;
    group.add(geo,water);root.add(group);
    group.rotation.y=i*2.4;
    return {group,shadow};
  });
  return (scene,state,fish)=>{
    wash(scene,state);
    for(let i=0;i<3;i++){
      const {group,shadow}=pools[i],p=state.pools[i];
      group.visible=!!p&&p.fill>.001;
      if(!group.visible)continue;
      group.position.copy(p);group.scale.setScalar(p.r*p.fill);
      const f=fish.find(f=>f.pool===p&&f.state==='pool');
      if(!f)shadow.value.set(3,3);
      else shadow.value.set(f.p.x-p.x,f.p.z-p.z).multiplyScalar(1/(p.r*p.fill))
        .rotateAround(origin,group.rotation.y);
    }
  };
}
const origin=new T.Vector2();
