// The pull travels 24 cm in any direction. Keep its glow and the cord
// outside the path of room effects from either side of the play area.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Vector3 } from 'three';
import { homeClearance, sideShoots } from './room-garden.js';

test('Home stays clear in stereo at rest and throughout a pull',()=>{
  for(const w of [.6,1.1,1.85,2.8]) {
    const home=new Vector3(w*.5+.045,-.14,.055);
    for(const lean of [-.30,0,.30]) for(const offset of [-.032,.032]) {
      const eye=new Vector3(lean+offset,.13,.91);
      for(const reach of [0,1]) for(const dir of [
        [0,0,1],[1,0,0],[0,-1,0],[-.7,.7,.3],
      ]) {
        const rim=home.clone().addScaledVector(new Vector3(...dir).normalize(),.064+.24*reach);
        for(const t of [.2,.7,1]) {
          const p=eye.clone().lerp(rim,t);
          assert.equal(homeClearance(p,eye,home,reach),0);
        }
      }
      assert.equal(homeClearance(new Vector3(-.65,.42,.61),eye,home,1),1);
    }
  }
});

test('side growth respects shallow scans, the rack and the Home approach',()=>{
  for(const w of [.6,1.1,1.85,2.8]) for(const side of [-1,1]) {
    const edge=Math.max(.41,w*.5);
    const home=new Vector3(w*.5+.045,-.09,.055);
    const stem=y=>({getPointAt:t=>new Vector3(side*(edge+.12*t),y,.37*t)});
    for(const depth of [.31,1.24,3]) {
      const space={scanned:true,x0:-edge-.3,x1:edge+.3,z1:depth,floorY:-1.49,ceilY:.86};
      const shoots=sideShoots(w,space,side,home,stem(.33));
      if(depth===.31) assert.equal(shoots.length,0);
      else assert.ok(shoots.length);
      for(const shoot of shoots) for(const [x,y,z] of shoot.points) {
        assert.ok(side*x>=.405 && x>=space.x0 && x<=space.x1);
        assert.ok(y>=space.floorY && y<=space.ceilY && z>0 && z<=depth);
        assert.ok(Math.hypot(x-home.x,y-home.y,Math.max(0,z-.36))>.20);
      }
    }
  }
});

test('pendants stay attached overhead, with room for the weight and height of a vial',()=>{
  for(const side of [-1,1]) for(const ceiling of [.88,1.097,1.2,1.56]) {
    const space={scanned:true,x0:-1.4,x1:1.4,z1:2.05,floorY:-1.4,ceilY:ceiling};
    const home=new Vector3(.595,0,.055);
    const crown={getPointAt:t=>new Vector3(side*(.55+.27*t),.34+.17*t,.4*t)};
    const shoots=sideShoots(1.1,space,side,home,crown);
    const tips=shoots.filter(s=>s.slot>=0);
    assert.equal(tips.length,3);
    for(const {points,fork,slot} of shoots){
      assert.deepEqual(points[0],crown.getPointAt(fork).toArray());
      for(const [x,y,z] of points) {
        assert.ok(y>0 && y<=ceiling-.12 && z>0);
        if(Math.abs(x)<.40) assert.ok(y-space.floorY>2.22);
      }
      const [x,y]=points.at(-1);
      if(slot>=0 && Math.abs(x)<.40) assert.ok(y-.026-.140-space.floorY>2.13);
    }
    assert.equal(tips.some(s=>Math.abs(s.points.at(-1)[0])<.40),ceiling>1);
  }
});
