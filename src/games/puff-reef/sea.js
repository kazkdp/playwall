import {
  Mesh,
  MeshBasicMaterial,
  ShapeGeometry,
  Shape,
  PlaneGeometry,
  ShaderMaterial,
  AlwaysStencilFunc,
  ReplaceStencilOp,
  EqualStencilFunc,
  KeepStencilOp,
  TextureLoader,
  SRGBColorSpace,
} from '@iwsdk/core';
import vista from './lagoon.webp?url';
import { CHAPTER, clamp } from './dive.js';
import { Paint, rng } from './paint.js';
import { bank, cave, ruins, wreck } from './garden.js';

export function windowMask(group, tank, width, height) {
  const a = width / 2 - 0.003,
    b = height / 2 - 0.003,
    r = Math.min(0.05, Math.min(width, height) * 0.08);
  const frame = new Shape();
  frame.moveTo(-a + r, -b);
  frame.lineTo(a - r, -b);
  frame.quadraticCurveTo(a, -b, a, -b + r);
  frame.lineTo(a, b - r);
  frame.quadraticCurveTo(a, b, a - r, b);
  frame.lineTo(-a + r, b);
  frame.quadraticCurveTo(-a, b, -a, b - r);
  frame.lineTo(-a, -b + r);
  frame.quadraticCurveTo(-a, -b, -a + r, -b);
  const mask = new Mesh(
    new ShapeGeometry(frame, 6),
    new MeshBasicMaterial({
      colorWrite: false,
      depthTest: false,
      depthWrite: false,
      stencilWrite: true,
      stencilRef: 0x80,
      stencilFunc: AlwaysStencilFunc,
      stencilFail: ReplaceStencilOp,
      stencilZFail: ReplaceStencilOp,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  mask.renderOrder = -90;
  group.add(mask);
  tank.traverse((o) => {
    if (o.material)
      Object.assign(o.material, {
        stencilWrite: true,
        stencilRef: 0x80,
        stencilFunc: EqualStencilFunc,
        stencilFail: KeepStencilOp,
        stencilZFail: KeepStencilOp,
        stencilZPass: KeepStencilOp,
      });
  });
}

function horizon(root, uniforms, eye, layout, height) {
  let loaded = false,
    disposed = false;
  const art = new TextureLoader().load(
    vista,
    (t) => {
      if (disposed) t.dispose();
      loaded = true;
    },
    undefined,
    () => {
      loaded = true;
    },
  );
  art.colorSpace = SRGBColorSpace;
  const { unit, span } = layout;
  const depth = 6.8,
    reach = (depth * unit) / Math.max(0.4, eye.z);
  const sky = new Mesh(
    new PlaneGeometry(90, 76),
    new ShaderMaterial({
      uniforms: {
        ...uniforms,
        imageMap: { value: art },
        crop: {
          value: [
            1 / Math.max(span * (1 + reach) * 1.045, ((1.36 * height) / unit) * (1 + reach)),
            1 / ((height / unit) * (1 + reach) * 1.07),
            (-eye.x * reach) / unit,
            (-eye.y * reach) / unit,
          ],
        },
      },
      vertexShader: `
      varying vec2 v;
      uniform vec4 crop;
      void main(){
        v = (position.xy-crop.zw)*crop.xy+.5;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
      fragmentShader: `
      varying vec2 v;
      uniform float time,night,wreck;
      uniform sampler2D imageMap,water;
      void main(){
        vec2 uv=vec2(v.x, v.y);
        vec2 d=abs(uv-.5);
        vec3 vista=texture2D(imageMap,uv).rgb;
        float top=smoothstep(.07,.98,v.y);
        vec3 sea=mix(vec3(.002,.071,.17),vec3(.07,.75,.76),top);
        vec3 c=mix(vista,sea,smoothstep(.47,.6,max(d.x,d.y)));
        float u=v.x-v.y*.245;
        float beam=texture2D(water,vec2(u*.62+time*.01,.31)).r;
        float veil=texture2D(water,vec2(u*1.1-time*.007,.64)).r;
        c+=top*vec3(.26,.22,.12)*(.67*beam+.28*veil);
        c=mix(c,vec3(.014,.009,.074)+vec3(.013,.095,.145)*(1.-d.y)*(.47+beam),night);
        c=mix(c,c*vec3(.42,.55,.54)+vec3(.009,.058,.046),wreck);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
    }),
  );
  sky.position.z = -depth;
  sky.renderOrder = 2;
  root.add(sky);
  return {
    get ready() {
      return loaded;
    },
    dispose() {
      disposed = true;
      art.dispose();
    },
  };
}

export function minnow(p, x, y, z, r, c) {
  p.ball(x, y, z, r, r * 0.43, r * 0.31, (u, v) => (v < -0.17 ? 0xb5efe3 : c), 8, 5);
  for (const k of [-1, 1]) p.ball(x - r, y + k * 0.18 * r, z, 0.46 * r, 0.17 * r, 0.1 * r, c, 6, 4, -0.62 * k);
  p.ball(x + 0.53 * r, y + 0.1 * r, z + 0.24 * r, 0.096 * r, 0.096 * r, 0.096 * r, 0x132a41, 6, 4);
}

function school(root, mat, seed) {
  const p = new Paint(),
    random = rng(seed);
  for (let j = 0; j < 13; j++) {
    const x = random() * 1.2,
      y = random() * 0.33 - 0.22 * x;
    minnow(p, x, y, random() * 0.44, 0.032 + random() * 0.033, j % 2 ? 0xf8b54d : 0x064076);
  }
  return p.mesh(mat, root);
}

// A moving near shelf, a distant shelf, then a procession of drowned rooms.
// Entire chapters move continuously past the aperture. No asset creation at
// transitions, and no change to PlayWall's camera, lights or render loop.
export function ocean(root, paints, eye, layout, height) {
  const { wet, uniforms } = paints;
  const sky = horizon(root, uniforms, eye, layout, height);
  const { span, fishX } = layout;
  const rows = [];
  for (let layer = 0; layer < 2; layer++) {
    const scale = layer ? 2.65 : 1;
    const count = Math.ceil(span / scale) + 2;
    const geos = [bank(19 + layer, layer), bank(8 + layer, layer)];
    for (let j = 0; j < count; j++) {
      const m = new Mesh(geos[j % 2], wet);
      m.scale.setScalar(scale);
      m.position.set(0, layer ? 0.174 : -0.055, layer ? -0.88 : 0);
      root.add(m);
      rows.push({ m, j, period: count * 2 * scale, rate: layer ? 0.43 : 0.94 });
    }
  }
  const builds = [null, ruins(), cave(), wreck()];
  const rooms = builds.map((g) => {
    if (!g) return null;
    const room = new Mesh(g, wet);
    root.add(room);
    return room;
  });
  const schools = [school(root, wet, 113), school(root, wet, 203), school(root, wet, 9)];
  return {
    get ready() {
      return sky.ready;
    },
    dispose: sky.dispose,
    update(s) {
      const t = s.time;
      uniforms.time.value = t;
      for (const { m, j, period, rate } of rows) {
        const x = j * 2 * m.scale.x - s.distance * rate;
        m.position.x = x - period * Math.floor(x / period + 0.5);
      }
      for (let i = 1; i <= 3; i++) {
        const room = rooms[i],
          cycle = 4 * CHAPTER;
        const dx = (i + 0.5) * CHAPTER - s.distance;
        const near = dx - cycle * Math.round(dx / cycle);
        const k = clamp((CHAPTER * 0.5 + 0.85 - Math.abs(near)) / 1.7);
        room.position.set(fishX + near * 0.67, -0.15, i === 1 ? -1.8 : -1.44);
        // No preceding galleon before the inaugural swim.
        room.visible = Math.abs(near) < CHAPTER * 1.16 && (i !== 3 || s.distance > CHAPTER);
        if (i === 2) uniforms.night.value = k * k * (3 - 2 * k);
        if (i === 3) uniforms.wreck.value = k * k * (3 - 2 * k);
      }
      for (let i = 0; i < schools.length; i++) {
        const m = schools[i],
          w = span * 2 + 5,
          d = i % 2 ? -1 : 1;
        m.position.set(
          d * (((i * 4.7 + 2.2 + t * 0.34) % w) - w / 2),
          0.028 + 0.31 * Math.sin(i * 2 + t * 0.47),
          -1.23 - 0.52 * i,
        );
        m.scale.x = d * (0.965 + 0.035 * Math.sin(t * 7 + i));
        m.rotation.z = 0.086 * Math.cos(t * 1.15 + i);
      }
    },
  };
}
