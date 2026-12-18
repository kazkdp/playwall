import * as T from 'three';

// Geometry and materials belong to the pod. One vertex-painted mesh for a
// rigid assembly, one instance stream for each repeating shape. Every
// surface uses the same glossy candy shader, so no scene lights are needed.
export function windowed(material) {
  material.stencilWrite = true;
  material.stencilRef = 128;
  material.stencilFunc = T.EqualStencilFunc;
  material.stencilFuncMask = 0x80;
  material.stencilWriteMask = 0;
  return material;
}

// Surface patterns, read per vertex or per instance from the `pattern`
// attribute. The numbers are part of the shader contract below.
export const PAT = {
  plain: 0, pancake: 1, syrup: 2, waffle: 3, jello: 4, frosting: 5, swirl: 6, sesame: 7,
  lettuce: 8, can: 9, rainbow: 10, chili: 11, lemon: 12, berry: 13, blueberry: 14,
  cheese: 15, patty: 16, butter: 17, cake: 18, crown: 19, marble: 20, butcher: 21,
  sky: 22, gold: 23, iron: 24, sprinkle: 25, shadow: 26,
};

const vertexShader = `
  attribute float pattern;
  uniform mat4 uGlass;
  uniform float uRimY;
  #ifdef HARDWARE
    // Hinged parts of the one wall-hardware draw: 1 dial, 2 bell, 3+ medals.
    attribute float part;
    uniform vec2 uTurn;
    uniform float uSwing;
    uniform vec3 uDialAt, uBellAt;
    uniform vec4 uMedals[6];
  #endif
  varying vec3 vPos, vN, vLocal, vLocalN, vColor, vEye;
  varying float vPat;
  varying vec2 vGlass;
  void main() {
    vec4 local = vec4(position, 1.);
    vec3 nrm = normal;
    #ifdef HARDWARE
      if (part > .5 && part < 1.5) {
        mat2 hinge = mat2(uTurn.x, -uTurn.y, uTurn.y, uTurn.x);
        local.xz = uDialAt.xz + hinge * (local.xz - uDialAt.xz);
        nrm.xz = hinge * nrm.xz;
      } else if (part > 1.5 && part < 2.5) {
        float c = cos(uSwing), s = sin(uSwing);
        mat2 swing = mat2(c, s, -s, c);
        local.xy = uBellAt.xy + swing * (local.xy - uBellAt.xy);
        nrm.xy = swing * nrm.xy;
      } else if (part > 2.5) {
        vec4 medal = uMedals[int(part + .5) - 3];
        local.xyz = medal.xyz + local.xyz * medal.w;
      }
    #endif
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      mat3 basis = mat3(instanceMatrix);
      vec3 sq = vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2]));
      nrm = basis * (normal / max(sq, vec3(1e-8)));
    #endif
    vLocal = position;
    vLocalN = normal;
    vColor = vec3(1.);
    #ifdef USE_COLOR
      vColor = color.rgb;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vColor *= instanceColor;
    #endif
    vPat = pattern;
    vec4 world = modelMatrix * local;
    // Shade and clip in glass-local metres so the light stays fixed to the wall.
    vec4 glass = uGlass * world;
    vPos = glass.xyz;
    vN = normalize(mat3(uGlass) * mat3(modelMatrix) * nrm);
    vEye = (uGlass * vec4(cameraPosition, 1.)).xyz;
    vGlass = glass.yz;
    #ifdef CLIP_RIM
      vGlass.x = (vGlass.x - uRimY) * vEye.z + (uRimY - vEye.y) * vGlass.y;
    #endif
    gl_Position = projectionMatrix * viewMatrix * world;
  }`;

const fragmentShader = `
  uniform vec3 uSky, uGround, uSun, uRim, uZenith, uHorizon, uCoat;
  uniform float uNight, uTime, uFlash, uCoatK;
  varying vec3 vPos, vN, vLocal, vLocalN, vColor, vEye;
  varying float vPat;
  varying vec2 vGlass;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.,.667,.333)) * 6. - 3.) - 1., 0., 1.); }
  float dots(vec2 p, float cells, float size, float density) {
    vec2 g = p * cells, id = floor(g);
    vec2 d = fract(g) - .25 - .5 * vec2(hash(id), hash(id + 7.));
    return step(1. - density, hash(id + 3.)) * (1. - smoothstep(size * .7, size, length(d)));
  }
  void main() {
    #if defined(CLIP_NEAR)
      if (vGlass.y < 0.) discard;
    #elif defined(CLIP_RIM)
      if (vGlass.y < 0. || vGlass.x > 0.) discard;
    #elif defined(CLIP_FAR)
      if (vGlass.y >= 0.) discard;
    #endif
    float pat = floor(vPat + .5);
    vec3 N = normalize(vN), V = normalize(vEye - vPos);
    vec3 c = vColor, P = vLocal, Nl = vLocalN;
    float spec = .55, shine = 60., glow = 0., metal = 0., sheen = 0.;
    float ang = atan(P.z, P.x);
    if (pat > 21.5 && pat < 22.5) {
      // Sky dome: vertical gradient, a soft sun, candy clouds and night
      // sprinkles. The vertex colour carries the dome's (u, v) coordinates.
      P = vec3(vColor.x, vColor.y, 0.);
      float h = clamp(P.y, 0., 1.);
      vec3 sky = mix(uHorizon, uZenith, smoothstep(.0, .75, h));
      vec2 sd = vec2(P.x - .32, P.y - .62);
      sky += uSun * .55 * exp(-dot(sd, sd) * 48.) * (1. - uNight);
      float cloud = smoothstep(.55, .9, sin(P.x * 9. + sin(P.x * 23.) * .4 + uTime * .05) * .5 + .5) *
        exp(-pow((P.y - .36) * 7., 2.));
      sky = mix(sky, vec3(1.,.97,.99), cloud * .55 * (1. - .6 * uNight));
      vec2 st = vec2(P.x * 60., P.y * 34.);
      vec2 id = floor(st);
      float seed = hash(id);
      float tw = .6 + .4 * sin(uTime * (1.5 + seed * 4.) + seed * 40.);
      float star = step(.86, seed) * (1. - smoothstep(.05, .16, length(fract(st) - .5))) * tw;
      sky += uNight * star * hue(seed * 3. + uTime * .1) * 1.6 * smoothstep(.12, .3, h);
      gl_FragColor = vec4(sky, 1.);
      #include <colorspace_fragment>
      return;
    }
    if (pat > 25.5) {
      // Soft painted contact shadow or splat, alpha from the disc radius.
      float r = length(P.xy) * 2.;
      float a = (1. - smoothstep(.45, 1., r)) * (.32 + .55 * step(.25, max(c.r, max(c.g, c.b))));
      gl_FragColor = vec4(c * (.9 + .2 * (1. - r)), a);
      #include <colorspace_fragment>
      return;
    }
    if (pat < .5) {
    } else if (pat < 1.5) {
      // Pancake: browned mottled faces, fluffy pale crumb round the edge.
      float face = smoothstep(.55, .8, abs(Nl.y));
      float mottle = smoothstep(.35, .75, hash(floor(P.xz * 26.)) * .6 + .5 * sin(P.x * 31.) * sin(P.z * 27.));
      c = mix(c * vec3(1.18, 1.12, .92), c * mix(vec3(.82, .55, .3), vec3(1.), .35 + .35 * mottle), face);
      c *= .9 + .1 * sin(P.y * 40.);
      spec = .28; shine = 22.; sheen = .2;
    } else if (pat < 2.5) {
      float drip = smoothstep(.2, .8, sin(ang * 7.) * .5 + .5) * smoothstep(.1, -.5, P.y);
      c *= 1. - .25 * drip;
      spec = 1.2; shine = 110.; glow = .12;
    } else if (pat < 3.5) {
      vec3 g = abs(fract(P * 7.) - .5);
      float groove = smoothstep(.38, .47, max(g.x, g.z)) * step(.5, abs(Nl.y)) +
        smoothstep(.38, .47, max(g.x, g.y)) * step(.5, abs(Nl.z));
      c *= 1. - .42 * groove;
      spec = .35; shine = 30.;
    } else if (pat < 4.5) {
      float edge = 1. - abs(dot(N, V));
      c = c * (.55 + .6 * (1. - edge)) + c * edge * edge * 1.6 + vec3(.25) * pow(edge, 4.);
      glow = .25 + .45 * uNight;
      spec = 1.3; shine = 140.;
    } else if (pat < 5.5) {
      // Frosting on the front or top, dough below, rainbow sprinkles.
      float top = smoothstep(-.05, .12, P.y + .15 * sin(ang * 5.)) * step(.0, Nl.y + .25);
      top = max(top, smoothstep(.0, .1, P.z) * step(.3, abs(Nl.z)));
      vec3 dough = vec3(.92, .62, .3);
      float s = dots(vec2(ang * 1.6, P.y * 3. + P.z * 3.), 9., .18, .45);
      vec3 cream = mix(c, hue(hash(floor(vec2(ang * 14.4, P.y * 27. + P.z * 27.)))), s);
      c = mix(dough, cream, top);
      spec = .9; shine = 80.;
    } else if (pat < 6.5) {
      float r = length(P.xy), a = atan(P.y, P.x);
      float band = step(.5, fract(a / 6.2832 * 5. + r * 3.2 - uTime * .0));
      c = mix(vec3(1.,.97,.95), c, band * step(.5, abs(Nl.z)));
      spec = 1.1; shine = 120.;
    } else if (pat < 7.5) {
      float s = dots(vec2(ang * 1.4, P.y * 4.), 7., .13, .5) * step(.0, P.y);
      c = mix(c, vec3(1., .96, .82), s);
      c *= .85 + .3 * smoothstep(-.3, .5, P.y);
      spec = .6; shine = 45.;
    } else if (pat < 8.5) {
      c *= .8 + .35 * smoothstep(.2, 1., sin(ang * 12. + P.y * 9.));
      c += vec3(.25, .35, .05) * smoothstep(.4, .5, length(P.xz));
      spec = .8; shine = 60.;
    } else if (pat < 9.5) {
      float band = step(abs(P.y), .16);
      float ends = step(.42, abs(P.y));
      c = mix(c, vec3(1.), band);
      c = mix(c, vec3(.85, .88, .95), ends);
      metal = ends; spec = 1.2; shine = 140.;
    } else if (pat < 10.5) {
      c = mix(c, hue(ang / 6.2832 + P.y * 1.5 + uTime * .35), .85);
      glow = .25; spec = 1.1; shine = 120.;
    } else if (pat < 11.5) {
      float stem = smoothstep(.36, .42, P.y);
      c = mix(c, vec3(.1, .75, .15), stem);
      glow = (.35 + .25 * sin(uTime * 9.)) * (1. - stem);
      spec = 1.2; shine = 110.;
    } else if (pat < 12.5) {
      c *= .88 + .12 * sin(P.x * 70.) * sin(P.y * 70.) * sin(P.z * 70.);
      c = mix(c, vec3(.6, .85, .2), smoothstep(.43, .5, abs(P.y)));
      spec = 1.; shine = 90.;
    } else if (pat < 13.5) {
      float seeds = dots(vec2(ang * 1.5, P.y * 4.), 8., .12, .7);
      c = mix(c, vec3(1., .9, .35), seeds);
      c = mix(c, vec3(.15, .7, .2), smoothstep(.33, .4, P.y));
      spec = 1.2; shine = 120.;
    } else if (pat < 14.5) {
      c = mix(c, c * .45, smoothstep(.38, .48, P.y));
      sheen = .25; spec = .7; shine = 50.;
    } else if (pat < 15.5) {
      float holes = dots(P.xz * 1.3 + P.y, 5., .2, .45) + dots(P.xy * 1.3, 5., .2, .45);
      c *= 1. - .3 * clamp(holes, 0., 1.);
      spec = .7; shine = 50.;
    } else if (pat < 16.5) {
      float grill = step(.5, abs(Nl.y)) * smoothstep(.82, .95, sin((P.x + P.z) * 30.));
      c *= (1. - .45 * grill) * (.8 + .2 * hash(floor(P.xz * 40.)));
      spec = .5; shine = 35.;
    } else if (pat < 17.5) {
      spec = 1.4; shine = 150.; glow = .08;
    } else if (pat < 18.5) {
      float top = smoothstep(.36, .46, P.y);
      float piping = smoothstep(.6, .9, sin(ang * 18.)) * smoothstep(.3, .42, abs(P.y)) * (1. - top);
      vec3 cream = vec3(1., .96, .98);
      c = mix(c, cream, top);
      c = mix(c, hue(ang / 6.2832 + uTime * .2), piping);
      float s = dots(vec2(ang * 1.5, P.y * 3.), 10., .12, .35) * (1. - top);
      c = mix(c, hue(hash(floor(vec2(ang * 15., P.y * 30.)))), s);
      spec = .9; shine = 80.;
    } else if (pat < 19.5) {
      c = mix(c, hue(P.x * 2. + P.y + uTime * .5), .7);
      glow = .5 + .2 * sin(uTime * 6.); spec = 1.3; shine = 140.;
    } else if (pat < 20.5) {
      float vein = smoothstep(.93, 1., sin(P.x * 7. + 4. * sin(P.y * 3. + P.z * 5.) + P.z * 3.));
      c = mix(c, c * vec3(.82, .8, .95), vein);
      spec = 1.; shine = 100.;
    } else if (pat < 21.5) {
      float strip = step(.5, fract(P.x * 9.));
      c *= .9 + .1 * strip + .05 * sin(P.z * 60. + sin(P.x * 30.) * 2.);
      spec = .5; shine = 40.;
    } else if (pat < 23.5) {
      metal = 1.; spec = 1.5; shine = 90.;
      // Hammered dimples break up the reflection.
      N = normalize(N + .09 * vec3(sin(P.x * 90.) * cos(P.y * 80.), sin(P.y * 70. + P.z * 60.), cos(P.z * 85.)));
    } else if (pat < 24.5) {
      metal = .5; spec = .9; shine = 50.;
    } else {
      c = mix(c, hue(hash(floor(P.xy * 40.))), .8);
      glow = .5;
    }
    vec3 L = normalize(vec3(-.45, .85, .6));
    float dif = max(dot(N, L), 0.);
    float hemi = .5 + .5 * N.y;
    vec3 amb = mix(uGround, uSky, hemi);
    vec3 col = c * (amb * .62 + uSun * dif * .62 + .08);
    vec3 R = reflect(-V, N);
    float fres = pow(1. - clamp(dot(N, V), 0., 1.), 3.);
    if (metal > 0.) {
      float env = .5 + .5 * sin(2.6 * R.x + 3. * sin(3.7 * R.y + R.z * 4.));
      vec3 refl = mix(c * .35, c * 1.45 + vec3(.18, .15, .05), smoothstep(-.2, .7, R.y) * (.5 + .5 * env));
      col = mix(col, refl, metal * .8);
    }
    vec3 H = normalize(L + V);
    col += uSun * spec * pow(max(dot(N, H), 0.), shine);
    // Studio strip highlight sliding with each eye, plus a coloured rim.
    col += vec3(.9) * spec * .35 * exp(-abs(R.y - .55) * 18.) * smoothstep(-.4, .2, R.z);
    col += uRim * fres * (.35 + sheen);
    col += c * glow;
    col += uCoat * uCoatK * (.35 + 1.2 * fres);
    col += vec3(3., 1.63, .27) * fres * uFlash;
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

const IDENTITY = new T.Matrix4();
// One shader family. mood supplies the shared light uniforms; glass is the
// pod's inverse root matrix, shared by reference with every material.
export function gloss(mood, glass, { recessed = true, clipSide = null, rim = 0,
  transparent = false, vertexColors = true, coat = null, flash = null, hardware = null } = {}) {
  const u = mood.uniforms;
  const m = new T.ShaderMaterial({
    vertexShader, fragmentShader, vertexColors, transparent, depthWrite: !transparent,
    uniforms: {
      uSky: u.uSky, uGround: u.uGround, uSun: u.uSun, uRim: u.uRim, uZenith: u.uZenith,
      uHorizon: u.uHorizon, uNight: u.uNight, uTime: u.uTime,
      uGlass: { value: glass ?? IDENTITY }, uRimY: { value: rim },
      uFlash: flash ?? { value: 0 },
      uCoat: coat?.color ?? { value: new T.Color(0) }, uCoatK: coat?.k ?? { value: 0 },
    },
  });
  if (hardware) {
    m.defines.HARDWARE = '';
    Object.assign(m.uniforms, hardware);
  }
  if (clipSide === 'near') m.defines.CLIP_NEAR = '';
  else if (clipSide === 'rim') m.defines.CLIP_RIM = '';
  else if (clipSide === 'far') m.defines.CLIP_FAR = '';
  return recessed ? windowed(m) : m;
}

export function roundedBox(bevel = .055) {
  const g = new T.BoxGeometry(1, 1, 1, 3, 3, 3);
  const p = g.attributes.position, n = g.attributes.normal, uv = g.attributes.uv;
  const v = new T.Vector3(), core = new T.Vector3();
  const adjust = u => u === 0 || u === 1 ? u : u < .5 ? bevel : 1 - bevel;
  const inner = .5 - bevel;
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    for (let j = 0; j < 3; j++) {
      const x = v.getComponent(j);
      v.setComponent(j, Math.sign(x) * (Math.abs(x) > .4 ? .5 : inner));
    }
    core.copy(v).clampScalar(-inner, inner);
    v.sub(core).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
    core.addScaledVector(v, bevel);
    p.setXYZ(i, core.x, core.y, core.z);
    uv.setXY(i, adjust(uv.getX(i)), adjust(uv.getY(i)));
  }
  return g;
}

// A soft-edged puck, axis Y, unit height and diameter.
export function puck(segments = 20) {
  const profile = [];
  const r = .5, e = .14;
  profile.push(new T.Vector2(0, -.5));
  for (let i = 0; i <= 4; i++) {
    const a = -Math.PI / 2 + i * Math.PI / 8;
    profile.push(new T.Vector2(r - e + e * Math.cos(a), -.5 + e + e * Math.sin(a)));
  }
  for (let i = 0; i <= 4; i++) {
    const a = i * Math.PI / 8;
    profile.push(new T.Vector2(r - e + e * Math.cos(a), .5 - e + e * Math.sin(a)));
  }
  profile.push(new T.Vector2(0, .5));
  const g = new T.LatheGeometry(profile, segments);
  g.computeVertexNormals();
  return g;
}

export function paint() {
  const pos = [], normals = [], colors = [], indices = [], uv = [], patterns = [], parts = [];
  const obj = new T.Object3D(), c = new T.Color();
  const state = { pattern: 0, part: 0 };
  function add(g, color, x, y, z, w = 1, h = 1, d = 1, rx = 0, ry = 0, rz = 0) {
    obj.position.set(x, y, z);
    obj.scale.set(w, h, d);
    obj.rotation.set(rx, ry, rz);
    obj.updateMatrix();
    g.applyMatrix4(obj.matrix);
    const base = pos.length / 3, p = g.attributes.position, n = g.attributes.normal;
    const each = typeof color === 'function';
    if (!each) c.setHex(color);
    for (let i = 0; i < p.count; i++) {
      if (each) color(c, p.getX(i), p.getY(i), p.getZ(i));
      pos.push(p.getX(i), p.getY(i), p.getZ(i));
      normals.push(n.getX(i), n.getY(i), n.getZ(i));
      colors.push(c.r, c.g, c.b);
      patterns.push(state.pattern);
      parts.push(state.part);
      const tex = g.attributes.uv;
      uv.push(tex?.getX(i) ?? 0, tex?.getY(i) ?? 0);
    }
    if (g.index) {
      for (let i = 0; i < g.index.count; i++) indices.push(base + g.index.getX(i));
    } else for (let i = 0; i < p.count; i++) indices.push(base + i);
    g.dispose();
  }
  return {
    add, state,
    get vertexCount() { return pos.length / 3; },
    box(color, ...args) { add(new T.BoxGeometry(), color, ...args); },
    soft(color, ...args) { add(roundedBox(), color, ...args); },
    oval(color, ...args) { add(new T.SphereGeometry(.5, 12, 8), color, ...args); },
    drum(color, ...args) { add(new T.CylinderGeometry(.5, .5, 1, 16), color, ...args); },
    ring(color, ...args) { add(new T.TorusGeometry(.45, .05, 6, 24), color, ...args); },
    geometry() {
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
      g.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
      g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
      g.setAttribute('pattern', new T.Float32BufferAttribute(patterns, 1));
      g.setAttribute('part', new T.Float32BufferAttribute(parts, 1));
      g.setIndex(indices);
      return g;
    },
  };
}

export function mesh(parent, geometry, material) {
  const m = new T.Mesh(geometry, material);
  parent.add(m);
  return m;
}

// Instance stream with a colour and a pattern per instance.
export function pool(parent, geo, material, count) {
  const m = new T.InstancedMesh(geo, material, count);
  m.frustumCulled = false;
  const c = new T.Color(), pose = new T.Object3D();
  m.setColorAt(0, c);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  const patterns = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  patterns.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('pattern', patterns);
  m.count = 0;
  m.visible = false;
  parent.add(m);
  function putMatrix(matrix, color, pattern = 0) {
    if (m.count >= count) return -1;
    m.setMatrixAt(m.count, matrix);
    m.setColorAt(m.count, color);
    patterns.array[m.count] = pattern;
    return m.count++;
  }
  return {
    mesh: m, color: c, putMatrix,
    clear() { m.count = 0; },
    put(x, y, z, w, h, d, color = 0xffffff, rx = 0, ry = 0, rz = 0, parentMatrix = null, pattern = 0) {
      if (m.count >= count) return -1;
      pose.position.set(x, y, z);
      pose.scale.set(w, h, d);
      pose.rotation.set(rx, ry, rz);
      pose.updateMatrix();
      if (parentMatrix) pose.matrix.premultiply(parentMatrix);
      return putMatrix(pose.matrix, c.setHex(color), pattern);
    },
    flush() {
      m.visible = m.count > 0;
      if (!m.visible) return;
      m.instanceMatrix.needsUpdate = true;
      m.instanceColor.needsUpdate = true;
      patterns.needsUpdate = true;
    },
  };
}

export function disposeArt(root) {
  const owned = new Set();
  root.traverse(o => {
    if (o.isInstancedMesh) o.dispose();
    if (o.geometry) owned.add(o.geometry);
    if (o.material) owned.add(o.material);
  });
  for (const resource of owned) resource.dispose();
  root.removeFromParent();
}
