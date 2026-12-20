import * as T from 'three';
import { MAX_BLOCKS } from './collapse.js';
import { gloss, pool, PAT } from './art.js';
import { recipes, pastry } from './pastry.js';
import { glaze } from './glaze.js';

const SHAPES = Object.keys(recipes);
export const FOODS = SHAPES.filter(name => name !== 'mapleStack');
export const BUILD = 1.4;

// Stack-drop order: every piece lands bottom to top, then springs.
export function landing(blocks) {
  const order = blocks.map((b, i) => i).sort((a, b) => (blocks[a].y - blocks[a].hy) -
    (blocks[b].y - blocks[b].hy) || a - b);
  const times = new Float32Array(blocks.length);
  order.forEach((id, rank) => { times[id] = .2 + 1.0 * rank / Math.max(1, blocks.length - 1); });
  return times;
}

// Painted contact shadows and syrup splats share one transparent stream.
export function stains(root, floor, mood, glass, half) {
  const mat = gloss(mood, glass, { transparent: true, vertexColors: false });
  const marks = pool(root, new T.PlaneGeometry(1, 1), mat, 104 + MAX_BLOCKS + 24 + 72);
  marks.mesh.renderOrder = 2;
  marks.mesh.name = 'Stains';
  const splats = Array.from({ length: 104 }, () => ({ x: 0, z: 0, r: 0, color: new T.Color(), cos:1, sin:0, aspect:1, age:0, fade:false }));
  const glassDrops = Array.from({length:6}, () => ({x:0,y:0,r:0,color:0,age:2}));
  const flat = new T.Matrix4(), shade = new T.Color(0x331529);
  let cursor = 0, pane = 0;
  return {
    get count() { return marks.mesh.count; },
    splat(x, z, r, color, vx = 0, vz = 0) {
      const s = splats[cursor];
      cursor = (cursor + 1) % splats.length;
      s.x = x; s.z = z; s.color.setHex(color);
      const speed = Math.min(1, Math.hypot(vx,vz)*.55);
      const angle = speed > .12 ? Math.atan2(-vz,vx) : cursor * 2.4;
      s.cos = Math.cos(angle); s.sin = Math.sin(angle);
      s.r = Math.min(r*(1+.46*speed),half-Math.abs(x),-.55-z,z+2.45);
      s.aspect = .93-.37*speed;
      s.age = 0; s.fade = false;
    },
    glassDrop(x,y,r,color) {
      // Keep the central hand/ball lane clear, even on a tiny wall.
      if (Math.abs(x)<.17) return;
      const drop=glassDrops[pane++ % glassDrops.length];
      drop.x=x; drop.y=y; drop.r=Math.min(.045,r); drop.color=color; drop.age=0;
    },
    reset() {
      for (const s of splats) { s.fade = true; s.age = 0; }
      for (const d of glassDrops) d.age = 2;
    },
    begin(dt) {
      marks.clear();
      for (let i=0;i<glassDrops.length;i++) {
        const d=glassDrops[i];
        if (d.age>=1) continue;
        const t=d.age=Math.min(1,d.age+dt*.86);
        const w=d.r*Math.min(1,(1-t)*4);
        marks.put(d.x,d.y-.12*t*t,-.006,w*2.2,w*(2.1+2*t),1,d.color,0,0,i,null,PAT.splat+i*.0625);
        marks.put(d.x,d.y-.068*t*t,-.007,w*.58,w+.138*t*t,1,d.color,0,0,0,null,PAT.streak);
      }
      for (let i = 0; i < splats.length; i++) {
        const s = splats[i];
        if (s.r <= 0) continue;
        s.age += dt;
        if (s.fade && s.age >= .41) { s.r = 0; continue; }
        const spread = s.fade ? 1-s.age/.41 : s.age > .42 ? 1 : 1-Math.exp(-20*s.age)*Math.cos(20*s.age);
        const r = s.r * 2 * spread, c=r*s.cos, a=r*s.sin;
        flat.set(c,-a*s.aspect,0,s.x, 0,0,1,floor+.003, -a,-c*s.aspect,0,s.z, 0,0,0,1);
        marks.putMatrix(flat,s.color,PAT.splat + (i%8)*.0625);
      }
    },
    shadow(x, z, r, depth = r) {
      const extent = Math.min(r, half - Math.abs(x));
      depth = Math.min(depth, z + 2.45, -.55 - z);
      if (extent <= 0 || depth <= 0) return;
      flat.set(extent*2,0,0,x, 0,0,1,floor+.002, 0,-depth*2,0,z, 0,0,0,1);
      marks.putMatrix(flat,shade,PAT.shadow);
    },
    flush() { marks.flush(); },
  };
}

export function snacks(root, floor, mood, glass, marks) {
  const streams = {}, material = glaze(mood, glass);
  for (const shape of SHAPES) {
    streams[shape] = pool(root, pastry(shape), material, MAX_BLOCKS);
    streams[shape].mesh.name = 'Food-' + shape;
  }
  const tint = new T.Color(), flash = new T.Color(0xffffff);
  const pose = new T.Object3D();
  // Only the visible skin yields. Collision extents and support stay fixed.
  const kicked = new Float64Array(MAX_BLOCKS);
  const crushSpan = new Float32Array(MAX_BLOCKS);
  function draw(blocks, times, age, time, excite) {
    for (let i = 0; i < SHAPES.length; i++) streams[SHAPES[i]].clear();
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      const since = time - kicked[b.id], span = crushSpan[b.id];
      if (b.gone && since >= span) continue;
      const skin = b.skin ?? b.food;
      const top = skin === 'pancake' && !b.supports.length;
      const stream = streams[top ? 'mapleStack' : skin];
      const land = times ? times[i] : 0;
      let y = b.y, sy = 1, sxz = 1;
      if (age < BUILD + .6) {
        if (age < land - .26) continue;
        if (age < land) {
          const u = (age - land + .26) / .26;
          y += .95 * (1 - u * u);
          sy = 1.18; sxz = .9;
        } else {
          const k = age - land, e = Math.exp(-8 * k) * Math.cos(23 * k);
          sy = 1 - .34 * e; sxz = 1 + .2 * e;
        }
      }
      if (!b.gone && b.awake && since < .46) {
        const softness = b.food === 'jello' ? .39 : b.food === 'soda' || b.food === 'candybar' ? .05 : .21;
        const compression = softness * Math.sin(since * 36) * Math.exp(-10 * since);
        sy *= 1 - compression;
        sxz /= Math.sqrt(1 - compression);
      }
      let x = b.x, rz = b.rz;
      if (!b.awake && age >= BUILD) {
        // Top-heavy living wobble: the higher the piece, the wider it sways.
        const lift = Math.max(0, b.y - floor), sway = (.018 + .03 * excite) * lift * lift;
        const phase = time * (2.2 + .4 * Math.sin(b.x * 3)) + b.z * 1.7 + b.x;
        x += sway * Math.sin(phase);
        rz -= sway * 1.6 * Math.cos(phase);
      }
      const k = b.eat > 0 ? Math.max(0, 1 - b.eat) : 1;
      if (k < .02) continue;
      if (b.kind === 'keg' && b.fuse > 0) {
        const u = 1 - b.fuse / .24, pulse = 1 + .16 * Math.sin(u * 24);
        sy *= pulse; sxz /= Math.sqrt(pulse);
        tint.setHex(b.color).lerp(flash, u * u);
      } else tint.setHex(b.color);
      if (b.kind === 'rotor') rz = b.rz;
      pose.position.set(x, y - (1 - sy) * b.hy, b.z);
      // Rotate round layers independently so crusts and syrup do not tile.
      const angle = top ? .19 * Math.sin(b.id) : skin === 'shortcake' ? .305*Math.sin(1.7*b.id)
        : b.food === 'pancake' || b.food === 'syrup' ? b.id * 2.4 : 0;
      pose.rotation.set(b.rx, b.ry + angle, rz);
      pose.scale.set(b.w * sxz * k, b.h * sy * k, b.d * sxz * k);
      pose.updateMatrix();
      let finish = 0;
      if (b.gone) {
        // Only a few frames of skin after contact. Deform in stroke space
        // so even randomly rotated layers compress along the same vector.
        const t = since / span, m = pose.matrix.elements;
        const inv = 1 / Math.max(.01, Math.hypot(b.vx,b.vz));
        const nx = b.vx*inv, nz = b.vz*inv;
        const squeeze = (b.food === 'jello' ? .55 : .36) * t * (2 - t);
        for (let col=0; col<12; col+=4) {
          const along = (m[col]*nx + m[col+2]*nz) * squeeze;
          m[col] -= nx * along;
          m[col+1] *= 1 + .55*squeeze;
          m[col+2] -= nz * along;
        }
        m[12] += b.vx*.02*t;
        m[14] += b.vz*.02*t;
        finish = t < .55 ? 2 : 1;
      }
      stream.putMatrix(pose.matrix, tint, finish + (b.id * .618034) % 1);
      if (marks && y - b.hy < floor + .05 && b.z < -.6 && b.z > -2.4 && k > .5) {
        marks.shadow(x, b.z, b.hx * 1.43, b.hz * 1.43);
      }
    }
    for (let i = 0; i < SHAPES.length; i++) streams[SHAPES[i]].flush();
  }
  draw.reset = () => { kicked.fill(0); crushSpan.fill(0); };
  draw.crush = (b, time) => {
    kicked[b.id] = time;
    crushSpan[b.id] = b.food === 'jello' ? .058 : b.food === 'wafer' ? .032 : .043;
    return time + crushSpan[b.id];
  };
  draw.kick = (block, time) => { kicked[block.id] = time; };
  return draw;
}
