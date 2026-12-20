import * as T from 'three';

// Geometry and materials belong to the pod. One vertex-painted mesh for a
// rigid assembly, one instance stream for each repeating shape. Every
// surface shades itself, so no scene lights are needed.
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
  plain: 0, scenery: 1, drop: 2, crumb: 3, sugar: 3.0625, wafer: 3.125, layer: 3.1875,
  wedge: 3.25, melon: 3.375, smore: 3.4375, jello: 4, frost: 5, lantern: 6, cloud: 7, marble: 20, butcher: 21,
  sky: 22, gold: 23, iron: 24, sprinkle: 25, shadow: 26, splat: 27, streak: 28,
};

const vertexShader = `
  attribute float pattern;
  uniform mat4 uGlass;
  uniform float uRimY, uTime;
  varying vec3 vPos, vN, vLocal, vColor, vEye;
  varying float vPat;
  varying vec2 vGlass;
  void main() {
    vec4 local = vec4(position, 1.);
    vec3 nrm = normal;
    #ifdef USE_INSTANCING
      local = instanceMatrix * local;
      mat3 basis = mat3(instanceMatrix);
      vec3 sq = vec3(dot(basis[0],basis[0]), dot(basis[1],basis[1]), dot(basis[2],basis[2]));
      nrm = basis * (normal / max(sq, vec3(1e-8)));
    #endif
    vLocal = position;
    vColor = vec3(1.);
    #ifdef USE_COLOR
      vColor = color.rgb;
    #endif
    #ifdef USE_INSTANCING_COLOR
      vColor *= instanceColor;
    #endif
    vPat = pattern;
    if (pattern==7.) {
      local.x += .135*sin(uTime*.22);
      local.y += .049*cos(uTime*.37+local.z);
    }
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
  varying vec3 vPos, vN, vLocal, vColor, vEye;
  varying float vPat;
  varying vec2 vGlass;
  float hash(vec2 p) {
    vec3 q = fract(p.xyx * vec3(.1031,.103,.0973));
    q += dot(q, q.yzx + 33.33);
    return fract((q.x + q.y) * q.z);
  }
  vec3 hue(float h) { return clamp(abs(fract(h + vec3(0.,.667,.333)) * 6. - 3.) - 1., 0., 1.); }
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
    vec3 c = vColor, P = vLocal;
    float spec = .55, shine = 60., glow = 0., metal = 0.;
    if (pat > 21.5 && pat < 22.5) {
      // Sky dome: vertical gradient, a soft sun, candy clouds and night
      // sprinkles. The vertex colour carries the dome's (u, v) coordinates.
      P = vec3(vColor.x, vColor.y, 0.);
      float h = clamp(P.y, 0., 1.);
      vec3 sky = mix(uHorizon, uZenith, smoothstep(.0, .75, h));
      vec2 sd = vec2(P.x - .32, P.y - .62);
      sky += uSun * .55 * exp(-dot(sd, sd) * 48.) * (1. - uNight);
      float cloud = smoothstep(.55, .9, sin(P.x * 9. + sin(P.x * 23.) * .4 + uTime * .05) * .5 + .5) *
        exp(-pow(abs(P.y - .36) * 7., 2.));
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
      vec2 q = P.xy * 2.;
      float r = length(q);
      float a = .61 * (1. - smoothstep(.32, 1., r));
      if (pat > 26.5) {
        float d;
        if (pat > 27.5) {
          // A convex bead pulls a thin tail down the glass.
          float width=.44-.34*q.y;
          d=length(vec2(q.x/width,q.y))-.96;
        } else {
          float phase=fract(vPat)*13.;
          float t=atan(q.y,q.x);
          float finger=max(0.,cos(5.*t+phase));
          float edge=.565+.25*finger*finger*finger+.052*sin(8.*t+.7)+.063*cos(3.*t-phase);
          d=min(r-edge,min(length(q-vec2(.75,.42))-.077,length(q+vec2(.68,.52))-.108));
          d=min(d,length(q-vec2(.89,-.19))-.055);
        }
        a=.94*(1.-smoothstep(-.033,.022,d));
        c*=.57+.45*(1.-smoothstep(-.16,0.,d));
        c+=vec3(.81,.74,.67)*(1.-smoothstep(.01,.062,abs(d+.09)))*smoothstep(.23,.59,q.y-q.x);
        c+=.46*(1.-smoothstep(.02,.11,length(q-vec2(-.23,.22))));
      }
      gl_FragColor = vec4(c, a);
      #include <colorspace_fragment>
      return;
    }
    if (pat < .5) {
    } else if (pat < 1.5) {
      spec = .26; shine = 32.;
      if (N.y > .999 && P.y < -.65) {
        float path = abs(P.z+3.85+.26*sin(P.x*2.3));
        c = mix(c, vec3(1.,.66,.56), 1.-smoothstep(.29,.31,path));
        c += .13*(1.-smoothstep(.013,.028,abs(path-.21)));
        c *= .73+.27*smoothstep(2.5,4.8,length(P.xz));
      }
    } else if (pat < 2.5) {
      float edge = 1.-clamp(dot(N,V),0.,1.);
      c += .24*sqrt(c)*edge + .16*edge*edge;
      spec = 1.52; shine = 69.; glow = .31;
    } else if (pat < 3.5) {
      spec = .11; glow = .23;
      if (vPat>3.04 && vPat<3.1) {
        spec=.84; shine=41.; glow=.5;
      } else if (vPat>3.4) {
        c=mix(c,vec3(1.,.92,.74),1.-smoothstep(.12,.24,abs(P.y+.04)));
        c=mix(c,vec3(.17,.017,.008),1.-smoothstep(.071,.105,abs(P.y-.19)));
      } else if (vPat>3.3) {
        float r=length(P.xz);
        c=mix(c,vec3(.96,1.,.53),smoothstep(.365,.405,r));
        c=mix(c,vec3(.065,.58,.042),smoothstep(.417,.432,r));
        float pip=length((vec2(r,abs(P.z))-vec2(.259,.061))*vec2(.64,1.));
        c=mix(c,vec3(.035,.003,.016),1.-smoothstep(.009,.025,pip));
        spec=.62; shine=49.;
      } else if (vPat>3.1 && vPat<3.16) {
        vec2 cut=P.xy+P.z*vec2(0.,.53);
        vec2 grid=abs(fract((cut.xy+vec2(cut.y,-cut.x))*4.)-.5);
        c*=.68+.55*smoothstep(.32,.48,max(grid.x,grid.y));
        c=mix(c,vec3(1.,.81,.44),1.-smoothstep(.08,.16,abs(P.y)));
      } else if (vPat>3.16) {
        // Toast the crust and leave an aerated crumb on the broken faces.
        float crust=smoothstep(.033,.048,abs(P.y));
        float grain=hash(floor(vec2(P.x-P.z,P.y+P.z)*58.));
        c=mix(c+.156*sqrt(c),c*vec3(.87,.71,.49),crust);
        c*=.81+.25*grain-.24*step(.91,grain);
        if (vPat<3.21) {
          float seam=abs(P.y+.004*sin(P.x*47.));
          c=mix(c,vec3(1.,.94,.77),1.-smoothstep(.012,.021,seam));
          c=mix(c,vec3(.83,.01,.08),1.-smoothstep(.004,.008,seam));
        }
      }
    } else if (pat < 4.5) {
      float edge = 1. - abs(dot(N, V));
      c = c * (.55 + .6 * (1. - edge)) + c * edge * edge * 1.6 + vec3(.25) * pow(edge, 4.);
      glow = .25 + .45 * uNight;
      spec = 1.3; shine = 140.;
    } else if (pat < 5.5) {
      c*=.76+.31*max(0.,N.y);
      c+=.086*(1.-abs(dot(N,V)));
      shine=45.; spec=.53;
    } else if (pat < 6.5) {
      glow=.39+uNight*(.84+.18*sin(uTime*2.+P.x*4.));
      shine=32.; spec=1.1;
    } else if (pat < 7.5) {
      c*=.79+.21*N.y;
      glow=.13;
    } else if (pat < 20.5) {
      float vein = smoothstep(.93, 1., sin(P.x * 7. + 4. * sin(P.y * 3. + P.z * 5.) + P.z * 3.));
      c = mix(c, c * vec3(.82, .8, .95), vein);
      spec = 1.; shine = 100.;
    } else if (pat < 21.5) {
      vec2 board = vec2(P.x*7., P.z);
      float n = hash(vec2(floor(board.x), 3.));
      float cut = abs(fract(board.x)-.5);
      float grain = board.x*32. + 2.*sin(P.z*6.+n*13.) + sin(P.z*13.+P.x*31.);
      c *= .84 + .15*n + .034*cos(grain) + .019*sin(grain*3.7);
      c *= 1.-.22*smoothstep(.477,.5,cut);
      c *= .9+.1*cos(P.z*2.1);
      c += vec3(.068,.04,.02)*exp(-abs(grain-32.*floor(board.x)-14.)*.4);
      spec = .39; shine = 66.;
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
    col += uRim * fres * .35;
    col += c * glow;
    col += uCoat * uCoatK * (.35 + 1.2 * fres);
    col += vec3(3., 1.63, .27) * fres * uFlash;
    if ((pat > .5 && pat < 1.5) || (pat>4.5 && pat<7.5)) {
      float fog = smoothstep(2.4, 7.4, length(vPos.xz));
      col *= .64 + .36*smoothstep(-1.0,.29,P.y);
      vec3 haze=mix(uHorizon,uZenith,.31);
      col = mix(col * (1.-.38*uNight),haze,.045+.32*fog);
      col += uNight*vec3(.11,.048,.19)*fres;
    }
    gl_FragColor = vec4(col, 1.);
    #include <colorspace_fragment>
  }`;

const IDENTITY = new T.Matrix4();
// One shader family. mood supplies the shared light uniforms; glass is the
// pod's inverse root matrix, shared by reference with every material.
export function gloss(mood, glass, { recessed = true, clipSide = null, rim = 0,
  transparent = false, vertexColors = true, coat = null, flash = null } = {}) {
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

export function paint() {
  const pos = [], normals = [], colors = [], indices = [], uv = [], patterns = [];
  const obj = new T.Object3D(), c = new T.Color();
  const state = { pattern: 0 };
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

// The same packed colours appear on hundreds of crumbs and syrup beads.
// Convert the 256 possible channel values once using Three's colour space.
const channel = new Float32Array(256);
const swatch = new T.Color();
for (let i=0; i<256; i++) channel[i] = swatch.setHex(i).b;
export function tintHex(c, hex) {
  c.r = channel[hex >> 16 & 255];
  c.g = channel[hex >> 8 & 255];
  c.b = channel[hex & 255];
  return c;
}

// Instance stream with a colour and a pattern per instance.
export function pool(parent, geo, material, count) {
  const m = new T.InstancedMesh(geo, material, count);
  m.frustumCulled = false;
  const c = new T.Color(), matrix = new T.Matrix4(), angles = new T.Euler(), scale = new T.Vector3();
  m.setColorAt(0, c);
  m.instanceMatrix.setUsage(T.DynamicDrawUsage);
  m.instanceColor.setUsage(T.DynamicDrawUsage);
  const patterns = new T.InstancedBufferAttribute(new Float32Array(count), 1);
  patterns.setUsage(T.DynamicDrawUsage);
  geo.setAttribute('pattern', patterns);
  m.count = 0;
  m.visible = false;
  parent.add(m);
  // Upload only the active prefix. Three clears updateRanges after the
  // upload, so retain the descriptors even across frames with no render.
  const transforms = { start: 0, count: 0 };
  const colours = { start: 0, count: 0 };
  const finishes = { start: 0, count: 0 };
  function upload(attribute, range) {
    attribute.clearUpdateRanges();
    if (m.count < count) {
      range.count = m.count * attribute.itemSize;
      attribute.updateRanges.push(range);
    }
    attribute.needsUpdate = true;
  }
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
      // Write the instance directly, without waking an Object3D's
      // quaternion and world-matrix callbacks for every flying crumb.
      if (rx || ry || rz) {
        matrix.makeRotationFromEuler(angles.set(rx,ry,rz));
        matrix.scale(scale.set(w,h,d));
      } else matrix.makeScale(w,h,d);
      matrix.setPosition(x,y,z);
      if (parentMatrix) matrix.premultiply(parentMatrix);
      return putMatrix(matrix, tintHex(c,color), pattern);
    },
    flush() {
      m.visible = m.count > 0;
      if (!m.visible) return;
      upload(m.instanceMatrix, transforms);
      upload(m.instanceColor, colours);
      upload(patterns, finishes);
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
