// Replacement parts are rigid meshes, with their pivots in the geometry.
// All dynamic transforms and colour are applied by the same instanced draws.
import {
  AssetManager, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler,
  Float32BufferAttribute, Group, InstancedBufferAttribute, InstancedMesh,
  Matrix4, Quaternion, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { TubeGeometry, BoxGeometry, CatmullRomCurve3 } from 'three';
import harvestUrl from './art/harvest.glb?url';
import { HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';

const {sin,cos,PI}=Math;
const tau=2*PI;
export function sculpt() {
  const xyz=[],rgb=[],uv=[],faces=[];
  const paint=new Color();
  function point(x,y,z,hex,u,v,k=1) {
    xyz.push(x,y,z);uv.push(u,v);
    paint.setHex(hex).multiplyScalar(k);
    rgb.push(paint.r,paint.g,paint.b);
  }
  function surface(cols,rows,fn) {
    const off=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      fn(i/cols,j/rows,point);
      const p=off+j*(cols+1)+i;
      if(i && j) faces.push(p-cols-2,p-cols-1,p,p-cols-2,p,p-1);
    }
  }
  function oval(x,y,z,a,b,c,hex,tilt=0,steps=10) {
    surface(steps,Math.max(4,Math.floor(steps*.6)),(u,v,add)=>{
      const r=sin(PI*v),dy=-cos(PI*v),dx=r*cos(tau*u),dz=r*sin(tau*u);
      add(x+a*dx,y+b*dy+tilt*dz,z+c*dz,hex,u,v,.84+.23*dy+.1*dz);
    });
  }
  function append(geo,hex) {
    const off=xyz.length/3;
    const {position:p,normal:n}=geo.attributes;
    for(let i=0;i<p.count;i++) point(p.getX(i),p.getY(i),p.getZ(i),hex,0,0,
      .85+.2*n.getY(i)+.11*n.getZ(i)-.08*n.getX(i));
    for(const i of geo.index.array) faces.push(i+off);
    geo.dispose();
  }
  function box(x,y,z,a,b,c,hex,angle=0) {
    append(new BoxGeometry(a,b,c).rotateX(angle).translate(x,y,z),hex);
  }
  function twig(points,r,hex) {
    const path=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
    append(new TubeGeometry(path,points.length*3,r,6,false),hex);
  }
  function geometry() {
    const g=new BufferGeometry();
    g.setAttribute('position',new Float32BufferAttribute(xyz,3));
    g.setAttribute('color',new Float32BufferAttribute(rgb,3));
    g.setAttribute('uv',new Float32BufferAttribute(uv,2));
    g.setIndex(faces);
    g.computeVertexNormals();
    return g;
  }
  return {surface,oval,box,twig,geometry,count:()=>xyz.length/3};
}

export function harvestArt(parent,magic) {
  const group=new Group(), batches=new Map();
  group.name='Woodland harvest';
  parent.add(group);
  let assets,timer,loading,disposed=false,ready=true;
  const pose=new Matrix4(), scale=new Vector3(), tint=new Color();
  const angle=new Euler(), spin=new Quaternion();
  function batch(name,geo,capacity=1,options={}) {
    const {glass=false,water=false,nectar=false,pool=false,bark=null}=options;
    const data=new InstancedBufferAttribute(new Float32Array(capacity),1).setUsage(DynamicDrawUsage);
    geo.setAttribute('amount',data);
    const defines=options.garden ? {ROOT_GARDEN:1} : options.stock ? {STOCK:1}
      : glass ? {GLASS:1} : water ? {LIQUID:1} : pool ? {POOL:1} : nectar ? {NECTAR:1}
      : bark ? {BARK:1} : options.petal ? {PETAL:1} : {};
    if(magic.grotto.value) defines.GROTTO=1;
    const material=new ShaderMaterial({
      uniforms:{...magic,atlas:{value:bark}},vertexColors:true,side:DoubleSide,
      transparent:glass,depthWrite:!glass,forceSinglePass:true,
      defines,
      vertexShader:`
        ${HOME_VERTEX}
        attribute float amount;
        #ifdef ROOT_GARDEN
          attribute vec4 bud;
          uniform float season;
        #endif
        #ifdef PETAL
          varying vec2 petalUV;
        #endif
        varying vec3 local,paint,n,eye;
        varying vec2 st;
        varying float value;
        #ifdef HEART
          varying vec3 heartPoint;
        #endif
        void main() {
          value=amount;
          st=uv;
          vec3 v=position;
          #ifdef ROOT_GARDEN
            if(bud.w>0.) v=mix(bud.xyz,position,smoothstep(bud.w,bud.w+.17,season));
          #endif
          #ifdef PETAL
            // The artist and fallback petals share the same hinge and
            // dimensions. Keep this independent of the baked atlas UVs.
            float lengthwise=clamp(-v.y/.112,0.,1.);
            petalUV=vec2(v.x/.026,lengthwise);
          #endif
          #ifdef HEART
            heartPoint=position;
          #endif
          #ifdef BLUEBIRD
            // The current atlas has a single rigid courier. Turn the head
            // around the neck, feathering the motion only into the breast.
            float tilt=amount*smoothstep(.021,.036,v.y)*smoothstep(-.008,.009,v.z);
            mat2 yaw=mat2(cos(tilt),-sin(tilt),sin(tilt),cos(tilt));
            v.xz=yaw*(v.xz-vec2(0.,.018))+vec2(0.,.018);
          #endif
          #ifdef POOL
            // Three shallow crests run from the impact point to the bark.
            float front=amount*1.65-uv.y;
            float wake=smoothstep(0.,.13,front)*(1.-smoothstep(.16,1.18,front));
            v.y+=.0032*sin(front*17.)*wake*(1.-uv.y);
          #endif
          #ifdef LIQUID
            // Stretch a spherical segment to the meniscus. The last row
            // closes the top, even when only one dose is in the vial.
            float theta=min(1.,uv.y)*amount;
            float radius=uv.y>1. ? 0. : sin(theta);
            v=vec3(.046*radius*position.x,-.085-.0414*cos(theta),.046*radius*position.z);
          #endif
          local=(instanceMatrix*vec4(v,1.)).xyz;
          #ifdef ATLAS
            // Keep the sun fixed in wall space as the headset turns.
            mat3 m=mat3(instanceMatrix);
            vec3 stretch=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
            vec3 outward=normal;
            #ifdef BLUEBIRD
              outward.xz=yaw*outward.xz;
            #endif
            n=m*(outward/max(stretch,vec3(.0000001)));
            paint=instanceColor;
          #else
            #ifdef ROOT_GARDEN
              n=normal;
            #elif defined(LIQUID)
              n=normalMatrix*mat3(instanceMatrix)*vec3(radius*position.x,-cos(theta)/.9,radius*position.z);
            #else
              n=normalMatrix*mat3(instanceMatrix)*normal;
            #endif
            paint=color*instanceColor;
            #ifdef STOCK
              if(uv.x>1.5) paint=color;
            #endif
          #endif
          eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
          gl_Position=gardenProjection(modelViewMatrix*vec4(local,1.));
        }`,
      fragmentShader:`
        ${HOME_FRAGMENT}
        varying vec3 local,paint,n,eye;
        varying vec2 st;
        varying float value;
        #ifdef HEART
          varying vec3 heartPoint;
        #endif
        #ifdef PETAL
          varying vec2 petalUV;
        #endif
        uniform vec2 wallSize;
        uniform float time;
        uniform sampler2D atlas;
        #if defined(GROTTO) && defined(POOL)
          uniform vec2 outlet;
        #endif
        #ifdef ROOT_GARDEN
          uniform vec3 nectarLight,heartCentre;
        #endif
        void main(){
          if(inHomeView()) discard;
          if(local.z<0.) {
            vec2 hit=mix(eye.xy,local.xy,eye.z/max(.001,eye.z-local.z));
            if(eye.z<=0. || any(greaterThan(abs(hit),wallSize*.5))) discard;
          }
          #if defined(ATLAS) || defined(ROOT_GARDEN)
            vec3 N=normalize(n), V=normalize(eye-local);
          #else
            vec3 N=normalize(n), V=normalize(-toFragment);
          #endif
          if(dot(N,V)<0.) N=-N;
          float edge=1.-max(0.,dot(N,V));
          float sun=max(0.,dot(N,vec3(-.43,.78,.45)));
          vec3 c=paint*(.76+.43*sun)+.04*edge*edge;
          float alpha=1.;
          #ifdef ATLAS
            vec3 albedo=texture2D(atlas,st).rgb;
            #ifndef HEART
              albedo*=paint;
            #endif
            float depth=smoothstep(.55,3.36,-local.z);
            c=albedo*(vec3(.67,.72,.78)+vec3(.84,.76,.62)*sun)+.04*edge*edge;
            c*=mix(vec3(1.),vec3(1.12,.96,.79),depth);
            c=mix(c,vec3(.53,.65,.66),.12*depth);
          #endif
          #ifdef PETAL
            float s=petalUV.x,t=petalUV.y;
            float middle=sin(3.14159*t);
            float rim=smoothstep(.66,.96,abs(s)/max(.23,sqrt(max(0.,middle))));
            float rib=1.-smoothstep(.008,.066+fwidth(s),abs(s));
            float flutes=cos(15.*abs(s)+3.*t);
            #ifdef GROTTO
              flutes*=1.-smoothstep(.12,.39,fwidth(s));
            #endif
            // Rich throat, satin ridges and a sunlit turned edge. The
            // opening wave runs from the hinge to the outer lip once.
            c*=.54+.37*t+.058*flutes*middle;
            c+=vec3(.145,.087,.026)*(rib*.74+rim*.67)*middle;
            float gleam=1.-smoothstep(.02,.27,abs(t-(value*1.6-.3)));
            c+=vec3(.38,.203,.075)*gleam*(.4+rim+.22*flutes);
            c+=vec3(.23,.106,.042)*smoothstep(.76,.99,t);
          #endif
          #ifdef HEART
            // Darken the recess towards the waterline. Warm or coloured
            // light only reaches the wood facing the surface.
            vec3 h=heartPoint;
            float radius=length(h.xz/vec2(.078,.060));
            float inside=1.-smoothstep(.87,1.22,radius);
            float rim=1.-smoothstep(.0,.071,abs(h.y));
            float line=h.x*152.+h.z*79.+1.8*sin(h.y*44.+h.x*63.);
            float folds=sin(line+.68*sin(line*2.3))+sin(2.6*line+.7*sin(h.y*158.));
            c*=vec3(.57,.64,.61)*(.74+.36*smoothstep(-.085,.033,h.y)+.11*folds);
            c*=1.-inside*(.37+.38*rim);
            float bounce=inside*rim*rim;
            c+=paint*(.18+.57*value)*bounce;
            c+=vec3(.063,.04,.012)*rim*max(0.,N.y)*max(0.,folds);
          #endif
          #ifdef ROOT_GARDEN
            vec3 h=local-heartCentre;
            if(st.x<1.5) {
              c*=.22+1.45*texture2D(atlas,vec2(st.x+.046*sin(st.y*8.),st.y*.83)).rgb;
            } else if(st.x<3.5) {
              c*=.53+.94*texture2D(atlas,h.xy*9.+h.z*2.).r;
            } else if(st.x>5.5 && st.y>.46) {
              if(st.x<7.5) {
                vec2 spot=vec2(st.x*9.+.37*floor(st.y*5.),st.y*5.);
                float freckles=1.-smoothstep(.12,.245,length(fract(spot)-.5));
                c=mix(c,vec3(.97,.84,.57),freckles*(1.-smoothstep(.79,.94,st.y)));
              } else {
                float core=1.-smoothstep(.47,.86,st.y);
                c+=paint*(.19+.21*core+.08*sin(1.43*time+st.x*3.));
                c+=vec3(.38,.3,.14)*core*core;
              }
            }
            float scatter=max(0.,1.-length(h*vec3(5.6,9.,6.)));
            c+=nectarLight*(.74+.22*sun)*scatter*scatter;
          #endif
          #ifdef BARK
            c*=.36+texture2D(atlas,st).rgb*1.87;
          #endif
          #ifdef STOCK
            if(st.x<1.5) {
              float glint=pow(max(0.,dot(N,vec3(-.42,.48,.77))),9.);
              c=paint*(1.16+.4*sun)+vec3(.53,.86,.91)*edge*edge+glint*.71;
            }
          #endif
          #ifdef GLASS
            float rim=pow(edge,2.);
            vec3 ray=reflect(-V,N);
            float pane=pow(max(0.,dot(ray,normalize(vec3(-.72,.55,.27)))),15.);
            float key=pow(max(0.,dot(ray,normalize(vec3(.82,.34,.21)))),95.);
            c=vec3(.66,.92,1.)+vec3(.44,.45,.38)*(pane+key);
            alpha=.066+.66*rim+.72*pane+.94*key;
          #endif
          #ifdef LIQUID
            vec2 q=vec2(st.x*21.,st.y*8.-time*.32);
            float seed=fract(sin(dot(floor(q),vec2(12.3,6.8)))*197.43);
            float sparkle=(1.-smoothstep(.03,.088,length(fract(q)-.5)))*step(.71,seed);
            #ifdef GROTTO
              sparkle*=1.-smoothstep(.18,.57,length(fwidth(q)));
            #endif
            float depth=.56+.34*sun+.34*edge+.12*min(1.,st.y);
            c=paint*depth+vec3(.95,.8,.43)*sparkle;
            float meniscus=smoothstep(.95,1.,st.y)*(1.-smoothstep(1.,1.024,st.y));
            c+=vec3(.39,.31,.18)*meniscus+.15*smoothstep(1.,1.02,st.y);
            #ifdef GROTTO
              c+=paint*(.12+.24*meniscus)*smoothstep(.67,1.,st.y);
            #endif
          #endif
          #ifdef POOL
            float front=value*1.65-st.y;
            float wake=smoothstep(0.,.13,front)*(1.-smoothstep(.16,1.18,front));
            float crest=pow(max(0.,sin(front*17.)),4.)*wake;
            vec2 q=st.y*vec2(cos(6.283185*st.x),sin(6.283185*st.x));
            float drift=sin(6.*q.x+time*.61+2.*sin(4.*q.y-time*.34));
            // Warmth below the surface and a broken window reflection
            // above. Let the reflection move with the viewer's eye.
            vec3 eyeRay=normalize(eye-local);
            vec2 flow=q+.025*drift+.046*crest+.18*eyeRay.xz;
            float beam=flow.x+.41*flow.y+.05*sin(12.*flow.y+time*.44);
            float gleam=(1.-smoothstep(.026,.084,abs(beam+.27)))
              *(1.-smoothstep(.06,.49,abs(flow.y+.22)));
            // A broken, bright meniscus and one slowly expanding ripple
            // when the pool is at rest. Yield to the actual impact wave.
            float radius=st.y+.024*drift+.014*sin(14.*q.y-time*.67);
            float lip=1.-smoothstep(.008,.057,abs(radius-.825));
            float phase=fract(.29*time);
            float echo=(1.-smoothstep(.005,.044,abs(radius-.89*phase)))
              *sin(phase*3.14159)*(1.-wake);
            float window=1.-smoothstep(.01,.08,abs(beam-.56));
            float glint=smoothstep(-.24,.83,drift-.39*q.y);
            float light=.88*crest+.41*gleam+.13*window+(.066*echo+.23*lip)*glint;
            c=paint*(.81-.47*st.y+.12*drift+.52*wake);
            float idle=1.-smoothstep(.10,.45,max(max(paint.r,paint.g),paint.b));
            vec3 pearl=mix(vec3(.48,.95,.94),vec3(.75,.61,1.),.5+.5*drift);
            c+=mix(paint,mix(vec3(1.,.94,.72),pearl,idle),.77)*light;
            c+=idle*pearl*(.021+.059*glint)*(.35+lip+echo);
            float swirl=sin(11.*radius-1.24*time+3.*q.x)+sin(9.*q.y+.67*time);
            c+=idle*vec3(.023,.144,.138)*(.37+.63*glint)
              *(1.-smoothstep(.32,.84,radius))*(.47+.25*swirl);
            c+=paint*vec3(.32,.09,.024)*(1.-smoothstep(0.,.82,st.y));
            #ifdef GROTTO
              float breathe=.83+.17*sin(1.37*time);
              c+=vec3(.017,.32,.34)*idle*breathe*(.19+.49*lip+.24*glint+.13*echo);
              // The outgoing thread narrows and bends into the rear rim.
              float along=dot(q,outlet);
              float crossFlow=q.x*outlet.y-q.y*outlet.x+.053*sin(4.6*along-time*3.)*along;
              float flowEdge=1.-smoothstep(.016,.11+fwidth(crossFlow),abs(crossFlow));
              float draw=smoothstep(.02,.23,along)*(1.-smoothstep(.78,.94,along));
              float spark=1.-smoothstep(.0,.23,abs(along-2.24*value));
              c+=flowEdge*draw*(paint*(.45+.57*spark)+vec3(.26,.23,.16)*spark);
            #endif
          #endif
          #ifdef NECTAR
            float wave=sin(35.*st.y-time*6.+1.7*sin(12.57*st.x+time));
            c=paint*(.87+.4*wave+.42*value)+vec3(1.,.77,.33)*
              (.39*pow(max(0.,wave),6.)+.55*smoothstep(.8,1.,st.y));
          #endif
          gl_FragColor=vec4(c,alpha);
          #include <colorspace_fragment>
        }`,
    });
    const mesh=new InstancedMesh(geo,material,capacity);
    mesh.name=name;
    mesh.setColorAt(0,new Color());
    mesh.frustumCulled=false;
    mesh.instanceColor.setUsage(DynamicDrawUsage);
    mesh.instanceMatrix.setUsage(DynamicDrawUsage);
    if(glass) mesh.renderOrder=7;
    mesh.visible=false;
    mesh.count=0;
    group.add(mesh);
    batches.set(name,mesh);
    return (pos,rot,size=1,dye=0xffffff,power=0,frame=null)=>{
      if(mesh.count>=capacity || size===0) return;
      if(Array.isArray(rot)) spin.setFromEuler(angle.set(...rot,'YXZ'));
      else if(rot) spin.copy(rot);
      else spin.identity();
      if(Array.isArray(size)) scale.set(...size);
      else scale.setScalar(size);
      pose.compose(pos,spin,scale);
      if(frame) pose.premultiply(frame);
      mesh.setMatrixAt(mesh.count,pose);
      mesh.setColorAt(mesh.count,tint.set(dye));
      data.setX(mesh.count++,power);
    };
  }
  function finish(){
    for(const mesh of batches.values()){
      mesh.visible=mesh.count>0;
      if(!mesh.visible) continue;
      mesh.instanceMatrix.needsUpdate=true;
      mesh.instanceColor.needsUpdate=true;
      mesh.geometry.attributes.amount.needsUpdate=true;
    }
  }
  // The baked library can be delivered in parts. Validate before replacing
  // any geometry. The SDK owns the source textures until rollback on exit.
  function install(){
    ready=false;
    assets=AssetManager.createGLTFLoadTransaction();
    // Slow downloads can upgrade in place. Never hold up game entry.
    timer=setTimeout(()=>{ready=true;},2700);
    loading=assets.stage(harvestUrl,'woodland-harvest').then(({gltf})=>{
      if(disposed) return;
      const parts=[],identity=new Matrix4();
      gltf.scene.updateMatrixWorld(true);
      gltf.scene.traverse(o=>{
        const mesh=batches.get(o.name);
        if(!o.isMesh || !mesh || !o.material.map || !o.geometry.attributes.uv ||
            !o.geometry.attributes.normal || !o.geometry.index || o.isSkinnedMesh ||
            o.material.transparent || o.matrixWorld.elements.some((v,i)=>Math.abs(v-identity.elements[i])>1e-5)) return;
        parts.push([mesh,o]);
      });
      for(const [mesh,o] of parts) {
        const geo=o.geometry.clone();
        mesh.material.vertexColors=false;
        geo.setAttribute('amount',mesh.geometry.attributes.amount);
        mesh.geometry.dispose();
        mesh.geometry=geo;
        mesh.material.uniforms.atlas.value=o.material.map;
        mesh.material.defines=mesh.material.defines.PETAL ? {ATLAS:1,PETAL:1} : {ATLAS:1};
        if(magic.grotto.value) mesh.material.defines.GROTTO=1;
        if(o.name==='Heart') mesh.material.defines.HEART=1;
        if(o.name==='Courier') mesh.material.defines.BLUEBIRD=1;
        mesh.material.needsUpdate=true;
      }
    }).catch(()=>console.warn('Potion Pour is using the built-in orchard.'))
      .finally(()=>{clearTimeout(timer);ready=true;});
  }
  return {batch,install,finish,baked:name=>!!batches.get(name)?.material.defines.ATLAS,
    get ready(){return ready;},
    begin(){for(const mesh of batches.values()) mesh.count=0;},
    dispose(){
      disposed=true;
      group.removeFromParent();
      for(const mesh of batches.values()){
        mesh.geometry.dispose();mesh.material.dispose();mesh.dispose();
      }
      clearTimeout(timer);
      loading?.then(()=>assets.rollback());
    }};
}
