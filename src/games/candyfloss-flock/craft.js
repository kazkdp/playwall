import {
  BoxGeometry,
  SphereGeometry,
  CylinderGeometry,
  TorusGeometry,
  LatheGeometry,
  BufferGeometry,
  BufferAttribute,
  Color,
  Euler,
  Vector2,
  Vector3,
  Matrix3,
  Matrix4,
  Quaternion,
  Mesh,
  InstancedMesh,
  ShaderMaterial,
  DoubleSide,
  EqualStencilFunc,
} from '@iwsdk/core';

export const cream = 0xffefcb,
  gold = 0xffb339,
  red = 0xdd3154,
  teal = 0x078a9d,
  ink = 0x32243d;
export const paints = [0xf8356e, 0x08bdaa, 0xff8938, 0x4777e3, 0xe461bd, 0x14a6d5];
export const stencil = {
  stencilWrite: true,
  stencilRef: 128,
  stencilFunc: EqualStencilFunc,
  stencilFuncMask: 128,
  stencilWriteMask: 0,
};
export function uniforms(w, h) {
  return {
    clock: { value: 0 },
    glass: { value: new Matrix4() },
    windowSize: { value: new Vector2(w / 2 - 0.004, h / 2 - 0.004) },
  };
}

// Per-eye crossing test only for the flying lamb, stick and room particles.
export const clip = `
uniform vec2 windowSize;
uniform mat4 glass;
varying vec3 at;
void clipGlass() {
  if(at.z>=0.) return;
  vec3 eye=(glass*vec4(cameraPosition,1.)).xyz;
  vec2 p=mix(eye.xy,at.xy,eye.z/max(.0001,eye.z-at.z));
  vec2 d=abs(p)-windowSize+.035;
  if(eye.z<=0. || length(max(d,0.))>.035) discard;
}
`;
export function finish(uniforms, mode = 'inside', deform = '', surface = '', alpha = 1) {
  return new ShaderMaterial({
    uniforms,
    side: DoubleSide,
    transparent: alpha < 1,
    depthWrite: alpha === 1,
    forceSinglePass: true,
    ...(mode === 'inside' ? stencil : {}),
    vertexShader: `
    attribute vec3 paint;
    attribute vec2 finish;
    uniform float clock;
    uniform float party;
    uniform mat4 glass;
    varying vec3 tint, N, at, model;
    varying vec2 detail;
    void main(){
      vec3 p=position;
      vec3 n=normal;
      vec3 dye=vec3(1.);
      #ifdef USE_INSTANCING_COLOR
        dye=instanceColor;
      #endif
      tint=paint;
      detail=finish;
      model=p;
      ${deform}
      #ifdef USE_INSTANCING
        p=(instanceMatrix*vec4(p,1.)).xyz;
        n=mat3(instanceMatrix)*n;
      #endif
      vec4 worldPos=modelMatrix*vec4(p,1.);
      at=(glass*worldPos).xyz;
      N=mat3(glass*modelMatrix)*n;
      gl_Position=projectionMatrix*viewMatrix*worldPos;
    }`,
    fragmentShader: `
    ${clip}
    uniform float clock;
    uniform float party;
    varying vec3 tint, N, model;
    varying vec2 detail;
    void main(){
      ${mode === 'cross' ? 'clipGlass();' : ''}
      vec3 n=normalize(N);
      if(!gl_FrontFacing)n=-n;
      vec3 v=normalize((glass*vec4(cameraPosition,1.)).xyz-at);
      float rim=1.-max(dot(n,v),0.);
      vec3 l=normalize(vec3(-.5,.84,.47));
      float sun=max(0.,dot(n,l));
      vec3 col=tint*(vec3(.52,.46,.55)+.20*n.y+sun*vec3(.59,.54,.43));
      float gloss=max(0.,detail.x);
      float shine=max(dot(n,normalize(v+l)),0.);
      col+=gloss*(pow(shine,42.)*.76+.23*rim*rim);
      col+=tint*max(0.,detail.y);
      ${surface}
      gl_FragColor=vec4(col,${alpha.toFixed(3)});
      #include <colorspace_fragment>
    }`,
  });
}

// Bake many small painted parts into a single indexed surface at construction.
export function painter() {
  const shapes = new Map(),
    m = new Matrix4(),
    nm = new Matrix3(),
    e = new Euler(),
    q = new Quaternion(),
    up = new Vector3(0, 1, 0),
    v = new Vector3(),
    scale = new Vector3(),
    col = new Color();
  function shape(k, create) {
    if (!shapes.has(k)) shapes.set(k, create());
    return shapes.get(k);
  }
  return function batch() {
    const xyz = [],
      norm = [],
      paint = [],
      finish = [],
      index = [];
    function add(g, c, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
      if (rx !== q) q.setFromEuler(e.set(rx, ry, rz));
      m.compose(v.set(x, y, z), q, scale.set(w, h, d));
      nm.getNormalMatrix(m);
      const a = g.attributes,
        start = xyz.length / 3;
      col.set(c);
      for (let i = 0; i < a.position.count; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(m);
        xyz.push(v.x, v.y, v.z);
        v.fromBufferAttribute(a.normal, i).applyNormalMatrix(nm);
        norm.push(v.x, v.y, v.z);
        paint.push(col.r, col.g, col.b);
        finish.push(b.gloss, b.glow);
      }
      if (g.index) for (const i of g.index.array) index.push(i + start);
      else for (let i = 0; i < a.position.count; i++) index.push(i + start);
    }
    const b = {
      add,
      gloss: 0.16,
      glow: 0,
      box(c, x, y, z, w, h, d, ...r) {
        add(
          shape('box', () => new BoxGeometry()),
          c,
          x,
          y,
          z,
          w,
          h,
          d,
          ...r,
        );
      },
      ball(c, x, y, z, w, h = w, d = w, n = 8, ...r) {
        add(
          shape('s' + n, () => new SphereGeometry(1, n, Math.max(3, n >> 1))),
          c,
          x,
          y,
          z,
          w,
          h,
          d,
          ...r,
        );
      },
      cyl(c, x, y, z, r, h, top = r, n = 12, ...rot) {
        const k = top / r;
        add(
          shape('c' + n + '/' + k, () => new CylinderGeometry(k, 1, 1, n)),
          c,
          x,
          y,
          z,
          r,
          h,
          r,
          ...rot,
        );
      },
      rod(c, x, y, z, X, Y, Z, r, n = 5) {
        v.set(X - x, Y - y, Z - z);
        const length = v.length();
        q.setFromUnitVectors(up, v.normalize());
        add(
          shape('r' + n, () => new CylinderGeometry(1, 1, 1, n, 1, true)),
          c,
          (x + X) / 2,
          (y + Y) / 2,
          (z + Z) / 2,
          r,
          length,
          r,
          q,
        );
      },
      lathe(c, x, y, z, points, n = 32, ...rot) {
        add(
          new LatheGeometry(
            points.map((p) => new Vector2(...p)),
            n,
          ),
          c,
          x,
          y,
          z,
          1,
          1,
          1,
          ...rot,
        );
      },
      ring(c, x, y, z, r, t, n = 24, ...rot) {
        const ratio = t / r;
        add(
          shape('t' + n + '/' + ratio, () => new TorusGeometry(1, ratio, 5, n)),
          c,
          x,
          y,
          z,
          r,
          r,
          r,
          ...rot,
        );
      },
      geometry() {
        const g = new BufferGeometry();
        const put = (k, a, n) => g.setAttribute(k, new BufferAttribute(new Float32Array(a), n));
        put('position', xyz, 3);
        put('normal', norm, 3);
        put('paint', paint, 3);
        put('finish', finish, 2);
        g.setIndex(index);
        return g;
      },
      mesh(parent, material, capacity = 0) {
        const g = b.geometry();
        const obj = capacity ? new InstancedMesh(g, material, capacity) : new Mesh(g, material);
        if (capacity) {
          obj.frustumCulled = false;
          obj.count = 0;
        }
        parent.add(obj);
        return obj;
      },
    };
    return b;
  };
}
