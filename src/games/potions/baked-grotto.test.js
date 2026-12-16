import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { Box3, DoubleSide, Raycaster, Triangle } from 'three';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { computeRackLayout } from './layout.js';
import { fittedGarden } from './grotto-ferns.js';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, SRGBColorSpace, Texture, Vector3 } from 'three';
import { fitOak, oakAnchors, oakMapping } from './oak-fit.js';
import { wallFit } from './wall-fit.js';
import { growOak } from './grotto-oak.js';
import { caveLayout, grottoStone, slateKit } from './grotto-shape.js';
import { stageGrotto } from './grotto-assets.js';

const sizes=[[1.85,1.30],[1.1,.66],[.6,.4],[1.1,.54],[.7,1.6],[2.8,.4],
  [.6,1.8],[2.8,1.8],[.819,.639],[.82,.639],[.82,.64],[1.34,.92]];

test('oak fit keeps all four lining rings rigid, including at tier changes',()=>{
  const master=new Vector3(...wallFit(1.85,1.3).heart);
  for(const [w,h] of sizes) {
    const map=oakMapping(w,h);
    const centre=new Vector3(...wallFit(w,h).heart);
    for(const [r,y] of [[.76,-.058],[.902,-.025],[.981,-.008],[1.035,.002]]) {
      for(let i=0;i<56;i++) {
        const a=i*Math.PI/28;
        const p=new Vector3(.078*r*Math.cos(a),y,.06*r*Math.sin(a));
        assert.ok(map(p.clone().add(master)).distanceTo(p.add(centre))<1e-10);
      }
    }
    assert.ok(Math.abs(map(new Vector3(0,-.65,0)).y+h/2)<1e-10);
  }
});

test('oak fitting keeps split UV islands connected, normals finite and contact out of gaps',()=>{
  const box=new BoxGeometry(.2,.8,.16);
  const xyz=[],index=[],source=new BufferGeometry();
  growOak(1.85,1.30,null,xyz,[],index,[]);
  source.setAttribute('position',new Float32BufferAttribute(xyz,3));
  source.setIndex(index);
  source.computeVertexNormals();
  for(const [w,h] of sizes) {
    const space={ceilY:h/2+.12};
    const fitted=fitOak(box,w,h,space);
    assert.equal(fitted.userData.barkIndex.length,box.index.count);
    const oak=fitOak(source,w,h,space);
    assert.ok(oak.boundingBox.min.y>=-h/2-1e-6 && oak.boundingBox.max.y<space.ceilY);
    assert.ok(oak.attributes.normal.array.every(Number.isFinite));
    const anchors=oakAnchors(oak,w,h,space,new Vector3(w/2+.045,0,.055));
    assert.ok(anchors.contact(0,0));
    assert.equal(anchors.contact(w,0),null);
    assert.equal(anchors.roost.z,-.26);
  }
});


function rocks() {
  return new Map([
    ['Footstone',.4,.19,.25,.5],['Pillar',.23,.39,.20,.5],['Cleavage',.36,.29,.16,0],
    ['Keystone',.42,.18,.24,0],['Perch',.26,.135,.235,-.5],['Chock',.165,.096,.145,.5],
  ].map(([name,x,y,z,pivot])=>[name,new BoxGeometry(x,y,z).translate(0,pivot*y,0)]));
}

test('slate modules straddle the opening and leave the landing level above a closed shell',()=>{
  const modules=rocks();
  for(const [w,h] of sizes) {
    const fit=caveLayout(w,h),home=new Vector3(w*.5+.045,0,.055);
    const geo=slateKit(modules,w,h,fit,home),p=geo.attributes.position;
    const shell=grottoStone(w,h,null,home,fit,true);
    shell.computeBoundingBox();
    assert.equal(shell.boundingBox.min.z,-3);
    assert.ok(geo.boundingBox.max.z>0 && geo.boundingBox.min.z<-.4);
    let crosses=false;
    for(let i=0;i<p.count;i++) {
      if(p.getZ(i)<0) continue;
      assert.ok(Math.abs(p.getX(i))<w/2+1e-6 && Math.abs(p.getY(i))<h/2+1e-6);
    }
    for(let i=0;i<geo.index.count;i+=3) {
      const depths=[0,1,2].map(k=>p.getZ(geo.index.getX(i+k)));
      if(Math.min(...depths)<0 && Math.max(...depths)>0) crosses=true;
    }
    assert.ok(crosses);
    const top=Math.max(...Array.from({length:24},(_,i)=>p.getY(p.count-1-i)));
    assert.ok(Math.abs(top-fit.spring.nest[1])<1e-6);
  }
});

function model(parts) {
  const scene=new Group();
  const map=new Texture({width:2048,height:2048});
  map.colorSpace=SRGBColorSpace;
  const material=new MeshBasicMaterial({map});
  for(const [name,geo] of parts) {
    const m=new Mesh(geo,material);
    m.name=name;
    scene.add(m);
  }
  return {gltf:{scene}};
}

test('atomic grotto load keeps the fallback on failure and cannot resurrect a disposed room',async t=>{
  t.mock.method(console,'warn',()=>{});
  for(const mode of ['missing','failed','partial','corrupt','unseated','exit','late','seat failure']) {
    const room=new Group(),edge=new Mesh(),stone=new Mesh(),fallback=edge.geometry;
    room.add(edge,stone);
    const w=1.85,h=1.3,fit=caveLayout(w,h);
    const scene={stone,geo:stone.geometry,fit,anchors:fit.anchors};
    const magic={home:{value:new Vector3(.97,0,.055)},bakedOak:{value:false}};
    const oak=new BoxGeometry(mode==='unseated'?.34:1.5,1.3,.15),parts=rocks();
    if(mode==='partial') parts.delete('Chock');
    if(mode==='corrupt') oak.attributes.position.setY(0,NaN);
    const delay=Promise.withResolvers();
    let released=0,seat=edge.geometry;
    const assets={
      async stage(url) {
        if(url==='oak') return model([['Oak',oak]]);
        await delay.promise;
        if(mode==='failed') throw Error('network');
        return model(parts);
      },
      rollback(){released++;},
    };
    const vines={seat([wood]){
      seat=wood;
      if(mode==='seat failure' && wood!==edge.geometry) throw Error('bad fit');
    }};
    const urls=mode==='missing'?{}:{oak:'oak',stones:'stones'};
    const op=stageGrotto(assets,urls,{room,edge,scene,vines,magic,w,h});
    if(mode==='exit') op.dispose();
    assert.equal(room.children.length,2);
    assert.equal(magic.bakedOak.value,false);
    delay.resolve();
    await op.loading;
    const installed=mode==='late';
    assert.equal(magic.bakedOak.value,installed,mode);
    assert.equal(edge.parent,room);
    assert.equal(edge.geometry===fallback,!installed);
    assert.equal(seat===fallback,!installed);
    if(installed) {
      assert.equal(released,0);
      assert.equal(scene.anchors.oak.wood,seat);
    }
    op.dispose();
    await Promise.resolve();
    assert.equal(released,1);
  }
});

// Parse the shipped vertex and index buffers without a browser image decoder.
async function models(file) {
  const loader=new GLTFLoader().register(()=>({
    name:'geometry-only',loadMaterial:async()=>new MeshBasicMaterial(),
  }));
  const data=readFileSync(new URL('./art/'+file+'.glb',import.meta.url));
  const {scene}=await loader.parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
  return new Map(scene.children.map(o=>[o.name,o.geometry]));
}

function unobstructed(geo,boxes,label) {
  const p=geo.attributes.position,ix=geo.index.array;
  const tri=new Triangle(),bounds=new Box3();
  for(let i=0;i<ix.length;i+=3) {
    tri.setFromAttributeAndIndices(p,ix[i],ix[i+1],ix[i+2]);
    bounds.makeEmpty().expandByPoint(tri.a).expandByPoint(tri.b).expandByPoint(tri.c);
    for(const box of boxes) {
      if(box.intersectsBox(bounds)) assert.ok(!box.intersectsTriangle(tri),label);
    }
  }
}

test('shipped forks carry the hardware clear of the rack, jet and bird landing',async()=>{
  const source=(await models('TreeHero')).get('Oak'),kit=await models('BouldersKit');
  for(const [w,h] of sizes) {
    const id=w+' × '+h,fit=caveLayout(w,h),home=new Vector3(w/2+.045,0,.055);
    const oak=fitOak(source,w,h),a=oakAnchors(oak,w,h,null,home);
    const slate=slateKit(kit,w,h,fit,home),garden=fittedGarden(w,h,null,a,slate);
    assert.ok(a.lamps.every(Boolean),id);
    const swept=a.crystals.map(({base,hook})=>{
      assert.ok(base && base.z<hook.z,id);
      // The swing is limited to .12 rad plus an 11 mm stone radius.
      return new Box3().setFromCenterAndSize(hook.clone().add(new Vector3(0,-.034,0)),
        new Vector3(.038,.072,.024));
    });
    const jet=new Box3().setFromCenterAndSize(a.heart.clone().add(new Vector3(0,.07,0)),
      new Vector3(.088,.14,.088));
    for(const geo of [oak,slate,garden]) unobstructed(geo,[jet,...swept],id);
    for(const eye of [-2,2]) for(let n=3;n<=8;n++) {
      const {slots,tiers}=computeRackLayout(n,w,h,eye);
      for(const tier of tiers) for(const side of [-1,1]) {
        const x=(tier.xMin+tier.xMax)*.5+side*.36*(tier.xMax-tier.xMin+2*tier.pad);
        const limit=.55*wallFit(w,h).radius;
        const peg=a.peg(Math.max(-limit,Math.min(limit,x)),
          Math.max(tier.y-.114*tier.scale-.0225,.038-h/2));
        assert.ok(peg,id);
      }
      for(const {x,y,z,scale} of slots) {
        const glass=new Box3().setFromCenterAndSize(new Vector3(x,y+.011*scale,z),
          new Vector3(.075*scale,.25*scale,.075*scale));
        assert.ok(!swept.some(box=>box.intersectsBox(glass)),id);
      }
    }
    const mesh=new Mesh(slate,new MeshBasicMaterial({side:DoubleSide}));
    const ray=new Raycaster(a.roost.clone().add(new Vector3(0,.09,0)),new Vector3(0,-1,0));
    const floor=ray.intersectObject(mesh)[0].point;
    assert.ok(Math.abs(floor.y-a.roost.y)<.004,id);
    ray.set(a.roost.clone().add(new Vector3(0,.025,.5)),new Vector3(0,0,-1));
    assert.ok((ray.intersectObject(mesh)[0]?.distance??1)>.5,id);
    mesh.material.dispose();
  }
});

test('late Oak fitting seats the crown reversibly without moving a live harvest',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  for(const [w,h] of sizes.slice(0,3)) {
    const home=homeLane(w),room=new Group(),paths=gardenPaths(w,h);
    const magic={wallSize:{value:{x:w,y:h}},home:{value:home},grotto:{value:true},
      fruiting:{value:new Float32Array(8)},growth:{value:.8},season:{value:.5},unfurled:{value:new Float32Array(8).fill(.67)}};
    const vines=growGarden(room,paths,magic,null);
    const geo=room.getObjectByName('Bellflower vines').geometry;
    const {position,joint}=geo.attributes;
    const oak=fitOak(source,w,h),anchors=oakAnchors(oak,w,h,null,home);
    const fallback=new BoxGeometry(.4*w,h,.135);
    const routes=paths.flatMap(path=>path.shoots.map(s=>s.route).filter(Boolean));
    const ends=()=>routes.map(route=>[route.split,route.getPointAt(0),route.getPointAt(1)]);
    vines.seat([fallback]);
    const before=position.array.slice(),tips=ends(),count=geo.drawRange.count;
    vines.seat([oak],anchors);
    const centres=joint.array.slice(),vertices=position.array.slice();
    assert.notDeepEqual(vertices,before);
    vines.seat([fallback]);
    assert.deepEqual(position.array,before);
    vines.seat([oak],anchors);
    assert.deepEqual(position.array,vertices);
    assert.deepEqual(joint.array,centres);
    assert.deepEqual(ends(),tips);
    assert.equal(geo.drawRange.count,count);
  }
});
