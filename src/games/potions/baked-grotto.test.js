import test from 'node:test';
import assert from 'node:assert/strict';
import { BoxGeometry, BufferGeometry, Float32BufferAttribute, Group, Mesh, MeshBasicMaterial, Texture, Vector3 } from 'three';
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
  for(const mode of ['missing','failed','partial','corrupt','exit','late','seat failure']) {
    const room=new Group(),edge=new Mesh(),stone=new Mesh();
    room.add(edge,stone);
    const w=1.85,h=1.3,fit=caveLayout(w,h);
    const scene={stone,geo:stone.geometry,fit,anchors:fit.anchors};
    const magic={home:{value:new Vector3(.97,0,.055)},bakedOak:{value:false}};
    const oak=new BoxGeometry(.34,1.3,.15),parts=rocks();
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
    assert.equal(edge.parent===room,!installed);
    assert.equal(seat===edge.geometry,!installed);
    if(installed) {
      assert.equal(released,0);
      assert.equal(scene.anchors.oak.wood,seat);
    }
    op.dispose();
    await Promise.resolve();
    assert.equal(released,1);
  }
});
