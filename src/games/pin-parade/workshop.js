import {
  BoxGeometry,
  BufferAttribute,
  Color,
  CylinderGeometry,
  Euler,
  InstancedMesh,
  LatheGeometry,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  Quaternion,
  ShaderMaterial,
  SphereGeometry,
  TorusGeometry,
  Vector2,
  Vector3,
  Vector4,
  AlwaysStencilFunc,
  EqualStencilFunc,
  ReplaceStencilOp,
  DynamicDrawUsage,
  Shape,
  ShapeGeometry,
} from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

export const red = 0xe12738,
  ruby = 0x92152b,
  gold = 0xffb52e,
  brass = 0xc46a19,
  cream = 0xffefc7,
  mint = 0x41e1c8,
  teal = 0x069695,
  petrol = 0x07515f,
  ink = 0x281831,
  bone = 0xfff6dc;
export const pi = Math.PI,
  TAU = 2 * pi;
export const lathe = (profile, n = 20) =>
  new LatheGeometry(
    profile.map(([x, y]) => new Vector2(x, y)),
    n,
  );
export const oval = (n = 10) => new SphereGeometry(1, n, Math.max(4, n / 2));
export const hoop = (r, t, n = 24) => new TorusGeometry(r, t, 6, n);
export function star() {
  const path = new Shape();
  for (let i = 0; i < 10; i++) {
    const a = (i * pi) / 5,
      r = i % 2 ? 0.48 : 1;
    path[i ? 'lineTo' : 'moveTo'](Math.sin(a) * r, Math.cos(a) * r);
  }
  return new ShapeGeometry(path);
}

// Bake the many pieces of an enamel assembly once. UVs are retained for
// the lathed pins, lacquered floor and machined edges.
export function paint() {
  const pieces = [];
  function add(geo, color, x, y, z, rx = 0, ry = 0, rz = 0) {
    const g = geo.index ? geo.toNonIndexed() : geo;
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x, y, z);
    const tint = new Color(color),
      rgb = new Float32Array(3 * g.attributes.position.count);
    for (let i = 0; i < rgb.length; i += 3) tint.toArray(rgb, i);
    g.setAttribute('color', new BufferAttribute(rgb, 3));
    pieces.push(g);
  }
  return {
    add,
    box(c, x, y, z, w, h, d, ...rot) {
      add(new BoxGeometry(w, h, d), c, x, y, z, ...rot);
    },
    round(c, x, y, z, w, h, d, r, ...rot) {
      add(new RoundedBoxGeometry(w, h, d, 1, r), c, x, y, z, ...rot);
    },
    bead(c, x, y, z, w, h = w, d = w, ...rot) {
      add(oval(8).scale(w, h, d), c, x, y, z, ...rot);
    },
    drum(c, x, y, z, r, h, rt = r, ...rot) {
      add(new CylinderGeometry(rt, r, h, 16), c, x, y, z, ...rot);
    },
    ring(c, x, y, z, r, t, ...rot) {
      add(hoop(r, t), c, x, y, z, ...rot);
    },
    bake() {
      return mergeGeometries(pieces);
    },
  };
}

const vertex = `
  uniform mat4 wall;
  varying vec3 p, n, viewDir, tint, local, eye;
  varying vec2 tex;
  void main(){
    mat4 basis=wall*modelMatrix;
    tint=vec3(1.);
    #ifdef USE_COLOR
      tint=color.rgb;
    #endif
    #ifdef USE_INSTANCING
      basis=basis*instanceMatrix;
    #endif
    #ifdef USE_INSTANCING_COLOR
      tint*=instanceColor;
    #endif
    mat3 axes=mat3(basis);
    n=normalize(axes*(normal/max(vec3(1e-10),vec3(dot(axes[0],axes[0]),dot(axes[1],axes[1]),dot(axes[2],axes[2])))));
    local=position;
    tex=uv;
    p=(basis*vec4(position,1.)).xyz;
    eye=(wall*vec4(cameraPosition,1.)).xyz;
    viewDir=eye-p;
    #include <begin_vertex>
    #include <project_vertex>
  }`;

const fragment = `
  uniform vec4 opening;
  uniform sampler2D picture;
  varying vec3 p, n, viewDir, tint, local, eye;
  varying vec2 tex;
  #ifdef BALL
  float bore(vec3 dir,vec3 center){
    float r=distance(dir,normalize(center));
    return smoothstep(.12,.148,r)+.28*(1.-smoothstep(.086,.119,r))*smoothstep(.06,.11,r);
  }
  #endif
  void main(){
    #ifdef CROSS
      if(p.z<0.){
        if(eye.z<=0.)discard;
        vec2 q=mix(p.xy,eye.xy,-p.z/viewDir.z);
        q+=opening.wz;
        vec2 edge=abs(q)-opening.xy+.044;
        if(length(max(edge,0.))>.044)discard;
      }
    #endif
    vec3 N=normalize(n), V=normalize(viewDir);
    vec3 col=tint;
    float gloss=.14;
    #ifdef BALL
      vec3 d=normalize(local);
      float a=sin(d.x*10.+5.*sin(3.*d.z+1.7*sin(3.*d.y))+3.*sin(5.*d.y));
      col=mix(col*.32,col*1.35,.5+.5*a);
      col=mix(col,vec3(.88,.97,1.),.38*pow(abs(sin(a*2.+d.z*5.)),7.));
      float hole=bore(d,vec3(-.21,.75,.68))*bore(d,vec3(.21,.75,.68))*bore(d,vec3(0.,.32,.96));
      col=mix(vec3(.008,.003,.021),col,hole);
      gloss=hole*.87;
    #endif
    #ifdef BOARD
      col=texture2D(picture,tex).rgb;
      float reflection=pow(abs(sin(p.z*15.+V.x*3.)),22.)*smoothstep(.14,.265,abs(p.x));
      col+=vec3(.22,.12,.052)*reflection;
      col*=1.-.33*smoothstep(.20,.27,abs(p.x));
      gloss=.29;
    #endif
    #ifdef PIN
      col*=.972+.028*sin(245.*tex.x+sin(tex.y*33.));
      if((tex.y>.526 && tex.y<.589)||(tex.y>.61 && tex.y<.645))col=vec3(.88,.012,.033);
      gloss=.23;
    #endif
    #ifdef DECAL
      vec4 label=texture2D(picture,tex);
      if(label.a<.5)discard;
      col=label.rgb;
    #elif defined(SHADE)
      gl_FragColor=vec4(.12,.023,.018,.46*(1.-smoothstep(.04,.5,length(tex-.5))));
      return;
    #elif !defined(LIT)
      vec3 light=normalize(vec3(-.54,.84,.56));
      float key=max(0.,dot(N,light));
      float rim=pow(1.-max(0.,dot(N,V)),3.);
      vec3 H=normalize(light+V);
      col*=vec3(.54,.49,.53)+.17*N.y+vec3(.66,.62,.53)*key+.15*max(0.,N.z);
      col+=gloss*(pow(max(0.,dot(N,H)),38.)+.72*pow(max(0.,dot(N,normalize(V+vec3(.8,.45,.03)))),57.));
      col+=rim*vec3(.11,.066,.035);
      col+=vec3(.018,.064,.062)*max(0.,dot(N,vec3(.87,.07,-.43)));
      col=mix(col,vec3(.046,.033,.098),.69*smoothstep(1.1,4.6,-p.z));
    #endif
    gl_FragColor=vec4(col,1.);
    #include <colorspace_fragment>
  }`;

// The scenery tests only bit 7. Objects that pass through the aperture
// intersect the eye ray with the glass, independently in each stereo view.
export function studio(root, fit) {
  const { width: w, height: h, scale, y } = fit;
  const halfW = w * 0.5 - 0.005,
    halfH = h * 0.5 - 0.005,
    r = 0.044;
  const path = new Shape();
  path.moveTo(-halfW + r, -halfH);
  path.lineTo(halfW - r, -halfH);
  path.quadraticCurveTo(halfW, -halfH, halfW, -halfH + r);
  path.lineTo(halfW, halfH - r);
  path.quadraticCurveTo(halfW, halfH, halfW - r, halfH);
  path.lineTo(-halfW + r, halfH);
  path.quadraticCurveTo(-halfW, halfH, -halfW, halfH - r);
  path.lineTo(-halfW, -halfH + r);
  path.quadraticCurveTo(-halfW, -halfH, -halfW + r, -halfH);
  const mask = new Mesh(
    new ShapeGeometry(path),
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
  mask.position.x = -fit.x / scale;
  mask.position.y = -y / scale;
  mask.renderOrder = -90;
  root.add(mask);
  const uniforms = {
    wall: { value: new Matrix4() },
    opening: { value: new Vector4(halfW, halfH, y / scale, fit.x / scale) },
  };
  const materials = new Map(),
    batches = [];
  function material(type, inside, colors, picture) {
    const key = type + inside + colors;
    if (!picture && materials.has(key)) return materials.get(key);
    const m = new ShaderMaterial({
      vertexColors: colors,
      uniforms: { ...uniforms, picture: { value: picture } },
      defines: { [type]: 1, ...(inside ? {} : { CROSS: 1 }) },
      vertexShader: vertex,
      fragmentShader: fragment,
      transparent: type === 'SHADE',
      depthWrite: type !== 'SHADE',
      stencilWrite: inside,
      stencilRef: 128,
      stencilWriteMask: 0,
      stencilFuncMask: 128,
      stencilFunc: EqualStencilFunc,
    });
    if (!picture) materials.set(key, m);
    return m;
  }
  function mesh(geo, type = 'PAINT', inside = false, picture = null) {
    const obj = new Mesh(geo, material(type, inside, !!geo.attributes.color, picture));
    root.add(obj);
    return obj;
  }
  const color = new Color(),
    matrix = new Matrix4(),
    q = new Quaternion(),
    e = new Euler(),
    pos = new Vector3(),
    size = new Vector3();
  function batch(geo, max, type = 'PAINT', inside = false) {
    const obj = new InstancedMesh(geo, material(type, inside, !!geo.attributes.color, null), max);
    obj.frustumCulled = false;
    obj.count = 0;
    obj.instanceMatrix.setUsage(DynamicDrawUsage);
    obj.setColorAt(0, color.set(0xffffff));
    obj.instanceColor.setUsage(DynamicDrawUsage);
    root.add(obj);
    batches.push(obj);
    return function put(c, x, y, z, w = 1, h = w, d = w, rx = 0, ry = 0, rz = 0, parent = null) {
      if (obj.count >= max) return;
      q.setFromEuler(e.set(rx, ry, rz, 'YXZ'));
      matrix.compose(pos.set(x, y, z), q, size.set(w, h, d));
      if (parent) matrix.premultiply(parent);
      obj.setColorAt(obj.count, color.set(c));
      obj.setMatrixAt(obj.count++, matrix);
    };
  }
  return {
    mesh,
    batch,
    begin() {
      root.updateWorldMatrix(true, false);
      uniforms.wall.value.copy(root.matrixWorld).invert();
      for (const obj of batches) obj.count = 0;
    },
    end() {
      for (const obj of batches)
        if (obj.count) obj.instanceMatrix.needsUpdate = obj.instanceColor.needsUpdate = true;
    },
  };
}
