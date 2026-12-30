import * as T from 'three';
import { vertexSpace, fragmentSpace } from './portals.js';
import { sheenField } from './water.js';

// Open blown glass. Highlight the rolled lip, not a solid surface over
// the mouth. All submerged parts use the same per-eye clip as the fish.
const glassVertex=vertexSpace+`
  varying vec3 n,p;
  void main(){
    n=mat3(stage*modelMatrix)*normal;
    p=position;
    projectPoint(position);
  }`;
const glassFragment=fragmentSpace+`
  varying vec3 n,p;
  uniform float gold;
  void main(){
    aperture(1.);
    vec3 V=normalize(eyeP-localP),N=normalize(n);
    float rim=pow(max(0.,1.-abs(dot(N,V))),2.6);
    vec3 R=reflect(-V,N);
    float gleam=pow(max(0.,dot(R,normalize(vec3(-.4,.81,.4)))),34.);
    float strip=pow(max(0.,1.-abs(R.x+.42*R.y-.17)),32.);
    float edge=smoothstep(.62,.72,p.y)+1.-smoothstep(-.82,-.72,p.y);
    vec3 tint=mix(vec3(.15,.86,1.),vec3(1.,.72,.22),gold);
    vec3 c=mix(tint,vec3(1.),.2+.51*rim)+gleam+.47*strip;
    gl_FragColor=vec4(c,min(.96,.055+.86*rim+.27*edge+.41*strip+gleam));
  }`;

// Dynamic centreline with a fixed cross-section. The rope texture follows
// its length as line is paid out. No per-frame geometry allocations.
function rope(root,shared){
  const rows=36,cols=8;
  const invite={value:new T.Vector4()};
  const geo=new T.PlaneGeometry(1,1,cols,rows);
  const mesh=new T.Mesh(geo,new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:{...shared,invite},
    vertexShader:vertexSpace+`
      varying vec2 st;
      void main(){st=uv;projectPoint(position);}`,
    fragmentShader:fragmentSpace+`
      varying vec2 st;
      uniform vec4 invite;
      uniform float time;
      void main(){
        aperture(1.);
        float braid=.5+.5*cos(18.85*st.x+st.y*157.);
        float light=.74+.23*sin(st.x*6.283);
        vec3 c=mix(vec3(.54,.27,.105),vec3(1.,.88,.59),smoothstep(.02,.52,braid));
        // Turquoise whipping marks the line moving through the hands.
        float wrap=abs(fract(st.y/.15)-.5);
        c=mix(c,vec3(.08,.76,.72),1.-smoothstep(.038,.068,wrap));
        float d=distance(localP,invite.xyz);
        float band=invite.w*(1.-smoothstep(.036,.048,d));
        vec3 cue=mix(vec3(.1,1.,1.),vec3(1.,.76,.19),smoothstep(.023,.03,d));
        gl_FragColor=vec4(mix(c*light,cue*(.9+.24*sin(time*6.)),band),1.);
      }`,
  }));
  mesh.frustumCulled=false;root.add(mesh);
  const axis=new T.Vector3(),a=new T.Vector3(),b=new T.Vector3(),p=new T.Vector3();
  const forward=new T.Vector3(0,0,1),up=new T.Vector3(0,1,0);
  const previous=Array.from({length:4},()=>new T.Vector3());
  let count=0,tension=false;
  const radial=Array.from({length:cols+1},(_,i)=>[Math.cos(2*Math.PI*i/cols),Math.sin(2*Math.PI*i/cols)]);
  return c=>{
    const points=c.path;
    invite.value.set(c.offer.x,c.offer.y,c.offer.z,c.showOffer?1:0);
    if(count===c.count&&tension===c.held&&points.every((v,i)=>previous[i].equals(v)))return;
    count=c.count;tension=c.held;
    for(let i=0;i<count;i++)previous[i].copy(points[i]);
    const {position,uv}=geo.attributes;
    // Spend a fixed number of rings per span, including the exact grip
    // positions. Parallel transport avoids a twist when wrists cross.
    const rings=rows/(count-1);
    let distance=0,k=0;
    for(let span=1;span<count;span++){
      const from=points[span-1],to=points[span];
      const length=axis.subVectors(to,from).length();
      if(length<.0001)axis.copy(up);else axis.normalize();
      if(span===1)a.crossVectors(axis,Math.abs(axis.z)<.92?forward:up);
      else a.addScaledVector(axis,-axis.dot(a));
      if(a.lengthSq()<.0001)a.crossVectors(axis,Math.abs(axis.z)<.92?forward:up);
      a.normalize();b.crossVectors(axis,a);
      const slack=Math.min(length*.16,(c.held?.009:.043)/(1+length*3));
      for(let i=span===1?0:1;i<=rings;i++){
        const t=i/rings,bow=slack*Math.sin(Math.PI*t);
        p.lerpVectors(from,to,t);p.x+=c.sign*bow;p.y-=bow;
        for(const [u,v] of radial){
          const r=.008;
          position.setXYZ(k,p.x+r*(u*a.x+v*b.x),p.y+r*(u*a.y+v*b.y),p.z+r*(u*a.z+v*b.z));
          uv.setY(k++,distance+t*length);
        }
      }
      distance+=length;
    }
    position.needsUpdate=uv.needsUpdate=true;
  };
}

function grip(root,shared){
  const knot=new T.Group();
  // Catch a thin strip of sky on the polished handle as it swings.
  const finish=(tint,shine)=>new T.ShaderMaterial({
    uniforms:{...shared,tint:{value:tint},shine:{value:shine}},
    vertexShader:glassVertex,
    fragmentShader:fragmentSpace+`
      varying vec3 n;
      uniform vec3 tint;
      uniform float shine;
      void main(){
        vec3 N=normalize(n),V=normalize(eyeP-localP);
        vec3 L=normalize(vec3(-.38,.87,.45));
        float sun=pow(max(0.,dot(reflect(-V,N),L)),24.);
        float sky=pow(max(0.,1.-abs(dot(N,V))),3.);
        vec3 c=tint*(.59+.38*dot(N,L))+.24*sky+shine*sun;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const metal=new T.Color(1.,.72,.24),rubber=new T.Color();
  const brass=finish(metal,.96),band=finish(rubber,.36);
  const body=new T.Mesh(new T.CapsuleGeometry(.022,.064,5,14),band);
  body.rotation.z=Math.PI/2;knot.add(body);
  for(const side of [-1,1]){
    const cap=new T.Mesh(new T.TorusGeometry(.022,.006,6,20),brass);
    cap.rotation.y=Math.PI/2;cap.position.x=side*.032;
    knot.add(cap);
  }
  const loop=new T.Mesh(new T.TorusGeometry(.046,.006,7,26),brass);
  loop.scale.y=.86;loop.position.y=-.028;knot.add(loop);
  root.add(knot);
  const cord=rope(root,shared);
  return (b,h)=>{
    knot.position.copy(h.p);
    // Draw attention back to the handles after a mid-dip release.
    const resume=!b.grips&&b.depth>.08&&!b.carrier;
    const pulse=resume?.5+.5*Math.sin(shared.time.value*5):0;
    knot.scale.setScalar(1+.12*pulse);
    rubber.setHex(h.held?0xffc052:h.near?0xf2ffdd:0x31e9ed,T.LinearSRGBColorSpace);
    if(resume)rubber.lerp(metal,pulse);
    const below=h.path[h.count-2];
    knot.rotation.z=.35*Math.atan2(h.p.x-below.x,Math.max(.08,h.p.y-below.y));
    cord(h);
  };
}

// A pair of moving chevrons changes into an open hand for the transfer.
function cue(root,shared){
  const gesture={value:0};
  const mark=new T.Mesh(new T.PlaneGeometry(1,1),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:{...shared,gesture},
    vertexShader:`varying vec2 q;
      void main(){
        q=position.xy;
        vec4 p=modelViewMatrix[3];
        p.xy+=q*length(modelViewMatrix[0].xyz);
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      varying vec2 q;
      uniform float gesture,time;
      float finger(vec2 p,float h){
        p.y-=clamp(p.y,0.,h);
        return length(p)-.043;
      }
      void main(){
        vec2 p=q-vec2(0.,.054*sin(time*5.));
        float d;
        if(gesture>1.5){
          d=length((p+vec2(.0,.104))*vec2(1.,.95))-.202;
          d=min(d,finger(p+vec2(.146,.048),.256));
          d=min(d,finger(p+vec2(.047,.05),.343));
          d=min(d,finger(p-vec2(.052,-.047),.313));
          d=min(d,finger(p-vec2(.15,-.06),.235));
          d=min(d,finger(mat2(.77,.64,-.64,.77)*(p+vec2(.17,.164)),.204));
        }else{
          float y=p.y*gesture+.67*abs(p.x);
          d=max(abs(abs(y-.07)-.113)-.048,abs(p.x)-.31);
        }
        float a=1.-smoothstep(.0,.023,d);
        vec3 c=gesture<0.?vec3(.28,1.,1.):vec3(1.,.82,.24);
        gl_FragColor=vec4(mix(vec3(.02,.19,.29),c,a),1.-smoothstep(.024,.05,d));
      }`,
  }));
  mark.renderOrder=7;root.add(mark);
  return b=>{
    // At the bottom, stop asking for more downward travel.
    mark.visible=b.stage!=='palm'&&b.stage!=='boarding'&&
      (b.stage!=='lowering'||b.depth<.96);
    gesture.value=b.stage==='raised'?2:b.stage==='full'?1:-1;
    mark.position.lerpVectors(b.handles[0].p,b.handles[1].p,.5);
    mark.position.y+=.093;
    mark.scale.setScalar(.095);
  };
}

export function glassBowl(root,shared){
  const rig=new T.Group(),cup=new T.Group(),gold={value:0};
  root.add(rig);rig.add(cup);
  const profile=[[.01,-.79],[.53,-.79],[.69,-.72],[.84,-.58],[.96,-.36],
    [1,-.12],[.99,.13],[.94,.37],[.84,.61],[.84,.67],[.89,.7],[.89,.75],
    [.85,.78],[.8,.74],[.8,.63]];
  const shell=new T.Mesh(new T.LatheGeometry(profile.map(([x,y])=>new T.Vector2(x,y)),56),
    new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,
      uniforms:{...shared,gold},vertexShader:glassVertex,fragmentShader:glassFragment}));
  shell.material.forceSinglePass=true;shell.renderOrder=5;cup.add(shell);
  const trim=new T.ShaderMaterial({
    uniforms:{...shared,gold},vertexShader:glassVertex,
    fragmentShader:fragmentSpace+`
      uniform float gold;
      varying vec3 n;
      void main(){
        aperture(1.);
        vec3 N=normalize(n);
        float light=.68+.29*N.y-.14*N.x;
        vec3 c=mix(vec3(.97,.57,.13),vec3(1.,.86,.29),gold);
        gl_FragColor=vec4(c*light+pow(max(0.,N.y),14.)*.55,1.);
      }`,
  });
  for(const [radius,y,w] of [[.85,.632,.035],[.58,-.77,.045]]){
    const rail=new T.Mesh(new T.TorusGeometry(radius,w,8,52),trim);
    rail.rotation.x=Math.PI/2;rail.position.y=y;cup.add(rail);
  }
  const water=new T.Mesh(new T.CircleGeometry(1,40),new T.ShaderMaterial({
    transparent:true,depthWrite:false,uniforms:shared,
    vertexShader:vertexSpace+`varying vec2 q;
      void main(){q=position.xy;projectPoint(position);}`,
    fragmentShader:fragmentSpace+sheenField+`
      varying vec2 q;
      void main(){
        aperture(1.);
        float edge=smoothstep(.84,1.,length(q));
        vec3 shine=sheen(2.3);
        gl_FragColor=vec4(.15+shine.y+edge,.92,1.,min(.81,.16+.33*shine.y+.41*edge));
      }`,
  }));
  water.rotation.x=-Math.PI/2;water.renderOrder=4;cup.add(water);
  const grips=[grip(rig,shared),grip(rig,shared)],hint=cue(rig,shared);
  return ({state})=>{
    const b=state.bowl;
    rig.visible=b.visible;
    shared.touch.value.set(b.p.x,b.p.z,b.r,b.visible&&b.depth>.76?1:0);
    if(!rig.visible)return;
    cup.position.copy(b.p);cup.scale.setScalar(b.r);
    cup.rotation.z=b.tilt;
    water.rotation.set(-Math.PI/2,0,b.slosh-b.tilt,'ZXY');
    gold.value=b.cargo===null?0:1;
    water.visible=b.fill>.02&&b.depth<.98;
    water.position.y=-.65+b.fill*1.05;
    water.scale.setScalar(.79+.12*Math.sin(Math.PI*b.fill*.61));
    for(let i=0;i<2;i++)grips[i](b,b.handles[i]);
    hint(b);
  };
}
