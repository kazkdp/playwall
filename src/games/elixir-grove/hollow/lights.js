// Where the orbs go (Kas picked "lights far away", 2026-12-17). Far off
// on a dark hillside a few lanterns already glow. Each orb a bird brings
// is released at the perch and floats away into the dark until it settles
// among them as one more light in its own colour. It never ends. Undo
// takes the orb or its light back. Dust motes drift in the near hollow.
import {
  Color, CustomBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor,
  PlaneGeometry, ShaderMaterial, Vector3, ZeroFactor,
} from 'three';
import { EYE, ridge } from './shared.js';

const { min, max, sin, cos } = Math;
const smooth = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

export const FLIGHT = 8;          // s from the perch to the hillside
export const VILLAGE = { az: -.18, width: .55, distance: 115 };
const LOCALS = 34, SLOTS = 96, TRAIL = 10, MOTES = 36;

const rng = seed => () => ((seed = seed * 16807 % 2147483647) / 2147483647);

// Spots on the far hillside, as seen from a standing eye in front of the
// wall. The first ones are central and easy to follow; later ones spread.
export function villageSpots(eye, count, seed = 5) {
  const rand = rng(seed), spots = [];
  for (let i = 0; i < count; i++) {
    const spread = .25 + .75 * min(1, i / 40);
    const az = VILLAGE.az + (rand() * 2 - 1) * VILLAGE.width * spread;
    const el = ridge(az) - .006 - rand() * .05 * (.5 + spread);
    const d = VILLAGE.distance * (.85 + rand() * .3);
    spots.push(new Vector3(sin(az) * cos(el), sin(el), -cos(az) * cos(el)).multiplyScalar(d).add(eye));
  }
  return spots;
}

// Pure bookkeeping, unit-tested: each orb takes the next free spot; undo frees it.
export function lightLog(slots = SLOTS) {
  const used = new Map();   // id -> {slot, hex, age}
  return {
    used,
    deliver(hex, id) {
      const taken = new Set([...used.values()].map(l => l.slot));
      let slot = 0;
      while (taken.has(slot) && slot < slots) slot++;
      // Past the last spot the oldest light passes its place on.
      if (slot >= slots) {
        const [oldest] = used.keys();
        slot = used.get(oldest).slot;
        used.delete(oldest);
      }
      const light = { slot, hex, age: 0 };
      used.set(id, light);
      return light;
    },
    recall(id) {
      const light = used.get(id) ?? null;
      used.delete(id);
      return light;
    },
  };
}

// Arc from the perch: a lift out of the hollow, then a long falling glide.
export function floatPath(from, to, t, out = new Vector3()) {
  const lift = from.clone().lerp(to, .22);
  lift.y = max(from.y, to.y) + 2.5;
  const a = 1 - t;
  return out.set(0, 0, 0).addScaledVector(from, a * a).addScaledVector(lift, 2 * a * t).addScaledVector(to, t * t);
}

export function createLights(root, u, perch, eye, w, h, chime) {
  const CAP = LOCALS + SLOTS + 4 * TRAIL + MOTES;
  const geo = new PlaneGeometry(1, 1);
  const col = new Float32Array(CAP * 4);
  geo.setAttribute('glowCol', new InstancedBufferAttribute(col, 4));
  const mat = new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
    // Pure additive light: never darkens or hides the room.
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: /* glsl */ `
      attribute vec4 glowCol;
      varying vec3 vWorld, vEye;
      varying vec4 vCol;
      varying vec2 vQ;
      void main(){
        vec3 c=instanceMatrix[3].xyz;
        float s=instanceMatrix[0][0];
        vWorld=c; vCol=glowCol; vQ=position.xy*2.;
        ${EYE}
        vec4 mv=modelViewMatrix*vec4(c,1.);
        mv.xy+=position.xy*s;
        gl_Position=projectionMatrix*mv;
      }`,
    fragmentShader: /* glsl */ `
      uniform vec2 wallSize;
      uniform vec3 arch;
      varying vec3 vWorld, vEye;
      varying vec4 vCol;
      varying vec2 vQ;
      void main(){
        if(vEye.z<=.01) discard;
        vec3 hit=mix(vEye,vWorld,vEye.z/(vEye.z-vWorld.z));
        float a=hit.x/arch.x;
        if(abs(a)>1. || hit.y < -wallSize.y*.5 || hit.y > arch.y-arch.z*a*a) discard;
        float r=dot(vQ,vQ);
        float k=exp(-r*7.)+.3*exp(-r*1.6);
        gl_FragColor=vec4(vCol.rgb*vCol.a*k,0.);
      }`,
  });
  const mesh = new InstancedMesh(geo, mat, CAP);
  mesh.name = 'Far lights';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  root.add(mesh);

  const spots = villageSpots(eye, LOCALS + SLOTS);
  const locals = spots.slice(0, LOCALS), mine = spots.slice(LOCALS);
  u.village.value.set(VILLAGE.az, ridge(VILLAGE.az), VILLAGE.width);
  const log = lightLog(SLOTS);
  const rand = rng(91);
  const warm = Array.from({ length: LOCALS }, () => new Color().setHSL(.07 + rand() * .06, .85, .55 + rand() * .15));
  const phase = Array.from({ length: LOCALS + SLOTS }, () => rand() * 6.28);
  const motes = Array.from({ length: MOTES }, () => new Vector3(
    (rand() * 2 - 1) * (w * .5 + .2), -h * .5 + rand() * (h + .3), -.3 - rand() * 2.6));
  const m = new Matrix4(), p = new Vector3(), tint = new Color(), white = new Color(1, .93, .8);
  let n = 0, chimes = 0;
  function put(pos, size, c, a) {
    if (n >= CAP || a <= .002) return;
    m.makeScale(size, size, size).setPosition(pos);
    mesh.setMatrixAt(n, m);
    col[n * 4] = c.r; col[n * 4 + 1] = c.g; col[n * 4 + 2] = c.b; col[n * 4 + 3] = a;
    n++;
  }
  return {
    deliver: (hex, id) => log.deliver(hex, id),
    recall: id => log.recall(id),
    get count() { return log.used.size; },
    update(dt) {
      n = 0;
      const t = u.time.value;
      // Lanterns that were already there, gently flickering.
      locals.forEach((s, i) => put(s, .9, warm[i], .55 + .2 * sin(t * 1.7 + phase[i])));
      for (const light of log.used.values()) {
        const was = light.age;
        light.age += dt;
        const to = mine[light.slot];
        tint.setHex(light.hex);
        if (light.age < FLIGHT) {
          const k = light.age / FLIGHT;
          // Quick lift out of the hollow, slow arrival.
          const s = 1 - Math.pow(1 - k, 2.2);
          for (let j = 0; j < TRAIL; j++) {
            const sj = s - j * .006;
            if (sj < 0) break;
            floatPath(perch, to, sj, p);
            const dist = p.distanceTo(eye);
            const size = (.05 + .0035 * dist) * (j ? .7 * (1 - j / TRAIL) : 1);
            put(p, size, j ? tint : white.clone().lerp(tint, .6), (j ? .45 * (1 - j / TRAIL) : 1.5) * min(1, light.age * 4));
          }
          continue;
        }
        if (was < FLIGHT) chime?.(chimes++);
        // Settled: a bloom, then a steady light in its colour.
        const settle = light.age - FLIGHT;
        const bloom = max(0, 1 - settle / 1.6);
        put(to, 1.3 + 2.5 * bloom, tint, (.9 + .15 * sin(t * 1.3 + phase[LOCALS + light.slot])) * (1 + 1.5 * bloom));
      }
      // Dust in the near hollow catching a little light.
      motes.forEach((q, i) => {
        p.set(q.x + .05 * sin(t * .21 + i), q.y + ((t * .012 + i * .37) % 1) * .25 - .12, q.z + .04 * cos(t * .17 + i));
        put(p, .012, white, .22 * (.5 + .5 * sin(t * .9 + i * 2.3)));
      });
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      geo.attributes.glowCol.needsUpdate = true;
    },
  };
}

