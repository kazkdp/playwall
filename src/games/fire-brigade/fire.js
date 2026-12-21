import { InstancedMesh, SphereGeometry, ShaderMaterial, DynamicDrawUsage, Object3D, Vector3 } from '@iwsdk/core';
import { clamp } from './flight.js';

// Locations sit immediately outside their receiving surfaces. Each cluster
// participates in the same nearest-hit query as shutters, roofs and walls.
export const sites = [
  ['bakery', 0, -0.024, -0.911, 1.12],
  ['market', -0.258, -0.114, -0.558, 0.82],
  ['chimney', -0.702, 0.32, -0.874, 0.72],
  ['right window', 0.182, -0.036, -0.919, 0.89],
  ['left window', -0.171, -0.02, -0.919, 0.89],
  ['mill', -0.674, 0.004, -0.774, 0.84],
  ['roof', 0.119, 0.233, -0.882, 0.76],
  ['lantern', 0.693, 0.001, -0.788, 0.86],
];

const vertexShader = /* glsl */ `
uniform float time;
varying float height, edge, core;
void main(){
  float id=float(gl_InstanceID);
  float u=position.y*.5+.5;
  float phase=time*(6.4+mod(id,4.)*.94)+id*17.43;
  vec3 p=position;
  p.xz*=1.18-.94*u*u;
  p.y+=.19*u*sin(phase+p.x*2.);
  p.x+=u*u*(.52*sin(phase+u*3.1)+.3*cos(phase*1.53));
  p.z+=u*u*.38*cos(phase*.83);
  vec4 world=modelMatrix*instanceMatrix*vec4(p,1.);
  edge=abs(dot(normalize(cameraPosition-world.xyz),normalize(mat3(modelMatrix)*normal)));
  height=u;
  core=mod(id,2.);
  gl_Position=projectionMatrix*viewMatrix*world;
}`;
const fragmentShader = /* glsl */ `
varying float height,edge,core;
void main(){
  float t=height*.81+(1.-edge)*.34-core*.37;
  vec3 colour=mix(vec3(1.,.98,.56),vec3(1.,.49,.024),smoothstep(.08,.46,t));
  colour=mix(colour,vec3(1.,.042,.006),smoothstep(.45,.96,t));
  gl_FragColor=vec4(colour,1.);
  #include <colorspace_fragment>
}`;

export function fires(inside, uniforms, scene, fx, sound) {
  const tongues = new InstancedMesh(
    new SphereGeometry(1, 9, 9),
    new ShaderMaterial({ uniforms, vertexShader, fragmentShader }),
    36,
  );
  tongues.name = 'Hearth flames';
  tongues.frustumCulled = false;
  tongues.instanceMatrix.setUsage(DynamicDrawUsage);
  inside.add(tongues);
  const object = new Object3D(),
    scratch = new Vector3();
  let stage = 0,
    pause = 0,
    engagement = 0,
    cheer = 0;
  const order = [[0], [1], [2], [3, 4], [5], [6], [7], [0, 3]];
  const clusters = [uniforms.fire, uniforms.secondFire].map((light) => {
    const f = { light, p: new Vector3(), heat: [0, 0, 0], push: 0, smoke: 0, steam: 0, size: 1, level: 0, id: -1 };
    f.box = scene.box('fire', 0, 0, 0, 0.154, 0.139, 0.105, (h, power) => {
      const x = (h.p.x - f.p.x) / f.size;
      for (let i = 0; i < 3; i++) {
        const weight = 1 - 0.73 * clamp(Math.abs(x - (i - 1) * 0.039) / 0.09);
        f.heat[i] = Math.max(0, f.heat[i] - (power * weight * 2.5) / (f.size * f.size));
      }
      f.push = clamp(f.push + h.v.x * power * 0.85 - x * power * 36, -0.55, 0.55);
      if (f.steam <= 0) {
        fx.puff(h.p, 0xfff4e0, 0.046, 0.48);
        f.steam = 0.058;
      }
      sound.hiss(f.p);
    });
    f.box.enabled = false;
    return f;
  });
  function lightNext() {
    const ids = order[stage++ % order.length];
    ids.forEach((id, i) => {
      const f = clusters[i],
        s = sites[id];
      f.id = id;
      f.p.set(s[1], s[2], s[3]);
      f.size = s[4];
      f.level = 1;
      f.heat.fill(1);
      f.box.p.copy(f.p);
      f.box.r.set(0.076, 0.068, 0.052).multiplyScalar(f.size);
      f.box.enabled = true;
    });
  }
  lightNext();
  function douse(x, width, dt) {
    for (const f of clusters) {
      if (!f.box.enabled || Math.abs(f.p.x - x) > width || f.p.y > 0.17) continue;
      for (let i = 0; i < 3; i++) f.heat[i] = Math.max(0, f.heat[i] - dt * 1.65);
      if (f.steam <= 0) {
        f.steam = 0.052;
        fx.puff(f.p);
        sound.hiss(f.p);
      }
    }
  }
  function update(dt, t, spraying) {
    cheer = Math.max(0, cheer - dt);
    engagement = clamp(engagement + (spraying ? dt * 0.34 : -dt * 0.095));
    let alive = 0;
    tongues.count = 0;
    for (const f of clusters) {
      if (!f.box.enabled) continue;
      f.push *= Math.exp(-dt * 6);
      f.steam -= dt;
      f.level = (f.heat[0] + f.heat[1] + f.heat[2]) / 3;
      if (f.level < 0.026) {
        f.light.value.w = 0;
        f.box.enabled = false;
        cheer = 1.7;
        sound.note(f.p, 660, 0.3, 0.035);
        for (let j = 0; j < 4; j++) fx.puff(f.p, 0xf1fcff, 0.018 + j * 0.01, 0.23 + j * 0.056);
        continue;
      }
      alive++;
      const p = f.p;
      f.light.value.set(p.x, p.y, p.z, (1.36 + 0.18 * Math.sin(t * 25) + 0.13 * Math.sin(t * 16)) * f.level);
      if ((f.smoke -= dt) < 0) {
        f.smoke = 0.15 + Math.random() * 0.13;
        scratch.copy(p).y += 0.068 * f.size;
        fx.puff(scratch, 0x998ca6, 0.015 + 0.012 * Math.random(), 0.16);
        scratch.x += (Math.random() - 0.5) * 0.105;
        fx.puff(scratch, 0xff9c22, 0.003, 0.24);
      }
      for (let j = 0; j < 9; j++) {
        const i = j % 3,
          q = f.heat[i],
          size = f.size * Math.sqrt(q);
        const a = j * 2.4 + t * 1.8;
        const r = size * (0.025 + 0.006 * Math.sin(a)),
          h = size * (i === 1 ? 0.077 : 0.059) * (0.95 + 0.16 * Math.sin(a * 3));
        for (let core = 0; core < 2; core++) {
          object.position.set(
            p.x + (i - 1) * 0.036 * f.size + 0.012 * Math.sin(a) + f.push * h,
            p.y - 0.052 * f.size + h * (core ? 0.44 : 0.79),
            p.z + 0.017 * Math.cos(a) + core * 0.017,
          );
          object.scale.set(r * (core ? 0.72 : 1), h * (core ? 0.58 : 1), r);
          object.rotation.z = -f.push + 0.19 * Math.sin(a);
          object.updateMatrix();
          tongues.setMatrixAt(tongues.count++, object.matrix);
        }
      }
    }
    if (!alive) {
      pause += dt * (0.58 + engagement * 0.8);
      if (pause > 4.2) {
        pause = 0;
        lightNext();
      }
    }
    tongues.instanceMatrix.needsUpdate = true;
    const first = clusters[0].box.enabled ? clusters[0] : clusters[1];
    sound.fire(first.p, alive ? first.level : 0);
  }
  return {
    update,
    douse,
    get cheer() {
      return cheer;
    },
    get target() {
      return clusters[0].box.enabled ? clusters[0] : clusters[1].box.enabled ? clusters[1] : null;
    },
    get incident() {
      return this.target ? sites[this.target.id][0] : null;
    },
  };
}
