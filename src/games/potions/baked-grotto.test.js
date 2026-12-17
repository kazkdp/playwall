import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Box3, DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster,
  SRGBColorSpace, Texture, Triangle, Vector3,
} from 'three';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { computeRackLayout } from './layout.js';
import { fittedGarden } from './grotto-ferns.js';
import { fitOak, oakAnchors, oakMapping } from './oak-fit.js';
import { wallFit } from './wall-fit.js';
import { caveLayout, grottoStone, slateKit } from './grotto-shape.js';
import { dressWindow } from './living-edge.js';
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

test('fitted oak stays grounded below a low ceiling and keeps a single connected wood surface',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  for(const [w,h] of sizes) {
    const space={ceilY:h/2+.12};
    const oak=fitOak(source,w,h,space);
    // PP15 has no detached foliage. Every triangle belongs to the wood.
    assert.equal(oak.userData.barkIndex.length,source.index.count);
    const gap=oak.boundingBox.min.y+h/2;
    assert.ok(gap>=-1e-6 && gap<.001 && oak.boundingBox.max.y<space.ceilY);
    const n=new Vector3(),t=new Vector3();
    const {normal,tangent}=oak.attributes;
    assert.equal(tangent.count,normal.count);
    for(let i=0;i<normal.count;i++) {
      n.fromBufferAttribute(normal,i);
      t.fromBufferAttribute(tangent,i);
      assert.ok(Math.abs(n.dot(t))<1e-5 && Math.abs(t.lengthSq()-1)<1e-5);
      assert.equal(Math.abs(tangent.getW(i)),1);
    }
    const anchors=oakAnchors(oak,w,h,space,new Vector3(w/2+.045,0,.055));
    assert.ok(anchors.lamps.every(Boolean) && anchors.crystals.every(c=>c.base));
    for(const side of [-1,1]) for(const kind of ['side','wall','crest','spray']) {
      for(const x of [.05,.27]) assert.ok(anchors.shoot(side,kind,x*w),[w,h,kind,x,side].join(' '));
    }
    assert.ok(anchors.contact(0,0));
    assert.equal(anchors.contact(w,0),null);
  }
});

function checkOpening(slate,w,h,home,fit) {
  const shell=grottoStone(w,h,null,home,fit,true);
  shell.computeBoundingBox();
  assert.equal(shell.boundingBox.min.z,-3);
  assert.ok(slate.boundingBox.max.z>0 && slate.boundingBox.min.z<-.4);
  const p=slate.attributes.position,ix=slate.index.array;
  for(let i=0;i<p.count;i++) {
    if(p.getZ(i)<0) continue;
    assert.ok(Math.abs(p.getX(i))<w/2+1e-6 && Math.abs(p.getY(i))<h/2+1e-6);
  }
  for(let i=0;i<ix.length;i+=3) {
    const a=p.getZ(ix[i]),b=p.getZ(ix[i+1]),c=p.getZ(ix[i+2]);
    if(Math.min(a,b,c)<0 && Math.max(a,b,c)>0) return;
  }
  assert.fail('No slate crosses the mouth at '+w+' × '+h);
}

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
  const source=(await models('TreeHero')).get('Oak'),kit=await models('BouldersKit');
  for(const mode of ['missing','failed','partial','corrupt','no frame','unseated','exit','late','seat failure']) {
    const room=new Group(),edge=new Mesh(),stone=new Mesh(),fallback=edge.geometry;
    room.add(edge,stone);
    const w=1.85,h=1.3,fit=caveLayout(w,h);
    const scene={stone,geo:stone.geometry,fit,anchors:fit.anchors};
    const magic={home:{value:new Vector3(.97,0,.055)},bakedOak:{value:false}};
    const oak=source.clone(),parts=new Map(kit);
    if(mode==='unseated') oak.scale(.1,1,1);
    if(mode==='no frame') oak.deleteAttribute('tangent');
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

test('shipped slate fits the opening and the forks keep hardware clear of the rack, jet and landing',async()=>{
  const source=(await models('TreeHero')).get('Oak'),kit=await models('BouldersKit');
  for(const [w,h] of sizes) {
    const id=w+' × '+h,fit=caveLayout(w,h),home=new Vector3(w/2+.045,0,.055);
    const oak=fitOak(source,w,h),a=oakAnchors(oak,w,h,null,home);
    const slate=slateKit(kit,w,h,fit,home),garden=fittedGarden(w,h,null,a,slate);
    checkOpening(slate,w,h,home,fit);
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

test('upper lining and side slate clear the two returning oak forks',async()=>{
  const source=(await models('TreeHero')).get('Oak'),kit=await models('BouldersKit');
  const material=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster();
  for(const [w,h] of sizes.slice(0,3)) {
    const fit=caveLayout(w,h),home=homeLane(w),map=oakMapping(w,h);
    const wood=new Mesh(fitOak(source,w,h),material);
    const stones=[slateKit(kit,w,h,fit,home),grottoStone(w,h,null,home,fit,true)]
      .map(g=>new Mesh(g,material));
    for(const point of [[.504,.63,-.148],[-.69,.328,-.04]]) {
      const target=map(new Vector3(...point));
      for(const x of [-.28,0,.28]) for(const eye of [-.032,.032]) {
        const origin=new Vector3(x+eye,.25,2.46);
        ray.set(origin,target.clone().sub(origin).normalize());
        const first=ray.intersectObjects([wood,...stones])[0];
        assert.equal(first?.object===wood,true,'occluded fork at '+[w,h,x,eye,point[0]]);
      }
    }
  }
  material.dispose();
});

test('late oak fitting preserves every joint, tangent and active harvest across repeated swaps',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  for(const [w,h] of sizes.slice(0,3)) {
    const home=homeLane(w),room=new Group(),paths=gardenPaths(w,h);
    const magic={wallSize:{value:{x:w,y:h}},home:{value:home},
      fruiting:{value:new Float32Array(8)},growth:{value:.8},season:{value:.5},unfurled:{value:new Float32Array(8).fill(.67)}};
    const vines=growGarden(room,paths,magic,null);
    const geo=room.getObjectByName('Bellflower vines').geometry;
    const {position,joint}=geo.attributes;
    const oak=fitOak(source,w,h),anchors=oakAnchors(oak,w,h,null,home);
    const stone=grottoStone(w,h,null,home,caveLayout(w,h));
    const {wood:fallback}=dressWindow(room,w,h,magic,null,stone);
    const routes=paths.flatMap(path=>path.shoots.map(s=>s.route).filter(Boolean));
    const ends=()=>routes.map(route=>[route.split,route.getPointAt(0),route.getPointAt(1)]);
    vines.seat([fallback]);
    const before=position.array.slice(),joints=joint.array.slice(),tips=ends(),count=geo.drawRange.count;
    const progress=magic.unfurled.value.slice();
    vines.seat([oak],anchors);
    const centres=joint.array.slice(),vertices=position.array.slice();
    const directRoom=new Group(),direct=growGarden(directRoom,gardenPaths(w,h),magic,null);
    direct.seat([oak],anchors);
    const fitted=directRoom.getObjectByName('Bellflower vines').geometry.attributes;
    assert.deepEqual(vertices,fitted.position.array);
    assert.deepEqual(centres,fitted.joint.array);
    assert.notDeepEqual(vertices,before);
    vines.seat([fallback]);
    assert.deepEqual(position.array,before);
    assert.deepEqual(joint.array,joints);
    vines.seat([oak],anchors);
    assert.deepEqual(position.array,vertices);
    assert.deepEqual(joint.array,centres);
    for(const route of routes) for(let i=0;i<=64;i++) {
      assert.ok(route.stem.getTangentAt(i/64).length()>.99);
    }
    assert.deepEqual(ends(),tips);
    assert.deepEqual(magic.unfurled.value,progress);
    assert.equal(geo.drawRange.count,count);
  }
});
