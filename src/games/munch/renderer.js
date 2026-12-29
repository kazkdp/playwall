import {
  BoxGeometry,
  Color,
  CylinderGeometry,
  DynamicDrawUsage,
  ExtrudeGeometry,
  Group,
  InstancedMesh,
  Matrix4,
  MeshBasicMaterial,
  Object3D,
  PlaneGeometry,
  Shape,
  SphereGeometry,
  TorusGeometry,
  Vector3,
} from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { model } from './toys.js';
import { createPit } from './pit.js';
import { clamp, toLocal } from './room.js';

function paint(mouth, eye, ellipse) {
  const mat = new MeshBasicMaterial({ toneMapped: false });
  mat.onBeforeCompile = (s) => {
    s.uniforms.mouth = { value: mouth };
    s.uniforms.eyeLocal = { value: eye };
    s.uniforms.lipAxis = { value: ellipse };
    s.vertexShader =
      'varying vec3 townPos;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      townPos=(instanceMatrix*vec4(position,1.)).xyz;
      mat3 basis=mat3(instanceMatrix);
      vec3 n=normalize(basis*(normal/max(vec3(.00000001),vec3(dot(basis[0],basis[0]),dot(basis[1],basis[1]),dot(basis[2],basis[2])))));
      float sun=max(0.,dot(n,normalize(vec3(-.49,.84,.38))));
      vColor.rgb*= (.68+.22*n.y+.39*sun)*(.78+.22*smoothstep(.0,.044,townPos.y));
      // A soft lacquer highlight and darker lower faces on turned pieces.
      vColor.rgb+=.077*pow(sun,12.);
      vColor.rgb*=.98+.042*clamp(position.y+.5,0.,1.);
    `,
      );
    s.fragmentShader =
      'varying vec3 townPos;uniform vec3 mouth,eyeLocal,lipAxis;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      if(townPos.y < 0.) {
        vec2 hit=mix(townPos.xz,eyeLocal.xz,-townPos.y/max(.001,eyeLocal.y-townPos.y));
        vec2 d=hit-mouth.xy;
        vec2 q=vec2(dot(d,lipAxis.xy),dot(d,vec2(-lipAxis.y,lipAxis.x))*lipAxis.z);
        if(dot(q,q)>mouth.z*mouth.z) discard;
        diffuseColor.rgb*=1.-smoothstep(.03,.54,-townPos.y);
      }
    `,
      );
  };
  return mat;
}

export function createView(parent) {
  const group = new Group();
  parent.add(group);
  const pit = createPit(group),
    mouth = new Vector3(),
    eye = new Vector3();
  const ellipse = new Vector3(1, 0, 1),
    mat = paint(mouth, eye, ellipse),
    color = new Color(),
    tmp = new Object3D();
  const shade = new MeshBasicMaterial({ transparent: true, depthWrite: false, color: 0x241d32, opacity: 0.29 });
  shade.onBeforeCompile = (s) => {
    s.uniforms.mouth = { value: mouth };
    s.vertexShader =
      'varying vec3 floorPt;\n' +
      s.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nfloorPt=(instanceMatrix*vec4(position,1.)).xyz;',
      );
    s.fragmentShader =
      'varying vec3 floorPt;uniform vec3 mouth;\n' +
      s.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      diffuseColor.a*=(1.-smoothstep(.15,.50,length(vUv-.5)))*smoothstep(mouth.z,mouth.z+.025,distance(floorPt.xz,mouth.xy));
    `,
      );
  };
  shade.defines = { USE_UV: '' };
  const pools = {},
    batches = [];
  function batch(name, geo, n, material = mat) {
    const m = new InstancedMesh(geo, material, n);
    m.name = name;
    m.slots = [];
    m.count = 0;
    m.frustumCulled = false;
    m.instanceMatrix.setUsage(DynamicDrawUsage);
    group.add(m);
    if (material === mat) m.setColorAt(0, color);
    pools[name] = m;
    batches.push(m);
  }
  const profile = new Shape();
  profile.moveTo(-0.5, -0.5);
  profile.lineTo(0.5, -0.5);
  profile.lineTo(0, 0.5);
  batch('gable', new ExtrudeGeometry(profile, { depth: 1, bevelEnabled: false }).translate(0, 0, -0.5), 8);
  batch('box', new BoxGeometry(), 1850);
  batch('pastry', new TorusGeometry(0.5, 0.228, 6, 12), 18);
  batch('soft', new RoundedBoxGeometry(1, 1, 1, 1, 0.14), 450);
  batch('cyl', new CylinderGeometry(0.5, 0.5, 1, 12), 490);
  batch('ball', new SphereGeometry(0.5, 9, 5), 400);
  batch('cone', new CylinderGeometry(0.045, 0.5, 1, 10), 74);
  batch('ring', new TorusGeometry(0.5, 0.024, 6, 36), 8);
  batch('shadow', new PlaneGeometry().rotateX(-Math.PI / 2), 320, shade);
  const fxMat = new MeshBasicMaterial({ toneMapped: false });
  batch('puff', new SphereGeometry(0.5, 7, 5), 44, fxMat);
  const gone = new Matrix4().makeScale(0, 0, 0);
  const puffs = Array.from({ length: 30 }, () => ({ life: 0 }));
  let actors = [],
    cursor = 0,
    tick = 0;
  function bind(g) {
    for (const m of batches) {
      m.count = 0;
      m.slots.length = 0;
    }
    for (const p of puffs) p.life = 0;
    actors = g.items.map((a) => {
      const pieces = [];
      const { root, joints, rig } = model(a, (name, c, o) => {
        const m = pools[name],
          i = m.count++;
        if (i >= m.instanceMatrix.count) throw new Error('Munch capacity ' + name);
        m.setColorAt(i, color.setHex(c));
        const slot = { m, i, o };
        m.slots.push(slot);
        pieces.push(slot);
      });
      return { a, pieces, root, joints, rig, shadow: pools.shadow.count++, dirty: true };
    });
    for (const m of batches) if (m.instanceColor) m.instanceColor.needsUpdate = true;
  }

  // Pack a batch on removal. The last part changes index, including its
  // colour, so sleeping scenery never needs to be rebuilt just to fill a gap.
  function retire({ pieces, shadow }) {
    for (const slot of pieces) {
      const { m, i } = slot,
        last = m.slots.pop();
      m.count--;
      if (i === m.count) continue;
      m.slots[i] = last;
      last.i = i;
      m.instanceMatrix.array.copyWithin(i * 16, m.count * 16, m.count * 16 + 16);
      m.instanceColor.array.copyWithin(i * 3, m.count * 3, m.count * 3 + 3);
      m.instanceColor.needsUpdate = m.instanceMatrix.needsUpdate = true;
    }
    pools.shadow.setMatrixAt(shadow, gone);
    pools.shadow.instanceMatrix.needsUpdate = true;
  }

  function puff(x, y, z, c, size, vx, vy, vz, life, gravity = 0) {
    const p = puffs[cursor];
    cursor = (cursor + 1) % puffs.length;
    p.x = x;
    p.y = y;
    p.z = z;
    p.c = c;
    p.size = size;
    p.vx = vx;
    p.vy = vy;
    p.vz = vz;
    p.life = life;
    p.duration = life;
    p.gravity = gravity;
  }
  function burst(p) {
    for (let i = 0; i < 28; i++) {
      const t = i * 2.4;
      puff(
        p.x,
        0.03,
        p.z,
        [0xff5757, 0xffcf43, 0x43e2d2, 0x458dff][i % 4],
        0.046,
        Math.sin(t) * 0.64,
        1.7 + (i % 5) * 0.22,
        Math.cos(t) * 0.64,
        0.79,
        5.9,
      );
    }
  }
  function dot(x, y, z, d, c, flat = 1) {
    if (pools.puff.count >= pools.puff.instanceMatrix.count) return;
    const m = pools.puff,
      i = m.count++;
    tmp.position.set(x, y, z);
    tmp.scale.set(d, d * flat, d);
    tmp.rotation.set(0, 0, 0);
    tmp.updateMatrix();
    m.setMatrixAt(i, tmp.matrix);
    m.setColorAt(i, color.setHex(c));
  }

  const local = {};
  function draw(g, dt, hand, head, floor) {
    const f = g.frame,
      p = g.pit,
      t = g.time,
      smoke = (tick -= dt) <= 0;
    if (smoke) tick = 0.125;
    group.position.set(f.x, floor, f.z);
    group.rotation.y = f.turn ? Math.PI / 2 : 0;
    group.scale.setScalar(f.scale);
    const pitRoot = pit(p, t);
    const lip = pitRoot.scale,
      angle = pitRoot.rotation.y;
    mouth.set(p.x, p.z, lip.x);
    ellipse.set(Math.cos(angle), -Math.sin(angle), lip.x / lip.z);
    toLocal(f, head.x, head.z, eye);
    eye.y = (head.y - floor) / f.scale;
    pools.puff.count = 0;
    let wobble = 0;
    for (const actor of actors) {
      const { a, root, joints, rig, pieces, shadow } = actor;
      if (a.phase === 'gone') {
        if (!actor.retired) {
          retire(actor);
          actor.retired = true;
        }
        continue;
      }
      const flying = t < a.flight;
      const moving =
        flying ||
        a.near > 0 ||
        a.phase === 'air' ||
        a.phase === 'fall' ||
        a.phase === 'rolling' ||
        a.phase === 'ignite' ||
        a.phase === 'reel' ||
        a.phase === 'timber' ||
        a.phase === 'rescue' ||
        (a.phase === 'live' && (rig.lift || rig.boom || rig.sails || rig.ride || a.site?.kind === 'house')) ||
        (a.phase === 'live' &&
          (a.speed !== undefined ||
            a.site?.phase === 'break' ||
            a.kind === 'wheel' ||
            a.kind === 'jib' ||
            a.kind === 'load'));
      const arrival = clamp((t - a.delay) / 0.24, 0, 1);
      if (!moving && !actor.dirty && arrival === 1) continue;
      actor.dirty = moving || arrival !== 1;
      const hidden = arrival === 0 || a.phase === 'packed';
      if (!hidden) {
        const k = 1 - (1 - arrival) ** 3;
        const sway = a.near * Math.sin(t * 20 + a.id) * (a.phase === 'live' ? 0.046 : 0.012);
        if (a.near && a.fit > p.r) wobble = Math.max(wobble, a.near);
        root.position.set(a.x, a.y + 0.036 * Math.sin(arrival * Math.PI), a.z);
        if (flying) {
          const q = t / a.flight;
          toLocal(f, 0, 0.015, local);
          root.position.set(
            local.x + (a.x - local.x) * q,
            (-floor / f.scale) * (1 - q * q),
            local.z + (a.z - local.z) * q,
          );
        }
        root.scale.setScalar(0.01 * k);
        root.rotation.set(a.pitch, a.yaw, a.roll + sway + (a.speed ? 0.023 * Math.sin(t * 15 + a.id) : 0), 'YXZ');
        if (rig.pistons)
          for (const rod of rig.pistons) {
            rod.position.y = -0.91 * Math.sin(a.spin);
            rod.position.z = 0.91 * Math.cos(a.spin);
          }
        if (rig.cargo) rig.cargo.scale.setScalar(a.empty ? 0.00001 : 1);
        if (rig.lift) {
          const span = a.cable;
          const k = span ? (a.phase === 'reel' ? clamp(1 - a.time / 0.39, 0, 1) : 1) : 0;
          const rise = span ? span.height * 100 + 16 - 44 : 0,
            run = span ? span.length * 100 : 0;
          rig.lift.rotation.y = span?.yaw || 0;
          rig.depot.position.set(0, rise + 28, run);
          rig.depot.scale.setScalar(Math.max(0.00001, k));
          rig.trestle.scale.setScalar(Math.max(0.00001, k));
          rig.line.rotation.x = -Math.atan2(rise, run);
          rig.line.scale.set(k, k, k * Math.hypot(run, rise));
          // Keep the hanging basket off the tabletop even at the upper stop.
          const u = k * (0.5 + 0.39 * Math.cos(t * 1.49)) * Math.max(0, 1 - 13 / Math.max(1, run));
          rig.basket.position.set(0, 34 + rise * u, run * u);
          rig.basket.rotation.x = k * 0.108 * Math.sin(t * 4.5);
        }
        if (rig.ride) rig.ride.rotation.y = 1.65 * t;
        if (rig.sails) rig.sails.rotation.z = -t * 1.44;
        if (rig.drum) rig.drum.rotation.z = a.spin * 0.33;
        if (rig.ladder) {
          rig.ladder.rotation.x = -0.09 - (a.ladder || 0) * 1.37;
          rig.ladder.scale.z = 1 + (a.ladder || 0) * 0.84;
        }
        if (rig.boom) {
          rig.boom.rotation.z = -a.side * (1 - a.signal.arm) * 1.42;
          for (let i = 0; i < 2; i++) {
            const bulb = rig.lamps[i];
            bulb.scale.z = a.signal.closed && Math.floor(t * 6) % 2 === i ? 3.93 : 0.12;
            bulb.updateMatrix();
          }
        }
        if (a.kind === 'wheel') {
          joints[0].rotation.z = a.spin;
          for (let i = 1; i < joints.length; i++)
            joints[i].rotation.z =
              -a.spin - a.roll + Math.sin(t * 3 + i) * (0.061 + (a.phase === 'rolling' ? 0.42 : 0));
        } else if (a.kind === 'track') {
          for (let j = 0; j < joints.length; j++) {
            const sleeper = joints[j],
              q = a.phase === 'fall' ? clamp(a.time / a.duration - 0.11 * j, 0, 1) : 0;
            sleeper.position.y = 0.65 + 6 * Math.sin(q * Math.PI);
            sleeper.rotation.z = (j % 2 ? 1 : -1) * q * 2.7;
            sleeper.updateMatrix();
          }
        } else for (const j of joints) j.rotation.x = a.spin;
        if (a.kind === 'engine' && smoke && a.phase === 'live')
          puff(
            a.x + 0.067 * Math.sin(a.yaw),
            0.203,
            a.z + 0.067 * Math.cos(a.yaw),
            0xfff6dc,
            0.062,
            0,
            0.205,
            0,
            0.64,
          );
        if (a.kind === 'rocket' && a.phase === 'ignite') {
          dot(a.x, a.y, a.z, 0.101, 0xff9f27, 1.36 + 0.42 * Math.sin(t * 46));
          if (smoke) for (const s of [-1, 1]) puff(a.x, 0.035, a.z, 0xffeed7, 0.112, s * 0.28, 0.12, 0, 0.46);
        }
        if (a.kind === 'jib' && a.phase === 'live') {
          const load = a.site.parts[3];
          if (load.phase === 'live') {
            const dy = load.y + 0.101 - a.y;
            dot(load.x, a.y + dy / 2, load.z, 0.005, 0x333749, Math.abs(dy) * 203);
          }
        }
        root.updateMatrixWorld(true);
      }
      for (const b of pieces) {
        b.m.setMatrixAt(b.i, hidden ? gone : b.o.matrixWorld);
        b.m.instanceMatrix.needsUpdate = true;
      }
      const radius = a.fit * (1 - clamp(Math.abs(a.y) * 2, 0, 1)) * arrival;
      const sh = pools.shadow;
      if (flying || hidden || a.kind === 'street' || a.kind === 'track') sh.setMatrixAt(shadow, gone);
      else {
        tmp.position.set(a.x + 0.012, 0.002, a.z - 0.009);
        tmp.rotation.set(0, a.yaw, 0);
        tmp.scale.set(radius * 2.66, 1, radius * (a.route ? 4 : 2.4));
        tmp.updateMatrix();
        sh.setMatrixAt(shadow, tmp.matrix);
      }
      sh.instanceMatrix.needsUpdate = true;
    }
    if (wobble) p.pulse = Math.max(p.pulse, wobble * 0.32);
    for (const q of puffs)
      if (q.life > 0) {
        q.life -= dt;
        q.vy -= q.gravity * dt;
        q.x += q.vx * dt;
        q.y += q.vy * dt;
        q.z += q.vz * dt;
        if (q.y > 0 && q.life > 0)
          dot(q.x, q.y, q.z, q.size * Math.sin((Math.PI * q.life) / q.duration), q.c, q.gravity ? 0.35 : 1);
      }
    if (hand) {
      toLocal(f, hand.x, hand.z, local);
      for (let i = 1; i <= 9; i++) {
        const k = i * 0.093;
        dot(
          p.x + (local.x - p.x) * k,
          ((hand.y - floor) / f.scale) * k,
          p.z + (local.z - p.z) * k,
          0.009,
          0x95eaea,
        );
      }
    }
    pools.puff.instanceMatrix.needsUpdate = true;
    if (pools.puff.instanceColor) pools.puff.instanceColor.needsUpdate = true;
  }
  return { group, bind, draw, burst };
}
