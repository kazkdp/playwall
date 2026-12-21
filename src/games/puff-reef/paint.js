// Sculpt many small painted forms into a single indexed draw per moving part.
// Paint is specified in display RGB. Lighting is deliberately art directed,
// independent of the room IBL and of where the adult turns the wall.
import {
  BufferGeometry,
  Float32BufferAttribute,
  Mesh,
  ShaderMaterial,
  Vector3,
  Euler,
  Matrix4,
  DataTexture,
  RepeatWrapping,
  LinearFilter,
  LinearMipmapLinearFilter,
} from '@iwsdk/core';

const turn = new Euler(),
  vector = new Vector3(),
  norm = new Vector3();
const TAU = 2 * Math.PI;
export function rng(seed) {
  let n = seed;
  return () => (n = (Math.imul(1664525, n) + 1013904223) >>> 0) / 4294967296;
}

export class Paint {
  constructor() {
    this.pos = [];
    this.ink = [];
    this.norm = [];
    this.style = [];
    this.tri = [];
    this.finish();
  }

  finish(gloss = 0.12, light = 0, wave = 0) {
    this.gloss = gloss;
    this.light = light;
    this.wave = wave;
    return this;
  }

  vertex(x, y, z, nx, ny, nz, color, wave = this.wave) {
    this.pos.push(x, y, z);
    this.norm.push(nx, ny, nz);
    this.ink.push(color >> 16, (color >> 8) & 255, color & 255);
    this.style.push(this.gloss, this.light, wave);
  }

  // Index rows of a parametric surface. The last column wraps onto the first.
  join(base, count, rows = 1, poles = false) {
    for (let j = 0; j < rows; j++, base += count) {
      for (let i = 0; i < count; i++) {
        const a = base + i,
          b = base + ((i + 1) % count);
        if (!poles || j > 0) this.tri.push(a, a + count, b);
        if (!poles || j < rows - 1) this.tri.push(b, a + count, b + count);
      }
    }
  }

  ball(x, y, z, w, h, d, color, seg = 10, rings = 6, roll = 0, yaw = 0, pitch = 0) {
    const start = this.pos.length / 3;
    const rotate = roll || yaw || pitch;
    turn.set(pitch, yaw, roll, 'YXZ');
    for (let j = 0; j <= rings; j++) {
      const a = (j / rings - 0.5) * Math.PI;
      for (let i = 0; i < seg; i++) {
        const u = Math.cos(a) * Math.cos((TAU * i) / seg),
          v = Math.sin(a);
        const t = Math.cos(a) * Math.sin((TAU * i) / seg);
        vector.set(w * u, h * v, d * t);
        norm.set(u / w, v / h, t / d).normalize();
        if (rotate) {
          vector.applyEuler(turn);
          norm.applyEuler(turn);
        }
        this.vertex(
          x + vector.x,
          y + vector.y,
          z + vector.z,
          norm.x,
          norm.y,
          norm.z,
          typeof color === 'function' ? color(u, v, t) : color,
        );
      }
    }
    this.join(start, seg, rings, true);
    return this;
  }

  // Sweep a tapering tube along a spatial path [x,y,z,radius,colour,bend].
  tube(path, count = 7) {
    const start = this.pos.length / 3;
    const dir = new Vector3(),
      right = new Vector3(),
      front = new Vector3();
    for (let j = 0; j < path.length; j++) {
      const [x, y, z, r, c, bend] = path[j];
      const a = path[j - 1] || path[j],
        b = path[j + 1] || path[j];
      dir.set(b[0] - a[0], b[1] - a[1], b[2] - a[2]).normalize();
      if (!j) front.set(0, Math.abs(dir.z) > 0.92 ? 1 : 0, Math.abs(dir.z) > 0.92 ? 0 : 1);
      right.crossVectors(dir, front).normalize();
      front.crossVectors(right, dir).normalize();
      for (let i = 0; i < count; i++) {
        norm
          .copy(right)
          .multiplyScalar(Math.cos((TAU * i) / count))
          .addScaledVector(front, Math.sin((TAU * i) / count));
        this.vertex(x + r * norm.x, y + r * norm.y, z + r * norm.z, norm.x, norm.y, norm.z, c, bend);
      }
    }
    this.join(start, count, path.length - 1);
    return this;
  }

  // Horizontal turned profiles, bottom to top [height, radius, paint].
  lathe(x, z, profile, count = 32, depth = 1, flutes = 0, amplitude = 0.05) {
    const start = this.pos.length / 3;
    for (let j = 0; j < profile.length; j++) {
      const [y, r, c] = profile[j],
        a = profile[j - 1] || profile[j],
        b = profile[j + 1] || profile[j];
      for (let i = 0; i < count; i++) {
        const t = (TAU * i) / count,
          u = Math.cos(t),
          v = Math.sin(t);
        const k = r * (1 + amplitude * Math.sin(t * flutes));
        norm.set(u * (b[0] - a[0]), a[1] - b[1], (v * (b[0] - a[0])) / depth).normalize();
        this.vertex(x + u * k, y, z + v * k * depth, norm.x, norm.y, norm.z, typeof c === 'function' ? c(t) : c);
      }
    }
    this.join(start, count, profile.length - 1);
    return this;
  }

  box(x, y, z, width, height, depth, color, roll = 0) {
    const c = Math.cos(roll),
      s = Math.sin(roll);
    for (let f = 0; f < 6; f++) {
      const k = f % 3,
        a = (k + 1) % 3,
        b = (k + 2) % 3,
        sign = f < 3 ? 1 : -1;
      const start = this.pos.length / 3;
      for (let i = 0; i < 4; i++) {
        const p = [0, 0, 0],
          n = [0, 0, 0];
        p[k] = n[k] = sign;
        p[a] = (i & 1 ? 1 : -1) * sign;
        p[b] = i & 2 ? 1 : -1;
        const u = (p[0] * width) / 2,
          v = (p[1] * height) / 2;
        this.vertex(
          x + u * c - v * s,
          y + u * s + v * c,
          z + (p[2] * depth) / 2,
          n[0] * c - n[1] * s,
          n[0] * s + n[1] * c,
          n[2],
          color,
        );
      }
      this.tri.push(start, start + 1, start + 2, start + 2, start + 1, start + 3);
    }
    return this;
  }

  geometry() {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3));
    g.setAttribute('normal', new Float32BufferAttribute(this.norm, 3));
    g.setAttribute('paint', new Float32BufferAttribute(this.ink, 3));
    g.setAttribute('style', new Float32BufferAttribute(this.style, 3));
    g.setIndex(this.tri);
    return g;
  }

  mesh(material, parent) {
    const m = new Mesh(this.geometry(), material);
    parent.add(m);
    return m;
  }
}

// A small, seamless water lens map. Bake once, sample twice with different
// scrolls. G stores fine brush grain so even stationary stone has a wash.
function lensMap() {
  const size = 128,
    pixels = new Uint8Array(size * size * 4),
    random = rng(47);
  const cells = Array.from({ length: 64 }, () => [random(), random()]);
  for (let i = 0; i < size * size; i++) {
    const x = (i % size) / 16,
      y = Math.floor(i / size) / 16;
    let d1 = 5,
      d2 = 5;
    for (let a = Math.floor(x) - 1; a <= Math.floor(x) + 1; a++) {
      for (let b = Math.floor(y) - 1; b <= Math.floor(y) + 1; b++) {
        const p = cells[(a & 7) + (b & 7) * 8];
        const d = (x - a - p[0]) ** 2 + (y - b - p[1]) ** 2;
        if (d < d1) {
          d2 = d1;
          d1 = d;
        } else d2 = Math.min(d, d2);
      }
    }
    pixels[i * 4] = 255 * Math.exp(-13 * Math.abs(Math.sqrt(d2) - Math.sqrt(d1)));
    pixels[i * 4 + 1] = 255 * random();
    pixels[i * 4 + 3] = 255;
  }
  const map = new DataTexture(pixels, size, size);
  map.wrapS = map.wrapT = RepeatWrapping;
  map.magFilter = LinearFilter;
  map.minFilter = LinearMipmapLinearFilter;
  map.generateMipmaps = true;
  map.needsUpdate = true;
  return map;
}

export function palette() {
  const uniforms = {
    tank: { value: new Matrix4() },
    time: { value: 0 },
    night: { value: 0 },
    wreck: { value: 0 },
    water: { value: lensMap() },
  };
  // One program for the hero, seabed, hazards and pump. The room and
  // underwater materials must remain distinct for stencil ownership.
  function material(room = false) {
    return new ShaderMaterial({
      uniforms: { ...uniforms, dry: { value: room ? 1 : 0 } },
      vertexShader: `
        uniform mat4 tank;
        uniform float time;
        attribute vec3 paint, style;
        varying vec3 rgb, n, p, eye, finish;
        void main(){
          vec4 wp = modelMatrix * vec4(position,1.);
          p = (tank * wp).xyz;
          rgb = paint / 255.;
          finish = style;
          vec4 mv = viewMatrix * wp;
          mat3 frame = mat3(tank) * mat3(transpose(viewMatrix));
          eye = normalize(frame * (-mv.xyz));
          n = normalize(frame * normalMatrix * normal);
          float drift = style.z * sin(2.35*time + p.x*4. + p.y*6.);
          gl_Position = projectionMatrix * (mv + vec4(normalize(transpose(frame)[0])*drift / length(frame[0]),0.));
        }`,
      fragmentShader: `
        uniform sampler2D water;
        uniform float time, dry, night, wreck;
        varying vec3 rgb, n, p, eye, finish;
        void main(){
          vec3 N = normalize(n), V = normalize(eye);
          vec3 L = normalize(vec3(.36,.82,.48));
          float light = dot(N,L)*.5+.5;
          float rim = pow(1. - abs(dot(N,V)), 2.);
          float gloss = max(0.,dot(N,normalize(V+L)));
          vec2 uv = vec2(p.x + .23*p.z, p.z - .67*p.y);
          vec2 wash = texture2D(water,uv*.86+time*vec2(.043,.024)).rg;
          float lens = wash.r * texture2D(water,uv*.64-time*vec2(.019,.038)+wash.r*.019).r;
          vec3 c = rgb * mix(vec3(.426,.381,.586),vec3(1.116,1.086,1.028),smoothstep(.05,1.,light));
          c += rgb * (wash.g-.5) * .065;
          // Fine reflected bands on turned brass and glazed eyes.
          vec3 ref = reflect(-V,N);
          float band = smoothstep(.76,.99,cos(13.*ref.y-2.*ref.x));
          c += max(0.,finish.x-.25)*band*vec3(.25,.19,.14);
          c += mix(vec3(.22,.51,.61), vec3(.46,.27,.11),dry)*rim*(.24+light*.56);
          c += vec3(1.,.95,.75)*finish.x*(pow(gloss,38.)+.075*pow(gloss,5.));
          if(dry < .5){
            float distanceFog = smoothstep(.14,3.6,-p.z);
            float deep = smoothstep(.14,.65,-p.z);
            c *= mix(vec3(1.),vec3(.45,.6,.92),night*(.22+.78*deep));
            c += vec3(.40,.62,.48)*lens*light*(1.-night);
            c = mix(c, rgb*1.17, finish.y);
            vec3 fog = mix(vec3(.015,.60,.72),vec3(.065,.114,.32),night);
            fog = mix(fog,vec3(.06,.36,.44),wreck);
            c = mix(c, fog, min(.94,.23*deep+.72*distanceFog));
          } else c = mix(c,rgb*1.15,finish.y);
          gl_FragColor = vec4(c*c,1.);
          #include <colorspace_fragment>
        }`,
    });
  }
  return { uniforms, wet: material(), dry: material(true) };
}
