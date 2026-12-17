import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, DoubleSide, Line3, Mesh, MeshBasicMaterial, Ray, Raycaster, Vector3 } from 'three';
import { glassvineFit, shootBase } from './glassvine-fit.js';
import { windowGeometry } from './wizard-window.js';
import { heartGeometry } from './glassvine-heart.js';
import { computeRackLayout } from './layout.js';
import { wetlandFit } from './wetlands/passage.js';
import { gardenPaths } from './vines.js';
import { SOIL_TIME, FORK_TIME, TRAVEL } from './vine-routes.js';

const standard=[[.6,.4],[1.1,.66],[1.85,1.3]];
const openings=[...standard,[1.2,1.2],[1.5,1.5],[1.8,1.8],[.6,1.8],[.7,1.6],[.819,.639],[.82,.639],[.82,.64],
  [1.18,1.3],[1.34,.92],[2.8,.4],[2.8,1.8]];

test('the window, Heart and stalk clear the jet, courier approach and glass through the whole opening stroke',()=>{
  for(const [w,h] of openings) {
    for(const plant of [glassvineFit(w,h),glassvineFit(w,h,
      {floorY:-h/2,scanned:true,z1:1.6},new Vector3(0,1.6-h/2,1.2))]) {
      const {heart,scale}=plant;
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
      for(const geo of [heartGeometry(plant),windowGeometry(w,h)]) {
        const {position,release}=geo.attributes;
        const p=new Vector3(),dp=new Vector3(),bounds=new Box3();
        for(let i=0;i<geo.index.count;i+=3) {
          bounds.makeEmpty();
          for(let j=0;j<3;j++) {
            const k=geo.index.getX(i+j);
            p.fromBufferAttribute(position,k);
            bounds.expandByPoint(p);
            if(release) bounds.expandByPoint(p.add(dp.fromBufferAttribute(release,k)));
          }
          const hit=zones.findIndex(zone=>zone.intersectsBox(bounds));
          assert.equal(hit,-1,'blocked '+(['jet','flight'][hit]??'glass')+' at '+[w,h,i]);
        }
        geo.dispose();
      }
    }
  }
});

test('the floating rows leave both eyes a view of the Heart and falling jet',()=>{
  for(const [w,h] of openings) {
    const {heart}=glassvineFit(w,h);
    for(const eyeY of [0,.12,.22]) for(let n=3;n<=8;n++) {
      const {slots}=computeRackLayout(n,w,h,eyeY);
      for(const eyeX of [-.032,.032]) for(const eyeZ of [1.1,1.55,1.85]) {
        const eye=new Vector3(eyeX,eyeY,eyeZ);
        for(const slot of slots) {
          const t=(eyeZ-slot.z)/(eyeZ-heart.z);
          const ray=eye.clone().lerp(heart,t);
          if(Math.abs(ray.x-slot.x)>.0345*slot.scale) continue;
          assert.ok(ray.y+.08*t<slot.y-.114*slot.scale || ray.y>slot.y+.136*slot.scale,
            'obstructed pour at '+[w,h,n,eyeX,eyeY,eyeZ]);
        }
      }
    }
  }
});

test('floor fit protects the first 8 cm of pour for both eyes without moving the rack',()=>{
  const p=new Vector3(),segment=new Line3(),nearest=new Vector3(),ray=new Ray();
  for(const size of [1.2,1.5,1.8]) for(const height of [1.10,1.35,1.6,1.75]) {
    for(const distance of [.9,1.2,1.55]) {
      const eye=new Vector3(0,height-size/2,distance);
      const bounds={scanned:true,z1:1.6,floorY:-size/2};
      const {heart}=glassvineFit(size,size,bounds,eye);
      assert.ok(heart.z>=.18 && heart.z<=.42);
      for(let n=3;n<=8;n++) {
        const {slots}=computeRackLayout(n,size,size,eye.y);
        for(const x of [-.032,.032]) for(let j=0;j<=8;j++) {
          ray.origin.copy(eye).x=x;
          ray.direction.copy(heart).add(p.set(0,j*.01,0)).sub(ray.origin).normalize();
          for(const s of slots) {
            // Restrict to the glass height, then measure horizontal distance.
            ray.at((s.y-.114*s.scale-eye.y)/ray.direction.y,segment.start);
            ray.at((s.y+.136*s.scale-eye.y)/ray.direction.y,segment.end);
            segment.start.y=segment.end.y=0;
            p.set(s.x,0,s.z);
            segment.closestPointToPoint(p,true,nearest);
            assert.ok(nearest.distanceTo(p)>.0345*s.scale,'blocked '+[size,height,distance,n,x,j]);
          }
        }
      }
    }
  }
});

test('the Heart stays above the sill and respects a shallow scan or raised opening',()=>{
  const eye=new Vector3(0,.85,1.2);
  for(const [w,h] of openings) for(const raised of [0,.56]) {
    const plant=glassvineFit(w,h,{scanned:true,z1:.31,floorY:-h/2-raised},eye);
    if(raised) assert.ok(plant.heart.z<=.08);
    const g=heartGeometry(plant),{position,release}=g.attributes;
    for(let i=0;i<position.count;i++) for(const t of [0,1]) {
      const z=position.getZ(i)+t*release.getZ(i);
      if(z<0) continue;
      assert.ok(z<.31 && position.getY(i)+t*release.getY(i)>-h*.5);
    }
    g.dispose();
  }
});

test('both eyes can see the handoff past the Heart and its stalk',()=>{
  const material=new MeshBasicMaterial({side:DoubleSide});
  for(const [w,h] of standard) {
    const {perch}=wetlandFit(w,h).destination;
    const plants=new Mesh(heartGeometry(glassvineFit(w,h)),material);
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

test('each dose travels from the Heart through one shared soil joint to the pendant on one clock',()=>{
  for(const [w,h] of openings) for(const {side,shoots} of gardenPaths(w,h)) {
    const {heel,soil}=glassvineFit(w,h);
    for(const {route,path} of shoots) {
      if(!route) continue;
      assert.ok(route.getPointAt(0).distanceTo(heel)<1e-6);
      assert.ok(route.getPointAt(route.pulseAt(SOIL_TIME)).distanceTo(soil)<1e-6);
      assert.ok(soil.z<0 && heel.z>0);
      for(const u of [.12,.38,.72,.95]) {
        const d=route.soil+(route.riseEnd-route.soil)*u;
        assert.ok(route.getPointAt(d).distanceTo(route.climb.getPointAt(u))<1e-6);
      }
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
