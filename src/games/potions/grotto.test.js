import test from 'node:test';
import assert from 'node:assert/strict';
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { caveLayout, grottoStone } from './grotto-shape.js';
import { growOak } from './grotto-oak.js';
import { treeGarden } from './tree-garden.js';
import { boughY } from './tree-shape.js';
import { computeRackLayout } from './layout.js';

test('both eyes see a closed cave across the opening on a sideways lean',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  const ray=new Raycaster(), target=new Vector3();
  for(const [w,h] of [[1.10,.66],[1.85,1.30]]) {
    const home=new Vector3(w*.5+.045,0,.055);
    const geometry=grottoStone(w,h,null,home,caveLayout(w,h));
    const stone=new Mesh(geometry,material);
    for(const lean of [-.43,.43]) for(const eye of [-.032,.032]) {
      const origin=new Vector3(lean+eye,.06,.87);
      for(const x of [-.36,-.24,0,.24,.36]) for(const y of [-.18,.16]) {
        ray.set(origin,target.set(w*x,h*y,0).sub(origin).normalize());
        assert.ok(ray.intersectObject(stone).length,'exposed passthrough inside cave');
      }
    }
    geometry.dispose();
  }
  material.dispose();
});

test('root flare respects the floor and the lowest back-tier glass across wall sizes',()=>{
  for(const [w,h] of [[.6,.4],[1.1,.66],[1.85,1.30],[2.2,1.5],[2.8,1.80]]) {
    const xyz=[],floorY=-1.4;
    growOak(w,h,{floorY},xyz,[],[],[]);
    const slots=computeRackLayout(8,w,h,-2).slots.filter(slot=>!slot.tier);
    for(let i=0;i<xyz.length;i+=3) {
      const x=xyz[i],y=xyz[i+1],z=xyz[i+2];
      assert.ok(y>=floorY);
      if(z<.0955) continue;
      for(const slot of slots) {
        assert.ok(Math.abs(slot.x-x)>.035 || y<slot.y-.114 || y>slot.y+.142,
          'back glass intersects root at '+[w,h,x,y,z]);
      }
    }
  }
});

test('the progress gems have space to swing in front of both oak forks',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  const ray=new Raycaster(),dir=new Vector3(0,0,-1);
  for(const [w,h] of [[.84,.53],[1.10,.66],[1.45,1.23],[1.85,1.30]]) {
    const xyz=[],uv=[],index=[],tint=[];
    growOak(w,h,null,xyz,uv,index,tint);
    treeGarden(w,h,new Vector3(w/2+.045,0,.055),null,xyz,uv,index,tint,true);
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
    geo.setIndex(index);
    const oak=new Mesh(geo,material);
    const pitch=Math.min(.035,w*.028),r=Math.min(.011,pitch*.34);
    for(let i=0;i<6;i++) {
      const x=(i-2.5)*pitch;
      const y=boughY(x,w,h)-(4+Math.min(i,5-i))*.006-.005-1.44*r;
      for(const shift of [-.009,0,.009]) {
        ray.set(new Vector3(x+shift,y,1),dir);
        const hit=ray.intersectObject(oak)[0];
        assert.ok(!hit || hit.point.z<.065-r,'gem '+i+' intersects wood at '+[w,h]);
      }
    }
    geo.dispose();
  }
  material.dispose();
});
