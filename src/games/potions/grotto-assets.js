// PP13 production seam. The procedural room is already playable when
// either download begins. IWSDK owns both source scenes and their maps.
import { Group, Matrix4, Mesh, ShaderMaterial, SRGBColorSpace } from 'three';
import { fitOak, oakAnchors } from './oak-fit.js';
import { grottoStone, ROCKS, slateKit } from './grotto-shape.js';
import { fittedGarden } from './grotto-ferns.js';
import { PORTAL_CLIP } from './grotto.js';
import { ORCHARD_SPILL } from './oak-material.js';
import { CANOPY_LIGHT } from './lighting.js';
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
       map.colorSpace!==SRGBColorSpace || map.image?.width!==2048 || map.image?.height!==2048 || (atlas && atlas!==map) ||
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

// Preserve the artist's colour and contact shadows. Use the existing
// grain tile only for near-field fibre detail across coarse UV islands.
function surface(geo,atlas,magic,oak) {
  atlas.anisotropy=4;
  const material=new ShaderMaterial({
    uniforms:{...magic,atlas:{value:atlas}},defines:oak?{OAK:1}:{},
    vertexShader:`
      ${ORCHARD_SPILL}
      ${CANOPY_LIGHT}
      uniform float wind;
      varying vec2 st;
      varying vec3 p,eye,spill,key;
      uniform vec3 lampL,lampR,flameL,flameR;
      vec3 lantern(vec3 ray,vec3 flame) {
        float fall=max(0.,1.-dot(ray,ray)*9.);
        return mix(vec3(1.,.43,.094),flame,.38)*fall*fall*
          (.41+.72*max(0.,dot(normal,normalize(ray+vec3(.0001)))));
      }
      void main() {
        st=uv;
        p=position;
        eye=(inverse(modelViewMatrix)*vec4(0.,0.,0.,1.)).xyz;
        spill=reflectedSap(p);
        // Soft directional response draws out folded leaves and split slate.
        // Keep the neutral bake in open light and cool the undersides.
        float sky=clamp(.43+.57*dot(normal,vec3(-.37,.78,.5)),0.,1.);
        float patchLight=sunPatch(p,wind);
        float lip=sky*sky*(.37+.63*patchLight);
        key=mix(vec3(.39,.50,.67),vec3(1.10,1.01,.86),sky);
        key*=.85+.21*patchLight;
        key+=vec3(.45,.27,.08)*lip;
        key+=1.23*(lantern(lampL-p,flameL)+lantern(lampR-p,flameR));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      #ifdef OAK
        uniform sampler2D oakGrain;
      #endif
      uniform vec4 rackBands[3];
      uniform vec2 wallSize;
      varying vec2 st;
      varying vec3 p,eye,spill,key;
      uniform vec3 heartCentre,nectarLight;
      void main() {
        #ifndef OAK
          ${PORTAL_CLIP}
        #endif
        vec3 c=texture2D(atlas,st).rgb;
        #ifdef OAK
          // A continuous projection in wall metres keeps fine fibres
          // aligned across the UV seams. Fade before they can shimmer.
          float wood=smoothstep(.013,.071,c.r-c.g);
          // The opaque oak sprays share the living canopy's golden
          // edge and cool bounce. Keep the bark and fungi separate.
          float leaf=smoothstep(.001,.032,c.g-c.r)*smoothstep(.28,.46,p.y/wallSize.y);
          c+=leaf*(vec3(.018,.046,.008)+vec3(.21,.18,.016)*smoothstep(.8,1.4,key.r));
          float branch=smoothstep(.13,.39,p.y/wallSize.y);
          vec2 fibre=vec2(p.x-.54*p.z,p.y+.39*p.z);
          fibre.x-=branch*p.y*1.21*clamp(6.*p.x,-1.,1.);
          fibre.x+=.006*sin(37.*fibre.y+24.*p.x);
          vec2 tile=fibre*vec2(3.7,1.83);
          float fine=texture2D(oakGrain,tile).g-.5;
          float visible=1.-smoothstep(.006,.029,length(fwidth(tile)));
          c*=1.+wood*visible*clamp(fine*.57,-.16,.16);
        #endif
        c*=key;
        #ifdef OAK
          for(int i=0;i<3;i++) {
            vec4 band=rackBands[i];
            vec2 d=abs(p.xy-band.xy);
            float contact=1.-smoothstep(.71*band.z,band.z+.035,d.x);
            float under=1.-smoothstep(.0,.092,abs(p.y-band.y+.026));
            c*=1.-band.w*contact*((1.-smoothstep(.0,.047,d.y))+.41*under);
          }
          vec3 h=p-heartCentre;
          if(dot(h,h)<.0196) {
            float radial=length(h.xz/vec2(.078,.060));
            float pool=1.-smoothstep(.0,.052,abs(h.y));
            float rim=1.-smoothstep(.85,1.49,radial);
            c+=nectarLight*pool*rim*.49;
          }
          c+=spill*(.14+.51*c);
        #else
          float depth=max(0.,-p.z);
          c*=mix(vec3(.30,.37,.49),vec3(.81,.87,.91),smoothstep(-.17,.076,p.z));
          // Cool the fractured returns behind the sunlit outer lips.
          c*=mix(vec3(.54,.68,.87),vec3(1.08,1.04,.97),smoothstep(-.061,.07,p.z));
          c+=spill*(.07+.21*c);
          c*=1.-smoothstep(.04,1.12,depth);
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new Mesh(geo,material);
  mesh.name=oak?'Living oak':'Grotto slate';
  return mesh;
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
    let backing,plants;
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
      if(anchors.lamps.some(p=>!p) || anchors.crystals.some(c=>!c.base)) {
        throw Error('Unseated grotto hardware');
      }
      const stones=slateKit(rocks.parts,w,h,scene.fit,home);
      group.add(surface(stones,rocks.atlas,magic,false));
      backing=grottoStone(w,h,space,home,scene.fit,true);
      plants=fittedGarden(w,h,space,anchors,stones);
      homeSight(room,magic)(group);
      // Publish synchronously. The vines, fruit clocks and wildlife retain
      // their original route objects. A failed fit restores the old seats.
      try {
        vines.seat([oak],anchors);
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
      // Preserve the held-glass and Home masks of the foliage material.
      // Only the newly planted flowers and ferns remain in this draw.
      edge.geometry.dispose();
      edge.geometry=plants;
      edge.name='Root and slate garden';
      return true;
    } catch(error) {
      group.removeFromParent();
      while(group.children.length) retire(group.children[0]);
      backing?.dispose();
      plants?.dispose();
      rollback();
      if(!exited) console.warn('Potion Pour retained the procedural grotto',error);
      return false;
    }
  }
  // Give prewarm a chance to compile the final surfaces. Never stall the
  // first rack on a slow network. The playable fallback is already mounted.
  let ready=false;
  const timer=setTimeout(()=>{ready=true;},2700);
  const loading=install().finally(()=>{clearTimeout(timer);ready=true;});
  return {loading,get ready(){return ready;},dispose(){
    clearTimeout(timer);
    exited=true;
    group.removeFromParent();
    while(group.children.length) retire(group.children[0]);
    loading.then(rollback);
  }};
}
