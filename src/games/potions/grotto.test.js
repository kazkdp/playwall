import test from 'node:test';
import assert from 'node:assert/strict';
import { DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { caveLayout, grottoStone } from './grotto-shape.js';
import { growOak } from './grotto-oak.js';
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
