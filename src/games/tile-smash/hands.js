import {
  InstancedMesh, Matrix4, Mesh, MeshBasicMaterial, Quaternion, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector3,
} from 'three';

const vertexShader=`
  #include <common>
  #include <skinning_pars_vertex>
  varying vec3 N,V;
  varying float distanceToHit;
  uniform vec3 hit;
  void main(){
    #include <beginnormal_vertex>
    #include <skinbase_vertex>
    #include <skinnormal_vertex>
    #include <defaultnormal_vertex>
    #include <begin_vertex>
    #include <skinning_vertex>
    vec4 p=vec4(transformed,1.);
    #ifdef USE_INSTANCING
      p=instanceMatrix*p;
    #endif
    vec4 mv=modelViewMatrix*p;
    N=transformedNormal;
    V=-mv.xyz;
    distanceToHit=distance((modelMatrix*p).xyz,hit);
    gl_Position=projectionMatrix*mv;
  }`;
const fragmentShader=`
  varying vec3 N,V;
  varying float distanceToHit;
  uniform float pulse,charge;
  void main(){
    vec3 n=normalize(N);
    float rim=pow(1.-abs(dot(n,normalize(V))),2.);
    float trace=1.-smoothstep(.005,.049,abs(distanceToHit-.22*(1.-pulse)));
    vec3 c=mix(vec3(.106,.43,.87),vec3(.63,.94,1.),.46+.38*n.y+.13*n.x);
    c+=rim*vec3(.16,.86,1.);
    c=mix(c,vec3(1.,.53,.075),min(1.,pulse*(.32+trace)+charge*rim*.48));
    gl_FragColor=vec4(c,.84+.15*rim);
    #include <colorspace_fragment>
  }`;

// The IWSDK model may arrive after play starts. Only borrow its skeleton
// and vertex buffers. The stencil silhouette and 999 outline stay together.
export function wear(model,material) {
  let skin;
  const originals=[];
  model?.traverse(obj=>{
    if(!obj.isSkinnedMesh) return;
    if(!skin && obj.renderOrder!==999) skin=obj;
    originals.push([obj,obj.visible]);
  });
  if(!skin?.parent) return null;
  const overlay=skin.clone(false);
  overlay.material=material;
  overlay.frustumCulled=false;
  overlay.visible=true;
  overlay.renderOrder=997;
  skin.parent.add(overlay);
  for(const [obj] of originals) obj.visible=false;
  return {
    model,overlay,
    restore(){
      overlay.removeFromParent();
      for(const [obj,visible] of originals) obj.visible=visible;
    },
  };
}

// When the SDK profile isn't cached, sweep rounded segments along its real
// 25-joint chain, including each metacarpal and the heel of the hand.
function jointHand(material) {
  const mesh=new InstancedMesh(new SphereGeometry(1,12,8),material,26);
  mesh.frustumCulled=false;
  mesh.renderOrder=997;
  const a=new Vector3(), b=new Vector3(), axis=new Vector3(0,1,0), d=new Vector3();
  const rot=new Quaternion(), scale=new Vector3(), matrix=new Matrix4();
  function link(i,j,r) {
    a.fromArray(data,i*16+12);
    b.fromArray(data,j*16+12);
    d.subVectors(b,a);
    scale.set(r,d.length()*.5+r*.63,r);
    rot.setFromUnitVectors(axis,d.normalize());
    mesh.setMatrixAt(mesh.count++,matrix.compose(a.lerp(b,.5),rot,scale));
  }
  let data;
  return {
    mesh,
    update(grip,adapter) {
      data=adapter?.jointTransforms;
      if(!grip || !data || data.length<400) { mesh.visible=false; return; }
      if(mesh.parent!==grip) grip.add(mesh);
      mesh.visible=true;
      mesh.count=0;
      for(let i=1;i<25;i++) {
        const start=i===1 || i%5===0, palm=i>=5 && i%5===1;
        link(start?0:i-1,i,start?.018:palm?.014:i<5?.011:.009);
      }
      mesh.instanceMatrix.needsUpdate=true;
    },
  };
}

function side(root,world,h) {
  const u={hit:{value:new Vector3()},pulse:{value:0},charge:{value:0}};
  const material=new ShaderMaterial({uniforms:u,vertexShader,fragmentShader,transparent:true,depthWrite:true});
  const fallback=jointHand(material);
  const ring=new Mesh(new TorusGeometry(1,.032,5,36),
    new MeshBasicMaterial({transparent:true,color:0xffae38,depthWrite:false}));
  const face=new Vector3(0,0,1);
  ring.renderOrder=998;
  root.add(ring);
  let glove=null;
  return {
    update(charge) {
      const adapter=world?.input?.xr?.visualAdapters?.hand?.[h.id];
      const model=adapter?.visual?.model;
      if(glove && (glove.model!==model || !glove.overlay.parent)) {
        glove.restore();
        glove=null;
      }
      if(!glove && model && h.valid) glove=wear(model,material);
      fallback.mesh.visible=false;
      if(glove) glove.overlay.visible=h.valid;
      else if(h.valid) fallback.update(world?.player?.gripSpaces?.[h.id],adapter);
      u.charge.value=charge;
      u.hit.value.copy(h.contact).applyMatrix4(root.matrixWorld);
      u.pulse.value=h.pulse/.19;
      ring.visible=h.valid && h.pulse>0 && h.contact.z>.015;
      if(ring.visible) {
        ring.position.copy(h.contact);
        ring.quaternion.setFromUnitVectors(face,h.n);
        ring.scale.setScalar(.025+.124*(1-u.pulse.value));
        ring.material.opacity=u.pulse.value;
      }
    },
    dispose() {
      glove?.restore();
      fallback.mesh.removeFromParent();
      fallback.mesh.dispose();
      fallback.mesh.geometry.dispose();
      material.dispose();
    },
  };
}

export function hands(root,world,state) {
  const l=side(root,world,state.left), r=side(root,world,state.right);
  const valid=[];
  return {
    // The adapter retains its last transforms if fillPoses fails. Check an
    // actual pose on the current XR frame before accepting that cached data.
    read(inputs) {
      const xr=world?.renderer?.xr, frame=xr?.getFrame?.();
      if(!xr?.isPresenting) return inputs;
      valid.length=0;
      if(!frame) return valid;
      for(const h of inputs) {
        const src=world.input.xr.getPrimaryInputSource(h.id);
        const wrist=src?.hand?.get('wrist');
        if(wrist && frame.getPose(wrist,xr.getReferenceSpace())) valid.push(h);
      }
      return valid;
    },
    draw(){ l.update(state.orb.charge); r.update(state.orb.charge); },
    dispose(){ l.dispose(); r.dispose(); },
  };
}
