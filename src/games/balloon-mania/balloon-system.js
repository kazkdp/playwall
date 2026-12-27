import {
  InstancedMesh,
  InstancedBufferAttribute,
  LatheGeometry,
  BufferGeometry,
  Float32BufferAttribute,
  ShaderMaterial,
  Vector2,
  Matrix4,
  Color,
  DoubleSide,
  MeshBasicMaterial,
  PlaneGeometry,
  CanvasTexture,
  SRGBColorSpace,
} from '@iwsdk/core';
const glint = new Color(0xfff8ce);
const palette = [0xff325c, 0x00caff, 0xffbd19, 0x8955ff, 0x07db95, 0xff6632].map((c) => new Color(c));
function createStringGeometry() {
  const segs = 6;
  const w = 0.0032;
  const len = 0.315;
  const pos = [];
  const uv = [];
  const idx = [];
  for (let i = 0; i <= segs; i++) {
    const v = i / segs;
    const y = -v * len;
    const hw = w * (1 - v * 0.35);
    pos.push(-hw, y, 0, hw, y, 0);
    uv.push(0, v, 1, v);
  }
  for (let i = 0; i < segs; i++) {
    const a = i * 2;
    idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(idx);
  return geo;
}
function createShredGeometry() {
  // Gently curled diamond-petal that catches specular motion as it tumbles
  const pos = new Float32Array([
    -0.022,
    0.0,
    0.005, // left wing (curled up)
    0.0,
    -0.028,
    -0.004, // bottom tip
    0.0,
    0.0,
    0.002, // center spine
    0.0,
    0.028,
    -0.004, // top tip
    0.022,
    0.0,
    0.005, // right wing (curled up)
  ]);
  const idx = [0, 1, 2, 0, 2, 3, 2, 1, 4, 2, 4, 3];
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setIndex(idx);
  geo.computeVertexNormals();
  return geo;
}
function createShadowTexture() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  g.addColorStop(0.0, 'rgba(18, 12, 24, 0.42)');
  g.addColorStop(0.55, 'rgba(18, 12, 24, 0.16)');
  g.addColorStop(1.0, 'rgba(18, 12, 24, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

const clip = `
varying vec3 wall;
varying float emerging;
uniform vec2 pane;
void clipPane(){
 vec2 q=abs(wall.xy)-pane+.055;
 if(emerging>.5 && wall.z<0. && length(max(q,0.))+min(max(q.x,q.y),0.)>.055)discard;
}`;
function latex(pane) {
  const points = [new Vector2(0, -1.18), new Vector2(0.115, -1.16), new Vector2(0.05, -1.04)];
  for (let i = 0; i <= 13; i++) {
    const a = (Math.PI * i) / 13;
    points.push(new Vector2((0.96 - 0.08 * Math.cos(a)) * Math.sin(a), -1.04 * Math.cos(a)));
  }
  const geometry = new LatheGeometry(points, 24);
  geometry.setAttribute('motion', new InstancedBufferAttribute(new Float32Array(90 * 4), 4));
  geometry.setAttribute('dent', new InstancedBufferAttribute(new Float32Array(90 * 4), 4));
  const material = new ShaderMaterial({
    uniforms: { pane: { value: pane } },
    vertexShader: `
 attribute vec4 motion,dent;
 varying vec3 wall,N,V,c;
 varying float emerging,flash;
 void main(){
 vec3 p=position;
 float speed=length(motion.xyz);
 vec3 axis=motion.xyz/max(.001,speed);
 float stretch=min(.13,speed*.04)-abs(motion.w)*cos(6.0*(.20-abs(motion.w)));
 p+=stretch*(1.5*axis*dot(p,axis)-.5*p);
 p-=dent.xyz*pow(max(dot(normal,dent.xyz),0.),4.)*dent.w*.42;
 wall=(instanceMatrix*vec4(p,1.)).xyz;
 vec4 mv=modelViewMatrix*vec4(wall,1.);
 V=-mv.xyz;N=normalMatrix*normal;c=instanceColor;
 emerging=motion.w<0.?1.:0.;flash=dent.w;
 gl_Position=projectionMatrix*mv;
 }`,
    fragmentShader:
      clip +
      `
 varying vec3 N,V,c;
 varying float flash;
 void main(){
 clipPane();
 vec3 n=normalize(N),v=normalize(V);
float nv = clamp(dot(n, v), 0.0, 1.0);
float d = clamp(dot(n, normalize(vec3(0.35, 0.85, 0.45))) * 0.5 + 0.5, 0.0, 1.0);
float lum = dot(c, vec3(0.2126, 0.7152, 0.0722));
vec3 deep = max(vec3(0.0), mix(vec3(lum), c, 1.18));
vec3 col = mix(deep * 0.42, c * 1.12, smoothstep(0.0, 0.8, d));
col += c * pow(1.0 - nv, 2.0) * 0.5 + vec3(0.05) * pow(1.0 - nv, 4.0);
vec3 h = normalize(normalize(vec3(-0.55, 0.8, 0.55)) + v);
float shine = smoothstep(0.975, 0.988, dot(n, h));
float halo = pow(max(dot(n, h), 0.0), 14.0) * 0.22;
col = mix(col, vec3(1.0), clamp(shine * 0.85 + halo, 0.0, 1.0));
gl_FragColor = vec4(col+flash*.12, 1.0);
#include <colorspace_fragment>
 }`,
  });
  return new InstancedMesh(geometry, material, 90);
}
function strings(pane) {
  const geo = createStringGeometry();
  geo.setAttribute('start', new InstancedBufferAttribute(new Float32Array(90), 1));
  return new InstancedMesh(
    geo,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { t: { value: 0 }, pane: { value: pane } },
      vertexShader: `
 uniform float t;attribute float start;varying vec3 wall;varying float emerging;
 void main(){
 emerging=start;
 wall=(instanceMatrix*vec4(position,1.)).xyz;
 wall.x+=.036*uv.y*sin(t*2.+uv.y*5.+wall.z);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(wall,1.);
 }`,
      fragmentShader:
        clip +
        `
 void main(){clipPane();gl_FragColor=vec4(.94,.88,.81,1.);}`,
    }),
    90,
  );
}
function windowPanel(w, h) {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = Math.round((768 * h) / w);
  const ctx = canvas.getContext('2d'),
    map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const panel = new InstancedMesh(new PlaneGeometry(w, h), new MeshBasicMaterial({ map, alphaTest: 0.5 }), 1);
  panel.position.z = -0.38;
  let last = -1;
  function paint(n) {
    if (n === last) return;
    last = n;
    const W = canvas.width,
      H = canvas.height;
    ctx.clearRect(0, 0, W, H);
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    sky.addColorStop(0, '#342391');
    sky.addColorStop(1, '#08cde0');
    for (const [pad, fill] of [
      [0, '#30227a'],
      [8, '#fff6dd'],
      [21, sky],
    ]) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.roundRect(pad, pad, W - 2 * pad, H - 2 * pad, 55 - pad);
      ctx.fill();
    }
    for (let i = 0; i < 32; i++) {
      ctx.fillStyle = ['#ffffff77', '#ffdb59', '#ff729c'][i % 3];
      ctx.beginPath();
      ctx.arc(50 + ((i * 151) % (W - 100)), 50 + ((i * 79) % (H - 100)), 3 + (i % 6), 0, 7);
      ctx.fill();
    }
    ctx.font = '900 ' + Math.floor(H * 0.63) + 'px sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 15;
    ctx.strokeStyle = '#40268e';
    ctx.strokeText(String(n), W / 2, H * 0.54);
    ctx.fillStyle = '#fff9e5';
    ctx.fillText(String(n), W / 2, H * 0.54);
    map.needsUpdate = true;
  }
  return { panel, paint };
}
export function createDisplay(parent, w, h) {
  const pane = new Vector2(w * 0.5, h * 0.5),
    body = latex(pane),
    thread = strings(pane);
  const { panel, paint } = windowPanel(w, h);
  const shade = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false }),
    90,
  );
  const bits = new InstancedMesh(createShredGeometry(), new MeshBasicMaterial({ side: DoubleSide }), 420);
  body.setColorAt(0, palette[0]);
  bits.setColorAt(0, palette[0]);
  const meshes = [body, thread, shade, bits, panel];
  for (const m of meshes) {
    m.frustumCulled = false;
    m.count = 0;
    parent.add(m);
  }
  const matrix = new Matrix4(),
    flakes = Array.from({ length: 420 }, () => ({ life: 0 }));
  let cursor = 0,
    t = 0;
  function burst(b, last) {
    const [nx, ny, nz] = b.normal;
    for (let i = 0; i < (last ? 90 : 16); i++) {
      const f = flakes[cursor++ % 420],
        rand = () => Math.random() * 2 - 1;
      Object.assign(f, {
        x: b.x + nx * b.r * 0.72,
        y: b.y + ny * b.r * 0.72,
        z: b.z + nz * b.r * 0.72,
        vx: rand() * 1.65 - 1.3 * nx,
        vy: rand() + (last ? 3 : 1) - ny,
        vz: rand() * 1.65 - 1.3 * nz,
        life: last ? 1.3 : 0.24 + Math.random() * 0.15,
        color: last ? palette[i % 6] : i % 5 === 0 ? glint : palette[b.color],
      });
    }
  }
  function update(dt, balls, floor) {
    t += dt;
    paint(balls.length);
    panel.count = 1;
    thread.material.uniforms.t.value = t;
    const { motion, dent } = body.geometry.attributes;
    let i = 0;
    for (const b of balls) {
      if (!b.live) continue;
      body.setColorAt(i, palette[b.color]);
      body.setMatrixAt(i, matrix.makeScale(b.r, b.r, b.r).setPosition(b.x, b.y, b.z));
      motion.setXYZW(i, b.vx, b.vy, b.vz, b.entered ? b.bump : -0.001);
      dent.setXYZW(i, b.normal?.[0] || 0, b.normal?.[1] || 0, b.normal?.[2] || 0, b.dent ? 1 : 0);
      thread.setMatrixAt(i, matrix.makeTranslation(b.x, b.y - b.r * 1.15, b.z));
      thread.geometry.attributes.start.setX(i, b.entered ? 0 : 1);
      const size = 2.45 * b.r + 0.1 * (b.y - floor);
      shade.setMatrixAt(i, matrix.makeRotationX(-Math.PI / 2).setPosition(b.x, floor + 0.008, b.z));
      const e = shade.instanceMatrix.array;
      e[16 * i] = size;
      e[16 * i + 6] = -size;
      i++;
    }
    body.count = thread.count = shade.count = i;
    motion.needsUpdate = dent.needsUpdate = thread.geometry.attributes.start.needsUpdate = true;
    bits.count = 0;
    for (const f of flakes) {
      if (f.life <= 0) continue;
      f.life -= dt;
      f.vy -= 5 * dt;
      f.x += f.vx * dt;
      f.y += f.vy * dt;
      f.z += f.vz * dt;
      if (f.y < floor || f.life <= 0) continue;
      const k = Math.min(1, f.life * 5);
      matrix.makeRotationZ(f.life * 17 + f.x).setPosition(f.x, f.y, f.z);
      matrix.elements[0] *= k;
      matrix.elements[1] *= k;
      matrix.elements[5] *= k * Math.cos(t * 12 + f.z);
      matrix.elements[4] *= k;
      bits.setColorAt(bits.count, f.color);
      bits.setMatrixAt(bits.count++, matrix);
    }
    for (const m of meshes) {
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
  }
  return {
    burst,
    update,
    dispose() {
      for (const m of meshes) {
        m.removeFromParent();
        m.material.map?.dispose();
        m.material.dispose();
        m.geometry.dispose();
        m.dispose();
      }
    },
  };
}
