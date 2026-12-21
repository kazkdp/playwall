import { BufferGeometry, BufferAttribute, DynamicDrawUsage, Mesh, ShaderMaterial } from '@iwsdk/core';
import { TAU, vec } from './models.js';

// Transport a radial frame down each run. Only contiguous rings share
// triangles. This lets old water fall away when the tap closes or aim jumps.
export function tube(root, uniforms, capacity, sides, fabric = false) {
  const geo = new BufferGeometry(),
    stride = sides + 1;
  function buffer(name, n) {
    const a = new BufferAttribute(new Float32Array(capacity * stride * n), n).setUsage(DynamicDrawUsage);
    geo.setAttribute(name, a);
    return a;
  }
  const pos = buffer('position', 3),
    norm = buffer('normal', 3),
    uv = buffer('uv', 2);
  const index = new BufferAttribute(new Uint16Array(capacity * sides * 6), 1).setUsage(DynamicDrawUsage);
  geo.setIndex(index);
  const mat = new ShaderMaterial({
    uniforms,
    vertexShader: surfaceVertex,
    fragmentShader: surfaceFragment,
    defines: fabric ? { WEAVE: 1 } : {},
    transparent: !fabric,
    depthWrite: true,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = fabric ? 'Herringbone jacket' : 'Ballistic water';
  mesh.frustumCulled = false;
  mesh.renderOrder = fabric ? 0 : 3;
  root.add(mesh);
  const rings = Array.from({ length: capacity }, () => ({ p: vec(), r: 0, u: 0, first: false }));
  const axis = vec(),
    tangent = vec(),
    cross = vec(),
    radial = vec();
  const cos = [],
    sin = [];
  for (let i = 0; i <= sides; i++) {
    cos.push(Math.cos((i * TAU) / sides));
    sin.push(Math.sin((i * TAU) / sides));
  }
  function draw(count, t) {
    let k = 0;
    for (let i = 0; i < count; i++) {
      const a = rings[i],
        prev = a.first ? a : rings[i - 1],
        next = i + 1 < count && !rings[i + 1].first ? rings[i + 1] : a;
      tangent.subVectors(next.p, prev.p);
      const len = tangent.length();
      if (len < 1e-6) tangent.set(0, 0, -1);
      else tangent.divideScalar(len);
      if (a.first || Math.abs(axis.dot(tangent)) > 0.98) {
        if (Math.abs(tangent.x) < 0.92) axis.set(1, 0, 0);
        else axis.set(0, 1, 0);
      }
      cross.crossVectors(tangent, axis).normalize();
      axis.crossVectors(cross, tangent);
      const slope = (next.r - prev.r) / Math.max(len, 0.001);
      const amp = fabric ? 0 : Math.min(0.22, a.u * 1.05);
      const wave = 46 * a.u - 14 * t;
      for (let j = 0; j <= sides; j++) {
        const v = i * stride + j;
        radial.copy(axis).multiplyScalar(cos[j]).addScaledVector(cross, sin[j]);
        const d =
          a.r * (1 + amp * (Math.sin(wave + (j * TAU * 3) / sides) + 0.55 * Math.cos(wave * 1.63 - (j * TAU * 2) / sides)));
        pos.setXYZ(v, a.p.x + d * radial.x, a.p.y + d * radial.y, a.p.z + d * radial.z);
        radial.addScaledVector(tangent, -slope);
        norm.setXYZ(v, radial.x, radial.y, radial.z);
        uv.setXY(v, j / sides, a.u);
        if (j === sides || a.first) continue;
        const b = v - stride,
          arr = index.array;
        arr[k++] = b;
        arr[k++] = b + 1;
        arr[k++] = v;
        arr[k++] = v;
        arr[k++] = b + 1;
        arr[k++] = v + 1;
      }
    }
    mesh.visible = k > 0;
    geo.setDrawRange(0, k);
    if (k) pos.needsUpdate = norm.needsUpdate = uv.needsUpdate = index.needsUpdate = true;
  }
  return { rings, draw, mesh };
}

export const surfaceVertex = /* glsl */ `
varying vec3 V,N,P;
varying vec2 tex;
void main() {
  vec4 p=vec4(position,1.);
  N=normal;
  #ifdef USE_INSTANCING
    p=instanceMatrix*p;
    mat3 m=mat3(instanceMatrix);
    N=m*(normal/max(vec3(1.e-12),vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
  #endif
  P=p.xyz;
  tex=uv;
  vec4 w=modelMatrix*p;
  V=(cameraPosition-w.xyz)*mat3(modelMatrix);
  gl_Position=projectionMatrix*viewMatrix*w;
}`;

// The eye-to-fragment line, rather than the fragment's xy, must pass
// through the aperture. This works separately for both eyes in a single draw.
export const surfaceFragment = /* glsl */ `
uniform float time;
uniform vec2 aperture;
varying vec3 V,N,P;
varying vec2 tex;
void main(){
  vec3 v=normalize(V), n=normalize(N);
  float nv=clamp(dot(n,v),0.,1.);
  float rim=pow(1.-nv,2.4);
  #ifdef WEAVE
    vec2 a=tex*vec2(36.,236.);
    float fiber=sin(6.283*(a.x+a.y))*sin(6.283*(a.x-a.y));
    float band=smoothstep(.92,.96,cos(tex.x*25.1327));
    vec3 c=mix(vec3(.55,.012,.024),vec3(.97,.22,.08),band)*(.66+.29*n.y+.12*fiber)+.14*rim;
    gl_FragColor=vec4(c,1.);
  #else
    if(P.z<0. && (V.z<=0. || any(greaterThan(abs(P.xy-V.xy*(P.z/V.z)),aperture)))) discard;
    // Two rates of surface travel break up the long reflected streaks.
    float phase=tex.y*92.-time*31.;
    float braid=cos(tex.x*50.2655+phase*.6+sin(phase*.4+tex.x*12.5664));
    float ripple=sin(phase+tex.x*18.85)+.6*sin(phase*2.1+tex.x*31.416);
    n=normalize(n+(.07+.066*braid)*vec3(ripple,cos(phase),sin(phase*.7)));
    vec3 r=reflect(-v,n);
    float strip=smoothstep(.86,.995,cos(12.*r.x+3.1*r.z+ripple*.64));
    float sky=smoothstep(-.1,.9,r.y);
    float flash=pow(max(dot(r,vec3(-.36,.80,.48)),0.),18.);
    float air=smoothstep(.034,.207,tex.y)*smoothstep(.24,1.17,ripple+.38*braid);
    float glint=smoothstep(.78,1.,braid)*(.35+.65*smoothstep(-.82,.92,ripple));
    vec3 reflection=mix(vec3(.13,.22,.46),vec3(.72,.95,1.),sky);
    reflection+=vec3(1.,.54,.18)*.55*smoothstep(.93,.999,cos(19.*r.z))*max(0.,-r.y);
    vec3 body=mix(vec3(.018,.28,.55),vec3(.11,.65,.85),nv*nv);
    vec3 col=mix(body,reflection,.24+.6*rim)+vec3(.78,.95,1.)*(flash+.32*rim+.66*strip+.68*air+.49*glint);
    gl_FragColor=vec4(col,clamp(.63+rim*.44+.28*strip+.4*air+.2*glint,.63,1.));
  #endif
  #include <colorspace_fragment>
}`;
