import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import {
  Box3, DoubleSide, Group, Mesh, MeshBasicMaterial, Raycaster,
  SRGBColorSpace, Texture, Triangle, Vector3,
} from 'three';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { FORK_TIME, TRAVEL } from './vine-routes.js';
import { computeRackLayout } from './layout.js';
import { fittedGarden } from './grotto-ferns.js';
import { fitOak, oakAnchors } from './oak-fit.js';
import { wallFit } from './wall-fit.js';
import { bankOak, canopyFrame, climbingLimb, MASTER_W, MASTER_H } from './bank-oak.js';
import { wetlandFit } from './wetlands/passage.js';
import { dressWindow } from './living-edge.js';
import { stageOak } from './grotto-assets.js';

const sizes=[[1.85,1.30],[1.1,.66],[.6,.4],[1.1,.54],[.7,1.6],[2.8,.4],
  [.6,1.8],[2.8,1.8],[.819,.639],[.82,.639],[.82,.64],[1.34,.92]];

test('the inward-facing hollow keeps all four lining rings and the pool aligned',()=>{
  const master=new Vector3(...wallFit(MASTER_W,MASTER_H).heart);
  for(const [w,h] of sizes) {
    const bank=bankOak(w,h);
    assert.ok(bank.heart.x>-.5*w && bank.heart.x<-.27*w);
    for(const [r,y] of [[.76,-.058],[.902,-.025],[.981,-.008],[1.035,.002]]) {
      for(let i=0;i<56;i++) {
        const a=i*Math.PI/28;
        const p=new Vector3(.078*r*Math.cos(a),y,.06*r*Math.sin(a));
        const onWood=bank.point(...p.clone().add(master).toArray());
        const inPool=p.setX(-p.x).multiplyScalar(bank.scale).add(bank.heart);
        assert.ok(onWood.distanceTo(inPool)<1e-10);
      }
    }
  }
});

test('fitted oak stays grounded below a low ceiling and keeps a single connected wood surface',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  for(const [w,h] of sizes) {
    const space={ceilY:h/2+.12};
    const oak=fitOak(source);
    const anchors=oakAnchors(oak);
    assert.ok(anchors.socket(-.425,.582) && anchors.socket(.53,.603));
    assert.ok(anchors.contact(0,0));
    assert.equal(anchors.contact(MASTER_W,0),null);
    bankOak(w,h).place(oak);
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
      assert.equal(tangent.getW(i),-source.attributes.tangent.getW(i));
    }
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

test('atomic oak load keeps the fallback on failure and cannot resurrect a disposed room',async t=>{
  t.mock.method(console,'warn',()=>{});
  const source=(await models('TreeHero')).get('Oak');
  for(const mode of ['missing','failed','partial','corrupt','no frame','unseated','exit','late','seat failure']) {
    const room=new Group(),edge=new Mesh(),fallback=edge.geometry;
    room.add(edge);
    const w=1.85,h=1.3;
    const magic={home:{value:new Vector3(.97,0,.055)},bakedOak:{value:false}};
    const oak=source.clone();
    if(mode==='unseated') oak.scale(.1,1,1);
    if(mode==='no frame') oak.deleteAttribute('tangent');
    if(mode==='corrupt') oak.attributes.position.setY(0,NaN);
    const delay=Promise.withResolvers();
    let released=0,seat=edge.geometry;
    const assets={
      async stage() {
        await delay.promise;
        if(mode==='failed') throw Error('network');
        return model(mode==='partial'?[]:[['Oak',oak]]);
      },
      rollback(){released++;},
    };
    const vines={seat([wood]){
      seat=wood;
      if(mode==='seat failure' && wood!==edge.geometry) throw Error('bad fit');
    }};
    const url=mode==='missing'?null:'oak';
    const op=stageOak(assets,url,{room,edge,vines,magic,w,h});
    if(mode==='exit') op.dispose();
    assert.equal(room.children.length,1);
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
      assert.equal(room.getObjectByName('Living oak').geometry,seat);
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

test('wetland oak keeps its hardware clear of the rack, jet and courier approach',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  for(const [w,h] of sizes) {
    const id=w+' × '+h,fit=wetlandFit(w,h);
    const bank=bankOak(w,h);
    const oak=fitOak(source);
    const master=oakAnchors(oak);
    const garden=bank.place(fittedGarden(MASTER_W,MASTER_H,null,master));
    bank.place(oak);
    const a=canopyFrame(w,h);
    const limb=climbingLimb(w,h);
    assert.ok(oak.boundingBox.max.x<-.12*w && Math.abs(oak.boundingBox.min.y+h/2)<.001);
    const swept=a.crystals.map(({base,hook})=>{
      assert.ok(base && base.z<hook.z,id);
      // The swing is limited to .12 rad plus an 11 mm stone radius.
      return new Box3().setFromCenterAndSize(hook.clone().add(new Vector3(0,-.034,0)),
        new Vector3(.038,.072,.024));
    });
    const jet=new Box3().setFromCenterAndSize(bank.heart.clone().add(new Vector3(0,.07,0)),
      new Vector3(.066*bank.scale,.14,.066*bank.scale));
    const approach=new Box3().setFromCenterAndSize(new Vector3(...fit.anchors.rightFlight),
      new Vector3(.16,.13,.14));
    for(const geo of [oak,garden]) unobstructed(geo,[jet,approach,...swept],id);
    for(const eye of [-2,2]) for(let n=3;n<=8;n++) {
      const {slots}=computeRackLayout(n,w,h,eye);
      for(const {x,y,z,scale} of slots) {
        const glass=new Box3().setFromCenterAndSize(new Vector3(x,y+.011*scale,z),
          new Vector3(.075*scale,.25*scale,.075*scale));
        assert.ok(!swept.some(box=>box.intersectsBox(glass)),id);
        for(const g of [oak,garden,limb]) {
          if(!g.boundingBox) g.computeBoundingBox();
          assert.ok(!g.boundingBox.intersectsBox(glass),id);
        }
      }
    }
  }
});

test('both eyes can see the handoff through the loaded oak across the three standard openings',async()=>{
  const source=(await models('TreeHero')).get('Oak');
  const material=new MeshBasicMaterial({side:DoubleSide}),ray=new Raycaster();
  for(const [w,h] of sizes.slice(0,3)) {
    const {perch}=wetlandFit(w,h).destination;
    const wood=new Mesh(bankOak(w,h).place(fitOak(source)),material);
    for(const x of [-.28,0,.28]) for(const eye of [-.032,.032]) for(const z of [1.1,1.55]) {
      const origin=new Vector3(x+eye,.12,z);
      ray.set(origin,perch.clone().sub(origin).normalize());
      assert.equal(ray.intersectObject(wood).length,0,'blocked delivery at '+[w,h,x,eye,z]);
    }
    wood.geometry.dispose();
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
    const oak=bankOak(w,h).place(fitOak(source));
    const {wood:fallback}=dressWindow(room,w,h,magic,null);
    const routes=paths.flatMap(path=>path.shoots.map(s=>s.route).filter(Boolean));
    const ends=()=>routes.map(route=>[route.split,route.getPointAt(0),route.getPointAt(1)]);
    vines.seat([fallback]);
    function checkFlow() {
      for(const route of routes) {
        assert.ok(route.barkEnd>0 && route.barkEnd<route.split);
        assert.equal(route.pulseAt(0),0);
        assert.ok(Math.abs(route.pulseAt(FORK_TIME)-route.barkEnd)<1e-7);
        let last=0;
        for(let i=1;i<128;i++) {
          const d=route.pulseAt(TRAVEL*i/128);
          assert.ok(d>=last && d<1);
          last=d;
        }
        assert.equal(route.pulseAt(TRAVEL),1);
      }
    }
    checkFlow();
    const before=position.array.slice(),joints=joint.array.slice(),tips=ends(),count=geo.drawRange.count;
    const progress=magic.unfurled.value.slice();
    vines.seat([oak]);
    checkFlow();
    const centres=joint.array.slice(),vertices=position.array.slice();
    const directRoom=new Group(),direct=growGarden(directRoom,gardenPaths(w,h),magic,null);
    direct.seat([oak]);
    const fitted=directRoom.getObjectByName('Bellflower vines').geometry.attributes;
    assert.deepEqual(vertices,fitted.position.array);
    assert.deepEqual(centres,fitted.joint.array);
    assert.notDeepEqual(vertices,before);
    vines.seat([fallback]);
    assert.deepEqual(position.array,before);
    assert.deepEqual(joint.array,joints);
    vines.seat([oak]);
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
