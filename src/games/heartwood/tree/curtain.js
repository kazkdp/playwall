// Getting enclosed, level by level: strands of leafy vine hang from the
// ceiling around the player and lengthen with each level until the player
// stands inside the tree. They wrap round from the tree's sides first.
// Safety (Kas's rules): never lower than LOWEST above the floor, so the
// floor and the way around the room stay in view; never in the view between
// the player and the tree; and they hang along the real walls when the room
// scan says the room is smaller than the ring.
// One instanced draw: each instance is one leaf and its bit of stem.
import {
  BufferGeometry, Float32BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry,
  Mesh, ShaderMaterial, DoubleSide, Vector3,
} from '@iwsdk/core';
import { WINDOW_LIGHT } from '../lighting.js';

export const LOWEST = 1.15;     // metres above the floor
export const SPACING = .06;    // metres between leaves on a strand
const STRANDS = 110;

// Where the strands hang (pure, unit tested). Wall metres.
export function curtainStrands(space, eye, place, count = STRANDS) {
  const floor = Number.isFinite(space?.floorY) ? space.floorY : -1.4;
  const ceil = Number.isFinite(space?.ceilY) ? space.ceilY : floor + 2.6;
  const stand = new Vector3(eye?.x ?? 0, 0, Math.max(.9, Math.min(1.6, eye?.z ?? 1.2)));
  const box = { x0: (space?.x0 ?? -3) + .08, x1: (space?.x1 ?? 3) - .08, z1: (space?.z1 ?? 3.5) - .08 };
  const toTree = Math.atan2(place.base.x - stand.x, place.base.z - stand.z);
  const out = [];
  let seed = 7;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < count; i++) {
    // Leave the view to the tree clear: 40 degrees either side.
    const u = (i + .5) / count;
    const side = i % 2 ? 1 : -1;
    const a = toTree + side * (Math.PI * 40 / 180 + u * Math.PI * 140 / 180);
    const r = 1.3 + 1.3 * rnd() ** 1.5;
    let x = stand.x + r * Math.sin(a), z = stand.z + r * Math.cos(a);
    // Hang along the real walls when the ring would go through them.
    x = Math.min(box.x1, Math.max(box.x0, x));
    z = Math.min(box.z1, z);
    const top = ceil - .02;
    // The strands nearest the tree come first; the ring closes behind you last.
    out.push({ top: new Vector3(x, top, z), order: u + .12 * rnd(), reach: top - (floor + LOWEST) - .1 * rnd() });
  }
  return out;
}

function leafCard() {
  // A pointed leaf on a short bit of stem, hanging from y = 0 down.
  const p = [], idx = [];
  const add = (x, y, z) => { p.push(x, y, z); return p.length / 3 - 1; };
  const s0 = add(-.002, 0, 0), s1 = add(.002, 0, 0), s2 = add(-.002, -SPACING, 0), s3 = add(.002, -SPACING, 0);
  idx.push(s0, s2, s1, s1, s2, s3);
  const base = add(0, -.01, 0);
  const ring = [];
  for (let k = 0; k <= 8; k++) {
    const t = k / 8, w = Math.sin(Math.PI * t) ** .8 * .022;
    ring.push([add(-w, -.01 - .06 * t, .006 * Math.sin(Math.PI * t)), add(w, -.01 - .06 * t, .006 * Math.sin(Math.PI * t))]);
  }
  for (let k = 0; k < 8; k++) {
    const [a, b] = ring[k], [c, d] = ring[k + 1];
    idx.push(a, c, b, b, c, d);
  }
  idx.push(base, ring[0][0], ring[0][1]);
  const g = new BufferGeometry();
  g.setAttribute('position', new Float32BufferAttribute(p, 3));
  g.setIndex(idx);
  return g;
}

export function createCurtain(stage, magic, space, eye, place) {
  const strands = curtainStrands(space, eye, place);
  const card = leafCard();
  const geo = new InstancedBufferGeometry();
  geo.index = card.index;
  geo.setAttribute('position', card.attributes.position);
  const anchor = [], params = [];
  strands.forEach(({ top, order, reach }, s) => {
    const n = Math.floor(reach / SPACING);
    // Two leaves per node, on opposite sides, so the strands look full.
    for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) {
      anchor.push(top.x, top.y, top.z);
      params.push(i * SPACING + k * .02, order, s * 1.7 + i * 2.39 + k * 3.14, reach);
    }
  });
  geo.setAttribute('anchor', new InstancedBufferAttribute(new Float32Array(anchor), 3));
  geo.setAttribute('leaf', new InstancedBufferAttribute(new Float32Array(params), 4));
  geo.instanceCount = anchor.length / 3;
  const uniforms = { ...magic, curtain: { value: 0 } };
  const mesh = new Mesh(geo, new ShaderMaterial({
    uniforms, side: DoubleSide,
    vertexShader: /* glsl */ `
      ${WINDOW_LIGHT}
      attribute vec3 anchor;
      attribute vec4 leaf;
      uniform float curtain;
      uniform vec3 head;
      varying vec3 colour;
      void main() {
        float drop=leaf.x, order=leaf.y, phase=leaf.z, reach=leaf.w;
        // How far this strand has grown: strands start in order, each takes
        // a fifth of the journey to reach its full length.
        float grown=clamp((curtain-order*.8)/.2,0.,1.)*reach;
        // Each burst pushes a little new growth as its light passes.
        vec3 tree=treeLight(anchor-vec3(0.,drop,0.));
        grown+=.06*min(1.,length(tree));
        float show=smoothstep(drop-.001,drop+.05,grown);
        if(show<=0.) { gl_Position=vec4(0.,0.,2.,1.); colour=vec3(0.); return; }
        // Sway grows down the strand; leaves turn every which way.
        float sway=sin(time*1.1+phase*.3)*.5+wind*1.6;
        float curl=sin(drop*3.1+anchor.x*7.)*.05+sin(drop*7.3+anchor.z*5.)*.02;
        vec3 at=anchor-vec3(-curl,drop,curl*.6)+vec3(sway*.035,0.,cos(time*.8+phase*.2)*.02)*drop;
        float a=phase*2.4+.4*sin(time*1.7+phase);
        mat2 r=mat2(cos(a),sin(a),-sin(a),cos(a));
        vec3 p=position*(.55+.45*show)*(.7+.6*fract(phase*.37));
        p.xz=r*p.xz;
        p.yz=mat2(cos(.35),sin(.35),-sin(.35),cos(.35))*p.yz;
        p+=at;
        float lit=.5+.5*sin(phase*1.3);
        vec3 tint=mix(vec3(.07,.24,.05),vec3(.34,.55,.11),lit*lit)*windowLight(at)*(.55+.25*fract(phase*.71));
        colour=tint+tree*(tint*1.6+.14)+throughLeaf(at,head,tree)*tint*2.;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 colour;
      void main(){
        gl_FragColor=vec4(colour,1.);
        #include <colorspace_fragment>
      }`,
  }));
  mesh.name = 'Hanging vines';
  mesh.frustumCulled = false;
  stage.add(mesh);
  let target = 0;
  return {
    mesh,
    // stage 0..1 (gardenStage of the level).
    setStage(k) { target = Math.max(target, k); },
    // Dev: show a stage at once.
    jump(k) { target = Math.max(target, k); uniforms.curtain.value = k; mesh.visible = k > .001; },
    update(dt, surge) {
      // Growth comes in spurts with the tree's bursts.
      const u = uniforms.curtain;
      u.value = Math.min(target, u.value + dt * (.01 + .12 * Math.min(1, surge)));
      mesh.visible = u.value > .001;
    },
    dispose() { geo.dispose(); card.dispose(); mesh.material.dispose(); mesh.removeFromParent(); },
  };
}
