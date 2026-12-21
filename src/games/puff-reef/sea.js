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
import { clamp } from './dive.js';
import { Paint, rng } from './paint.js';
import { bank, anemone } from './garden.js';
import { visitors, minnow } from './wildlife.js';
import { plankton } from './sparkle.js';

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
      uniform float time,night,shade;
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
        float rays=pow(max(0.,.5+.5*sin(27.*u+1.8*sin(8.*u+time*.19))),4.);
        c+=vec3(.13,.12,.064)*rays*top;
        c*=1.-shade*vec3(.72,.55,.32);
        vec3 dusk=vec3(.007,.004,.047)+c*vec3(.08,.068,.25);
        dusk+=vec3(.011,.064,.124)*top*(beam+.5*rays);
        c=mix(c,dusk,night);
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

function school(root, mat, seed) {
  const p = new Paint(),
    random = rng(seed);
  for (let j = 0; j < 13; j++) {
    const x = j * 0.097 + random() * 0.042,
      y = (j % 3) * 0.11 + random() * 0.055 - 0.17 * x;
    minnow(p, x, y, random() * 0.34, 0.032 + random() * 0.03, j % 2 ? 0xf8b54d : 0x064076);
  }
  return p.mesh(mat, root);
}

// The same two shelves scroll throughout the swim. Guests pass behind
// the playable lane. Their silhouettes never change the route clearance.
export function ocean(root, paints, eye, layout, height, glint) {
  const { wet, uniforms } = paints;
  const sky = horizon(root, uniforms, eye, layout, height);
  const { span, fishX } = layout;
  const visit = visitors(root, wet, layout);
  const lights = plankton(root, uniforms, span);
  const rows = [];
  const flowers = anemone();
  for (let layer = 0; layer < 2; layer++) {
    const scale = layer ? 2.65 : 1;
    const count = Math.ceil(span / scale) + 2;
    const geos = [19, 8].map((seed) => bank(seed + layer, layer, span > 3));
    for (let j = 0; j < count; j++) {
      const m = new Mesh(geos[j % 2], wet);
      m.scale.setScalar(scale);
      m.position.set(0, layer ? 0.174 : -0.055, layer ? -0.88 : 0);
      root.add(m);
      let bloom;
      if (!layer) {
        bloom = new Mesh(flowers, wet);
        bloom.position.set(j % 2 ? -0.38 : 0.18, -0.464, -0.246);
        m.add(bloom);
      }
      rows.push({ m, j, bloom, period: count * 2 * scale, rate: layer ? 0.43 : 0.94 });
    }
  }
  const schools = [school(root, wet, 113), school(root, wet, 203), school(root, wet, 9)];
  return {
    get ready() {
      return sky.ready;
    },
    dispose: sky.dispose,
    update(s) {
      const t = s.time;
      uniforms.time.value = t;
      uniforms.night.value = s.festival;
      uniforms.shade.value = s.visitor === 'whale' ? Math.sin((s.visitAge * Math.PI) / 13) ** 2 : 0;
      lights.visible = s.festival > 0;
      visit(s);
      for (const { m, j, bloom, period, rate } of rows) {
        const x = j * 2 * m.scale.x - s.distance * rate;
        m.position.x = x - period * Math.floor(x / period + 0.5);
        if (bloom) {
          const bx = m.position.x + bloom.position.x;
          const d = Math.hypot(bx - fishX + 0.085, (s.y + 0.41) * 0.4);
          const k = clamp(1 - d * 2.1);
          const a = Math.max(0.8 * s.festival, k * k * (3 - 2 * k));
          bloom.scale.set(0.43 + 0.79 * a, 0.58 + 0.61 * a, 0.62 + 0.44 * a);
          glint(bx, -0.519 + 0.107 * bloom.scale.y, -0.205, 0.165, 0xff69b7, 0.64 * a, 1);
        }
      }
      for (let i = 0; i < schools.length; i++) {
        const m = schools[i],
          w = span * 2 + 5,
          d = i % 2 ? -1 : 1;
        // Let the small groups recede before the silver school arrives.
        const retreat = s.visitor === 'shoal' && i !== 2 ? clamp(Math.min(s.visitAge, 13 - s.visitAge) / 2) : 0;
        m.visible = retreat < 1;
        m.position.set(
          d * (((i * 4.7 + 2.2 + t * 0.34) % w) - w / 2),
          0.028 + 0.31 * Math.sin(i * 2 + t * 0.47),
          -1.23 - 0.52 * i - 3.3 * retreat,
        );
        m.scale.x = d * (0.965 + 0.035 * Math.sin(t * 7 + i));
        m.rotation.y = 0.21 * Math.sin(t * 0.86 + i);
        m.rotation.z = 0.086 * Math.cos(t * 1.15 + i);
      }
    },
  };
}
