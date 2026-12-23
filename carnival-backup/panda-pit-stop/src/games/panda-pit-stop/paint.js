import {
  Vector3,
  Matrix4,
  Matrix3,
  Quaternion,
  Euler,
  Color,
  BufferGeometry,
  BufferAttribute,
  BoxGeometry,
  SphereGeometry,
  TorusGeometry,
  CylinderGeometry,
  IcosahedronGeometry,
  Mesh,
  InstancedMesh,
  DoubleSide,
  ShaderMaterial,
  DynamicDrawUsage,
  EqualStencilFunc,
  AlwaysStencilFunc,
  ReplaceStencilOp,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector4,
} from '@iwsdk/core';

export const ink = 0x152035,
  rubber = 0x222639,
  gold = 0xf4ab45,
  brass = 0xffdb7c,
  ivory = 0xfff2cf,
  chrome = 0xc8e0e9,
  steel = 0x526781,
  scarlet = 0xdb2934,
  jade = 0x03d39d;
export const PI = Math.PI,
  TAU = 2 * PI,
  half = PI / 2;
export const vec = (x = 0, y = 0, z = 0) => new Vector3(x, y, z);

// CPU templates are local to construction. Bake coloured parts into indexed
// meshes by moving assembly, including material response and animation tags.
export function foundry() {
  const cache = new Map();
  function shape(key, make) {
    if (!cache.has(key)) cache.set(key, make());
    return cache.get(key);
  }
  const p = vec(),
    n = vec(),
    size = vec(),
    up = vec(0, 1),
    c = new Color(),
    e = new Euler(),
    q = new Quaternion(),
    matrix = new Matrix4(),
    normal = new Matrix3();
  return function batch() {
    const pos = [],
      normals = [],
      rgb = [],
      fx = [],
      index = [];
    function vertex(color, x, y, z, nx, ny, nz) {
      c.set(color);
      pos.push(x, y, z);
      normals.push(nx, ny, nz);
      rgb.push(c.r, c.g, c.b);
      fx.push(b.gloss, b.tag);
    }
    function put(g, color, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      if (rx?.isQuaternion) q.copy(rx);
      else q.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
      matrix.compose(p.set(x, y, z), q, size.set(sx, sy, sz));
      normal.getNormalMatrix(matrix);
      const a = g.attributes,
        start = pos.length / 3;
      for (let i = 0; i < a.position.count; i++) {
        p.fromBufferAttribute(a.position, i).applyMatrix4(matrix);
        n.fromBufferAttribute(a.normal, i).applyNormalMatrix(normal);
        vertex(color, p.x, p.y, p.z, n.x, n.y, n.z);
      }
      if (g.index) for (const id of g.index.array) index.push(start + id);
      else for (let i = 0; i < a.position.count; i++) index.push(start + i);
    }
    const b = {
      gloss: 0.12,
      tag: 0,
      put,
      face(color, a, d, f, g) {
        const id = pos.length / 3;
        n.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
        p.set(f[0] - a[0], f[1] - a[1], f[2] - a[2]);
        n.cross(p).normalize();
        for (const t of g ? [a, d, f, g] : [a, d, f]) vertex(color, ...t, n.x, n.y, n.z);
        index.push(id, id + 1, id + 2);
        if (g) index.push(id, id + 2, id + 3);
      },
      box(color, x, y, z, w, h, d, ...rot) {
        put(
          shape('box', () => new BoxGeometry()),
          color,
          x,
          y,
          z,
          w,
          h,
          d,
          ...rot,
        );
      },
      oval(color, x, y, z, w, h = w, d = w, k = 10, ...rot) {
        put(
          shape('s' + k, () => new SphereGeometry(1, k, Math.max(4, Math.ceil(k * 0.52)))),
          color,
          x,
          y,
          z,
          w,
          h,
          d,
          ...rot,
        );
      },
      rock(color, x, y, z, w, h, d, ...rot) {
        put(
          shape('rock', () => new IcosahedronGeometry(1, 0)),
          color,
          x,
          y,
          z,
          w,
          h,
          d,
          ...rot,
        );
      },
      cyl(color, x, y, z, r, h, k = 12, rx = 0, ry = 0, rz = 0, ratio = 1) {
        put(
          shape('c' + k + '/' + ratio, () => new CylinderGeometry(ratio, 1, 1, k)),
          color,
          x,
          y,
          z,
          r,
          h,
          r,
          rx,
          ry,
          rz,
        );
      },
      cone(color, x, y, z, r, h, k = 7) {
        put(
          shape('cone' + k, () => new CylinderGeometry(0, 1, 1, k, 1, true)),
          color,
          x,
          y,
          z,
          r,
          h,
          r,
        );
      },
      disc(color, x, y, z, r, h, k = 16) {
        b.cyl(color, x, y, z, r, h, k, half);
      },
      ring(color, x, y, z, r, t, k = 18, rx = 0, ry = 0, rz = 0) {
        put(
          shape('t' + k + '/' + t / r, () => new TorusGeometry(1, t / r, 5, k)),
          color,
          x,
          y,
          z,
          r,
          r,
          r,
          rx,
          ry,
          rz,
        );
      },
      rod(color, a, d, r, k = 6) {
        p.set(d[0] - a[0], d[1] - a[1], d[2] - a[2]);
        const len = p.length();
        q.setFromUnitVectors(up, p.normalize());
        b.cyl(color, (a[0] + d[0]) / 2, (a[1] + d[1]) / 2, (a[2] + d[2]) / 2, r, len, k, q);
      },
      path(color, points, r, k = 6) {
        for (let i = 1; i < points.length; i++) b.rod(color, points[i - 1], points[i], r, k);
      },
      geometry() {
        const g = new BufferGeometry();
        for (const [name, data, k] of [
          ['position', pos, 3],
          ['normal', normals, 3],
          ['color', rgb, 3],
          ['finish', fx, 2],
        ]) {
          g.setAttribute(name, new BufferAttribute(new Float32Array(data), k));
        }
        g.setIndex(index);
        return g;
      },
      mesh(root, material) {
        const m = new Mesh(b.geometry(), material);
        root.add(m);
        return m;
      },
    };
    return b;
  };
}

export function pool(parent, geometry, mat, count) {
  const m = new InstancedMesh(geometry, mat, count);
  m.frustumCulled = false;
  m.instanceMatrix.setUsage(DynamicDrawUsage);
  // Allocate the colour attribute before prewarm, including hidden prize pools.
  m.setColorAt(0, new Color());
  m.instanceColor.setUsage(DynamicDrawUsage);
  m.count = 0;
  parent.add(m);
  const matrix = new Matrix4(),
    q = new Quaternion(),
    e = new Euler(),
    v = vec(),
    s = vec(),
    c = new Color();
  return {
    clear() {
      m.count = 0;
    },
    put(x, y, z, rx = 0, ry = 0, rz = 0, k = 1, color = 0xffffff) {
      q.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
      matrix.compose(v.set(x, y, z), q, s.setScalar(k));
      m.setMatrixAt(m.count, matrix);
      m.setColorAt(m.count++, c.set(color));
    },
    flush() {
      m.visible = m.count > 0;
      if (m.visible) {
        m.instanceMatrix.needsUpdate = true;
        m.instanceColor.needsUpdate = true;
      }
    },
  };
}

export function windowPane(glass, pw, ph, y, scale) {
  const w = pw - 0.008,
    h = ph - 0.008;
  const mask = new Mesh(
    new PlaneGeometry(w, h, 2, 2),
    new MeshBasicMaterial({
      colorWrite: false,
      depthWrite: false,
      depthTest: false,
      stencilWrite: true,
      stencilRef: 128,
      stencilWriteMask: 128,
      stencilFunc: AlwaysStencilFunc,
      stencilZPass: ReplaceStencilOp,
    }),
  );
  mask.renderOrder = -90;
  glass.add(mask);
  return {
    toTrack: { value: new Matrix4() },
    bounds: { value: new Vector4(w / 2 / scale, h / 2 / scale, y / scale, 0.035 / scale) },
    footprint: { value: new Vector4() },
    clock: { value: 0 },
    cheer: { value: 0 },
  };
}
export const recessed = {
  stencilWrite: true,
  stencilRef: 128,
  stencilFuncMask: 128,
  stencilWriteMask: 0,
  stencilFunc: EqualStencilFunc,
};

// Test the intersection of the eye ray with the glass so a single wheel can
// straddle the plane. Room geometry never needs the window stencil.
export function lacquer(common, inside = false, extra = {}, animate = '', road = false) {
  return new ShaderMaterial({
    uniforms: { ...common, ...extra },
    defines: road ? { PAVING: 1 } : {},
    vertexColors: true,
    side: DoubleSide,
    ...(inside ? recessed : {}),
    vertexShader: `
      uniform float clock,cheer;
      uniform mat4 toTrack;
      attribute vec2 finish;
      varying vec3 albedo, N, pos, viewer;
      varying float sheen;
      uniform vec3 paint;
      #ifdef PAVING
        uniform vec4 footprint;
        varying vec2 chassis;
      #endif
      uniform float raised,blink;
      uniform vec4 mechanism;
      void main(){
        vec3 p=position, n=normal;
        sheen=finish.x;
        albedo=color;
        float tag=finish.y;
        ${animate}
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=mat3(instanceMatrix)*n;
          #ifdef USE_INSTANCING_COLOR
            if(tag<.5) albedo*=instanceColor;
          #endif
        #endif
        mat4 local=toTrack*modelMatrix;
        pos=(local*vec4(p,1.)).xyz;
        viewer=(toTrack*vec4(cameraPosition,1.)).xyz;
        #ifdef PAVING
          vec2 d=pos.xz-footprint.xy;
          chassis=mat2(footprint.z,footprint.w,-footprint.w,footprint.z)*d;
        #endif
        N=normalize(mat3(local)*n);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: `
      uniform vec4 bounds;
      #ifdef PAVING
        varying vec2 chassis;
      #endif
      varying vec3 albedo,N,pos,viewer;
      varying float sheen;
      void main(){
        ${
          inside
            ? ''
            : `if(pos.z<0.){
          vec2 hit=mix(viewer.xy,pos.xy,viewer.z/max(.0001,viewer.z-pos.z));
          vec2 q=abs(hit+vec2(0.,bounds.z))-bounds.xy+bounds.w;
          if(viewer.z<=0. || length(max(q,vec2(0.)))>bounds.w) discard;
        }`
        }
        vec3 n=normalize(N), v=normalize(viewer-pos);
        vec3 sun=normalize(vec3(-.48,.83,.35));
        float key=dot(n,sun);
        float hemi=n.y*.5+.5;
        vec3 light=mix(vec3(.23,.22,.32),vec3(.58,.72,.91),hemi)
                  +vec3(.74,.57,.36)*smoothstep(-.28,.81,key);
        vec3 col=albedo*light;
        if(sheen>0.) {
          // Two long softbox highlights in a blue sky, with warm reflected
          // light at the lower edges. No environment textures or extra pass.
          vec3 r=reflect(-v,n);
          float rim=1.-clamp(dot(n,v),0.,1.);
          float hi=max(0.,dot(r,sun));
          float strip=1.-smoothstep(.016,.105,abs(r.y-.58-.13*r.x));
          float edge=1.-smoothstep(.012,.067,abs(r.y+.24));
          vec3 reflected=vec3(.47,.76,1.)*(.32*strip+.4*rim*rim)
                  +vec3(1.,.84,.51)*(.12*edge+1.13*pow(hi,38.)+.18*pow(hi,5.));
          col+=sheen*reflected*(.6+.56*albedo);
        } else if(sheen<0.) col=albedo*(-sheen);
        #ifdef PAVING
          // Analytic occlusion under the chassis and four tyre patches.
          vec2 q=abs(chassis);
          vec2 body=q*vec2(4.05,6.1);
          vec2 tyre=(q-vec2(.132,.108))*vec2(17.,19.);
          float contact=1.-smoothstep(.02,1.,dot(tyre,tyre));
          float shade=1.-smoothstep(.05,1.,dot(body,body));
          col*=1.-.57*shade-.46*contact;
        #endif
        col=mix(col,vec3(.57,.82,.97),smoothstep(1.65,8.9,-pos.z)*.77);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}
