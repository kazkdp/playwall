// PP13 production seam. The procedural room is already playable when
// either download begins. IWSDK owns both source scenes and their maps.
import { Group, Matrix4, Mesh, ShaderMaterial } from 'three';
import { fitOak, oakAnchors } from './oak-fit.js';
import { grottoStone, ROCKS, slateKit } from './grotto-shape.js';
import { PORTAL_CLIP } from './grotto.js';
import { ORCHARD_SPILL } from './oak-material.js';
import { homeSight } from './home-sight.js';

function inspect({gltf},names) {
  const parts=new Map(),identity=new Matrix4();
  let atlas;
  gltf.scene.updateMatrixWorld(true);
  gltf.scene.traverse(o=>{
    if(!o.isMesh) return;
    const {geometry:g,material:m}=o;
    const {position,normal,uv}=g.attributes;
    const map=m.map;
    if(parts.has(o.name) || !names.includes(o.name) || o.isSkinnedMesh ||
       !m.isMeshBasicMaterial || m.transparent || !map?.isTexture ||
       map.image?.width!==2048 || map.image?.height!==2048 || (atlas && atlas!==map) ||
       !o.matrixWorld.equals(identity) || !g.index?.count || g.index.count%3 ||
       position?.itemSize!==3 || normal?.itemSize!==3 || uv?.itemSize!==2 ||
       normal.count!==position.count || uv.count!==position.count ||
       ![position,normal,uv].every(a=>a.array.every(Number.isFinite)) ||
       g.index.array.some(i=>i>=position.count)) {
      throw Error('Invalid grotto part '+o.name);
    }
    parts.set(o.name,g);
    atlas=map;
  });
  if(parts.size!==names.length) throw Error('Incomplete grotto model');
  return {parts,atlas};
}

// Both atlases contain baked contact. Add only local, moving light in
// linear space. No procedural bark, secondary AO, or illuminated cave.
function surface(geo,atlas,magic,oak) {
  const material=new ShaderMaterial({
    uniforms:{...magic,atlas:{value:atlas}},defines:oak?{OAK:1}:{},
    vertexShader:`
      ${ORCHARD_SPILL}
      varying vec2 st;
      varying vec3 p,eye,spill;
      void main() {
        st=uv;
        p=position;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        spill=reflectedSap(p);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec4 rackBands[3];
      uniform vec2 wallSize;
      varying vec2 st;
      varying vec3 p,eye,spill;
      void main() {
        #ifndef OAK
          ${PORTAL_CLIP}
        #endif
        vec3 c=texture2D(atlas,st).rgb;
        vec3 lamp=vec3(abs(p.x)-.4*wallSize.x,p.y-.39*wallSize.y,p.z-.119);
        float fire=max(0.,1.-dot(lamp,lamp)*12.);
        c*=vec3(1.)+vec3(.93,.42,.11)*fire*fire;
        #ifdef OAK
          for(int i=0;i<3;i++) {
            vec4 band=rackBands[i];
            vec2 d=abs(p.xy-band.xy);
            c*=1.-band.w*(1.-smoothstep(.0,.056,d.y))*(1.-smoothstep(.71*band.z,band.z+.035,d.x));
          }
        #endif
        c+=spill*(.12+.48*c);
        #ifndef OAK
          c*=1.-smoothstep(.04,1.32,-p.z);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  return new Mesh(geo,material);
}

function retire(mesh) {
  mesh.removeFromParent();
  mesh.geometry.dispose();
  mesh.material.dispose();
}

export function stageGrotto(assets,urls,{room,edge,scene,vines,magic,w,h,space}) {
  let exited=false,rolledBack=false;
  const group=new Group();
  const rollback=()=>{
    if(rolledBack) return;
    rolledBack=true;
    assets.rollback();
  };
  async function install() {
    let backing;
    try {
      if(!urls?.oak || !urls?.stones) throw Error('Missing grotto model');
      // Neither stage may still be using the transaction at rollback.
      const results=await Promise.allSettled([
        assets.stage(urls.oak,'grotto-oak'),assets.stage(urls.stones,'grotto-stones'),
      ]);
      if(exited) return;
      for(const r of results) if(r.status==='rejected') throw r.reason;
      const tree=inspect(results[0].value,['Oak']),rocks=inspect(results[1].value,ROCKS);
      const oak=fitOak(tree.parts.get('Oak'),w,h,space);
      group.add(surface(oak,tree.atlas,magic,true));
      const home=magic.home.value;
      const anchors=oakAnchors(oak,w,h,space,home);
      const stones=slateKit(rocks.parts,w,h,scene.fit,home);
      group.add(surface(stones,rocks.atlas,magic,false));
      backing=grottoStone(w,h,space,home,scene.fit,true);
      homeSight(room,magic)(group);
      // Publish synchronously. The vines, fruit clocks and wildlife retain
      // their original route objects. A failed fit restores the old seats.
      try {
        vines.seat([oak]);
        room.add(group);
      } catch(error) {
        vines.seat([edge.geometry]);
        throw error;
      }
      scene.anchors.oak=anchors;
      magic.bakedOak.value=true;
      scene.stone.geometry=backing;
      scene.geo.dispose();
      scene.geo=backing;
      retire(edge);
      return true;
    } catch(error) {
      group.removeFromParent();
      while(group.children.length) retire(group.children[0]);
      backing?.dispose();
      rollback();
      if(!exited) console.warn('Potion Pour retained the procedural grotto',error);
      return false;
    }
  }
  const loading=install();
  return {loading,dispose(){
    exited=true;
    group.removeFromParent();
    while(group.children.length) retire(group.children[0]);
    loading.then(rollback);
  }};
}
