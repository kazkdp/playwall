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
  return {surface,oval,box,twig,geometry};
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
    const material=new ShaderMaterial({
      uniforms:{...magic,atlas:{value:bark}},vertexColors:true,side:DoubleSide,
      transparent:glass,depthWrite:!glass,forceSinglePass:true,
      defines:glass?{GLASS:1}:water?{LIQUID:1}:pool?{POOL:1}:nectar?{NECTAR:1}:bark?{BARK:1}:{},
      vertexShader:`
        ${HOME_VERTEX}
        attribute float amount;
        varying vec3 local,paint,n,eye;
        varying vec2 st;
        varying float value;
        void main() {
          value=amount;
          st=uv;
          vec3 v=position;
          #ifdef POOL
            // Three shallow crests run from the impact point to the bark.
            float front=amount*1.65-uv.y;
            float wake=smoothstep(0.,.13,front)*(1.-smoothstep(.16,1.18,front));
            v.y+=.0032*sin(front*17.)*wake*(1.-uv.y);
          #endif
          #ifdef LIQUID
            // Compress the cap at the fill plane, keeping a real top surface.
            v.y=min(v.y,-.128+.073*amount);
          #endif
          local=(instanceMatrix*vec4(v,1.)).xyz;
          #ifdef ATLAS
            // Keep the sun fixed in wall space as the headset turns.
            mat3 m=mat3(instanceMatrix);
            vec3 stretch=vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]));
            n=m*(normal/max(stretch,vec3(.0000001)));
            paint=instanceColor;
          #else
            n=normalMatrix*mat3(instanceMatrix)*normal;
            paint=color*instanceColor;
          #endif
          eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
          gl_Position=gardenProjection(modelViewMatrix*vec4(local,1.));
        }`,
      fragmentShader:`
        ${HOME_FRAGMENT}
        varying vec3 local,paint,n,eye;
        varying vec2 st;
        varying float value;
        uniform vec2 wallSize;
        uniform float time;
        uniform sampler2D atlas;
        void main(){
          if(inHomeView()) discard;
          if(local.z<0.) {
            vec2 hit=mix(eye.xy,local.xy,eye.z/max(.001,eye.z-local.z));
            if(eye.z<=0. || any(greaterThan(abs(hit),wallSize*.5))) discard;
          }
          #ifdef ATLAS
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
            vec3 albedo=texture2D(atlas,st).rgb*paint;
            float depth=smoothstep(.55,3.36,-local.z);
            c=albedo*(vec3(.67,.72,.78)+vec3(.84,.76,.62)*sun)+.04*edge*edge;
            c*=mix(vec3(1.),vec3(1.12,.96,.79),depth);
            c=mix(c,vec3(.53,.65,.66),.12*depth);
          #endif
          #ifdef BARK
            c*=.36+texture2D(atlas,st).rgb*1.87;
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
            c=paint*(.86+.6*sun+.53*edge)+vec3(.95,.8,.43)*sparkle;
            c+=vec3(.28,.16,.08)*smoothstep(.94,.99,N.y);
          #endif
          #ifdef POOL
            float front=value*1.65-st.y;
            float wake=smoothstep(0.,.13,front)*(1.-smoothstep(.16,1.18,front));
            float crest=pow(max(0.,sin(front*17.)),4.)*wake;
            float swirl=.5+.5*cos(19.*st.y-time*2.+1.3*sin(12.57*st.x+time));
            c=paint*(.72+.36*swirl+.5*wake);
            c+=vec3(1.,.86,.58)*(.98*crest+.18*swirl*swirl+.36*smoothstep(.86,1.,st.y));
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
        mesh.material.defines={ATLAS:1};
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
