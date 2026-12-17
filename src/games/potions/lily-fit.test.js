import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, DoubleSide, Mesh, MeshBasicMaterial, Raycaster, Vector3 } from 'three';
import { lilyFit, shootBase } from './lily-fit.js';
import { lilyGeometry } from './receiving-lily.js';
import { computeRackLayout } from './layout.js';
import { wetlandFit } from './wetlands/passage.js';
import { gardenPaths } from './vines.js';
import { FORK_TIME, TRAVEL } from './vine-routes.js';

const standard=[[.6,.4],[1.1,.66],[1.85,1.3]];
const openings=[...standard,[.6,1.8],[.7,1.6],[.819,.639],[.82,.639],[.82,.64],
  [1.18,1.3],[1.34,.92],[2.8,.4],[2.8,1.8]];

test('the receiving flower clears the jet, courier approach and glass through the whole opening stroke',()=>{
  for(const [w,h] of openings) {
    const {heart,scale}=lilyFit(w,h);
    const jet=new Box3().setFromCenterAndSize(heart.clone().add(new Vector3(0,.084,0)),
      new Vector3(.062*scale,.168,.062*scale));
    const approach=new Box3().setFromCenterAndSize(new Vector3(...wetlandFit(w,h).anchors.rightFlight),
      new Vector3(.16,.13,.14));
    const zones=[jet,approach];
    // Include every possible slot height between seated and standing.
    for(let n=3;n<=8;n++) {
      const lo=computeRackLayout(n,w,h,-2).slots;
      computeRackLayout(n,w,h,2).slots.forEach(({x,y,z,scale},i)=>{
        const r=.0375*scale;
        zones.push(new Box3(new Vector3(x-r,lo[i].y-.114*scale,z-r),
          new Vector3(x+r,y+.142*scale,z+r)));
      });
    }
    const geo=lilyGeometry(w,h),{position,release,organ}=geo.attributes;
    const p=new Vector3(),dp=new Vector3(),bounds=new Box3();
    for(let i=0;i<geo.index.count;i+=3) {
      bounds.makeEmpty();
      for(let j=0;j<3;j++) {
        const k=geo.index.getX(i+j);
        p.fromBufferAttribute(position,k);
        bounds.expandByPoint(p);
        bounds.expandByPoint(p.add(dp.fromBufferAttribute(release,k)));
      }
      // Only the reed blades have additional lateral sway.
      if(organ.getZ(geo.index.getX(i))>3.5) {
        bounds.min.x-=.014*scale;
        bounds.max.x+=.014*scale;
      }
      const hit=zones.findIndex(zone=>zone.intersectsBox(bounds));
      assert.equal(hit,-1,'blocked '+(['jet','flight'][hit]??'glass')+' at '+[w,h,i]);
    }
    geo.dispose();
  }
});

test('both eyes can see the handoff past the receiving flower and the far reeds',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  for(const [w,h] of standard) {
    const {perch}=wetlandFit(w,h).destination;
    const plants=new Mesh(lilyGeometry(w,h),material);
    for(const lean of [-.28,0,.28]) for(const eye of [-.032,.032]) for(const z of [1.1,1.55]) {
      const origin=new Vector3(lean+eye,.12,z);
      const toward=perch.clone().sub(origin);
      const ray=new Raycaster(origin,toward.clone().normalize(),0,toward.length());
      assert.equal(ray.intersectObject(plants).length,0,'blocked delivery at '+[w,h,lean,eye,z]);
    }
    plants.geometry.dispose();
  }
  material.dispose();
});

test('each dose travels from the cup through its own bank to the pendant on one clock',()=>{
  for(const [w,h] of openings) for(const {side,shoots} of gardenPaths(w,h)) {
    const {heart,scale,water}=lilyFit(w,h);
    for(const {route,path} of shoots) {
      if(!route) continue;
      assert.ok(route.getPointAt(0).distanceTo(heart)<.08*scale);
      assert.equal(route.riseStart>0,side>0);
      if(side>0) assert.ok(Math.abs(route.getPointAt(route.riseStart).y-water)<.003);
      assert.equal(route.pulseAt(.19),0);
      assert.equal(route.pulseAt(FORK_TIME),route.riseEnd);
      assert.ok(route.getPointAt(route.riseEnd).distanceTo(shootBase(w,h,side))<.004);
      let last=0;
      for(let i=1;i<=256;i++) {
        const d=route.pulseAt(.19+(TRAVEL-.19)*i/256);
        assert.ok(d>last);
        last=d;
      }
      assert.equal(last,1);
      assert.ok(route.getPointAt(last).distanceTo(path.getPointAt(1))<1e-6);
    }
  }
});
