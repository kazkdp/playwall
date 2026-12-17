// What the birds' orbs are for: each delivered orb sails from the perch
// over the treetops to the next lantern tree, which wakes and glows in its
// colour. A few of its fireflies then drift back through the hole into
// the room. Undo recalls the orb and puts the tree back as it was.
import {
  Color, CustomBlending, InstancedBufferAttribute, InstancedMesh, Matrix4, OneFactor,
  PlaneGeometry, ShaderMaterial, Vector3, ZeroFactor,
} from 'three';
import { EYE, LANTERN_TREES } from './shared.js';

const { min, max, sin, cos } = Math;
const ease = t => { t = min(1, max(0, t)); return t * t * (3 - 2 * t); };

export const FLIGHT_TIME = d => 4.2 + d * .045;
export const WAKE_TIME = 1.6;
const FIREFLIES = 5, FIREFLY_TIME = 5.5;

// Pure bookkeeping, unit-tested: which tree each orb wakes, and undo.
export function lanternLog(trees = LANTERN_TREES) {
  const lit = Array.from({ length: trees }, () => ({ hex: 0, k: 0 }));
  const trips = new Map();
  let next = 0;
  return {
    lit,
    deliver(hex, id) {
      const tree = next;
      next = (next + 1) % trees;
      trips.set(id, { id, tree, hex, prev: { ...lit[tree] }, age: 0, landed: false });
      return trips.get(id);
    },
    land(trip) {
      trip.landed = true;
      lit[trip.tree] = { hex: trip.hex, k: 1 };
    },
    recall(id) {
      const trip = trips.get(id);
      if (!trip) return null;
      trips.delete(id);
      if (trip.landed) lit[trip.tree] = trip.prev;
      next = trip.tree;
      return trip;
    },
    trips,
  };
}

// Point on the arc from the perch over the canopy to a lantern.
export function orbPath(from, to, t, out = new Vector3()) {
  const d = from.distanceTo(to);
  const mid = from.clone().lerp(to, .5);
  mid.y = max(from.y, to.y) + 1.2 + d * .12;
  const a = 1 - t;
  return out.set(0, 0, 0).addScaledVector(from, a * a).addScaledVector(mid, 2 * a * t).addScaledVector(to, t * t);
}

export function createLights(root, u, perch, w, h) {
  const CAP = 4 * 12 + LANTERN_TREES + 4 * FIREFLIES;
  const geo = new PlaneGeometry(1, 1);
  const col = new Float32Array(CAP * 4);
  geo.setAttribute('glowCol', new InstancedBufferAttribute(col, 4));
  const mat = new ShaderMaterial({
    uniforms: u, transparent: true, depthWrite: false,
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
        // Behind the wall only through the hole; in the room, anywhere.
        if(vWorld.z<0.) {
          if(vEye.z<=.01) discard;
          vec3 hit=mix(vEye,vWorld,vEye.z/(vEye.z-vWorld.z));
          float a=hit.x/arch.x;
          if(abs(a)>1. || hit.y < -wallSize.y*.5 || hit.y > arch.y-arch.z*a*a) discard;
        }
        float r=dot(vQ,vQ);
        float k=exp(-r*5.)+.35*exp(-r*1.3);
        gl_FragColor=vec4(vCol.rgb*vCol.a*k,0.);
      }`,
  });
  const mesh = new InstancedMesh(geo, mat, CAP);
  mesh.name = 'Orbs and lanterns';
  mesh.frustumCulled = false;
  mesh.renderOrder = 5;
  root.add(mesh);

  const log = lanternLog();
  const shown = Array.from({ length: LANTERN_TREES }, () => ({ col: new Color(), k: 0, burst: 0 }));
  const flies = [];
  const m = new Matrix4(), p = new Vector3(), tint = new Color();
  const rand = (() => { let s = 77; return () => ((s = s * 16807 % 2147483647) / 2147483647); })();
  let n = 0;
  function put(pos, size, c, a) {
    if (n >= CAP) return;
    m.makeScale(size, size, size).setPosition(pos);
    mesh.setMatrixAt(n, m);
    col[n * 4] = c.r; col[n * 4 + 1] = c.g; col[n * 4 + 2] = c.b; col[n * 4 + 3] = a;
    n++;
  }
  return {
    deliver(hex, id) { log.deliver(hex, id); },
    recall(id) {
      log.recall(id);
      for (let i = flies.length - 1; i >= 0; i--) if (flies[i].id === id) flies.splice(i, 1);
    },
    update(dt, dusk) {
      n = 0;
      const lanterns = u.lantern.value;
      for (const trip of log.trips.values()) {
        trip.age += dt;
        const to = lanterns[trip.tree], d = perch.distanceTo(to), T = FLIGHT_TIME(d);
        if (!trip.landed && trip.age >= T) {
          log.land(trip);
          shown[trip.tree].burst = 1;
          for (let i = 0; i < FIREFLIES; i++) {
            flies.push({ id: trip.id, hex: trip.hex, age: -i * .35, from: to.clone(),
              via: new Vector3((rand() - .5) * w * .5, (rand() - .2) * h * .5, -2.5 - rand() * 2),
              to: new Vector3((rand() - .5) * w * 1.3, h * .3 + rand() * .5, .35 + rand() * .5) });
          }
        }
        if (trip.landed) continue;
        const t = trip.age / T;
        tint.setHex(trip.hex);
        for (let k = 0; k < 12; k++) {
          const tk = t - k * .012;
          if (tk < 0) break;
          orbPath(perch, to, ease(tk) * .15 + tk * .85, p);
          const size = (.06 + .018 * -p.z) * (k ? .55 * (1 - k / 12) : 1);
          put(p, size, tint, (k ? .5 * (1 - k / 12) : 1.4) * min(1, trip.age * 3));
        }
      }
      // Lantern trees: ease toward their logged colour, with a bloom on waking.
      for (let i = 0; i < LANTERN_TREES; i++) {
        const want = log.lit[i], s = shown[i];
        s.k += ((want.k ? 1 : 0) - s.k) * min(1, dt / WAKE_TIME * 3);
        if (want.k) s.col.lerp(tint.setHex(want.hex), min(1, dt * 2));
        s.burst = max(0, s.burst - dt * .6);
        const g = u.glow.value[i];
        g.set(s.col.r, s.col.g, s.col.b, s.k * (1 + 1.5 * s.burst));
        if (s.k > .02) put(lanterns[i], 2.2 + 3 * s.burst, s.col, s.k * (.35 + .4 * dusk) * (1 + s.burst));
      }
      // Fireflies come home through the hole and fade over the room.
      for (let i = flies.length - 1; i >= 0; i--) {
        const f = flies[i];
        f.age += dt;
        if (f.age >= FIREFLY_TIME) { flies.splice(i, 1); continue; }
        if (f.age < 0) continue;
        const t = f.age / FIREFLY_TIME, a = 1 - t;
        p.set(0, 0, 0).addScaledVector(f.from, a * a).addScaledVector(f.via, 2 * a * t).addScaledVector(f.to, t * t);
        p.x += .05 * sin(f.age * 5 + i); p.y += .04 * cos(f.age * 4 + i);
        const flicker = .6 + .4 * sin(f.age * 13 + i * 2.1);
        put(p, max(.02, .015 + .012 * -p.z), tint.setHex(f.hex), flicker * min(1, f.age * 2) * (1 - ease((t - .75) / .25)));
      }
      mesh.count = n;
      mesh.instanceMatrix.needsUpdate = true;
      geo.attributes.glowCol.needsUpdate = true;
    },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}
