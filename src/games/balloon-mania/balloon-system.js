import { FINALE } from './flight.js';
import { windowPanel } from './panel.js';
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
} from '@iwsdk/core';
const gold = new Color(0xffbc12);
const glint = new Color(0xfff8ce);
const palette = [0xff325c, 0x00caff, 0xffbd19, 0x8955ff, 0x07db95, 0xff6632].map((c) => new Color(c));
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
 // Inset the packed balloons beneath the cream rim of the board.
 vec2 q=abs(wall.xy)-pane+.15*pane.x;
 if(wall.z<0. && length(max(q,0.))>.12*pane.x)discard;
}`;
// A batch includes both knot and string. The final strip uses uv.y < 0,
// so both distances together cost the same two draws as the old body + string.
function latex(pane, distant) {
  const sides = distant ? 11 : 20,
    rings = distant ? 7 : 11,
    segments = distant ? 2 : 6;
  const points = [new Vector2(0, -1.18), new Vector2(0.115, -1.16), new Vector2(0.05, -1.04)];
  for (let i = 1; i <= rings; i++) {
    const a = (Math.PI * i) / rings;
    points.push(new Vector2((0.96 - 0.08 * Math.cos(a)) * Math.sin(a), -1.04 * Math.cos(a)));
  }
  const shell = new LatheGeometry(points, sides);
  const { position, normal, uv } = shell.attributes;
  const pos = [...position.array],
    norm = [...normal.array],
    tex = [...uv.array],
    indices = [];
  // LatheGeometry duplicates vertices at both poles. Drop the zero-area
  // triangles once at construction, keeping the full silhouette.
  const index = shell.index.array;
  const pole = (i) => i % points.length === 0 || i % points.length === points.length - 1;
  for (let j = 0; j < index.length; j += 3) {
    const a = index[j],
      b = index[j + 1],
      c = index[j + 2];
    if (pole(a) + pole(b) + pole(c) < 2) indices.push(a, b, c);
  }
  for (let i = 0; i <= segments; i++) {
    const v = i / segments;
    pos.push(-0.003, 0, 0, 0.003, 0, 0);
    norm.push(0, 0, 1, 0, 0, 1);
    tex.push(0, -1 - v, 1, -1 - v);
    if (i) {
      const a = position.count + 2 * i - 2;
      indices.push(a, a + 2, a + 1, a + 1, a + 2, a + 3, a + 1, a + 2, a, a + 3, a + 2, a + 1);
    }
  }
  shell.dispose();
  const geometry = new BufferGeometry();
  for (const [name, array, size] of [
    ['position', pos, 3],
    ['normal', norm, 3],
    ['uv', tex, 2],
  ])
    geometry.setAttribute(name, new Float32BufferAttribute(array, size));
  geometry.setIndex(indices);
  for (const name of ['cord', 'dent'])
    geometry.setAttribute(name, new InstancedBufferAttribute(new Float32Array(FINALE * 4), 4));
  const material = new ShaderMaterial({
    uniforms: { pane: { value: pane } },
    vertexShader: `
 attribute vec4 cord,dent;
 varying vec3 wall,N,V,c;
 varying float emerging,flash;
 void main(){
 mat3 m=mat3(instanceMatrix);
 vec3 p=position;
 emerging=cord.w;
 flash=dent.w;
 c=instanceColor;
 if(uv.y<0.){
 float u=-uv.y-1.;
 // Keep the root welded to the rotating knot. Drag grows towards the tip.
 vec3 side=normalize(vec3(modelViewMatrix[0].x,modelViewMatrix[1].x,modelViewMatrix[2].x));
 wall=instanceMatrix[3].xyz-1.16*m[1]+side*position.x;
 wall+=vec3(cord.x*u*u,-abs(cord.z)*u,cord.y*u*u);
 flash=-1.;
 }else{
 if(emerging<0. && p.y< -1.03){p.xz*=2.1;p.y-=.21;}
 vec3 n=normalize(m*normal);
 wall=instanceMatrix[3].xyz+m*p;
 float hit=max(dot(n,dent.xyz),0.);
 wall-=dent.xyz*hit*hit*hit*hit*dent.w*.047;
 N=normalMatrix*n;
 }
 vec4 mv=modelViewMatrix*vec4(wall,1.);
 V=-mv.xyz;
 gl_Position=projectionMatrix*mv;
 }`,
    fragmentShader:
      clip +
      `
 varying vec3 N,V,c;
 varying float flash;
 void main(){
 if(emerging>.5)clipPane();
 if(flash<0.){gl_FragColor=vec4(.88,.80,.68,1.);}
 else{
 vec3 n=normalize(N),v=normalize(V);
 float edge=1.-clamp(dot(n,v),0.,1.);
 float d=smoothstep(-.8,.91,dot(n,normalize(vec3(.26,.82,.54))));
 float sheen=max(dot(n,normalize(vec3(-.51,.82,.54)+v)),0.);
 sheen*=sheen;sheen*=sheen;
 vec3 col=c*(.37+.72*d+.38*edge*edge)+(.035+.16*c)*sheen+.045*edge*edge*edge;
 gl_FragColor=vec4(col+flash*.12,1.);
 }
 #include <colorspace_fragment>
 }`,
  });
  const batch = new InstancedMesh(geometry, material, FINALE);
  batch.setColorAt(0, palette[0]);
  return batch;
}

// Apply a volume-preserving squeeze in the contact frame, independent of
// the direction the balloon is travelling or the current tilt of its knot.
function pose(matrix, b, r) {
  const sx = b.swingX,
    sz = b.swingZ,
    elongate = b.elongate;
  matrix.makeRotationZ(sx);
  const e = matrix.elements,
    co = Math.cos(sz),
    si = Math.sin(sz);
  e[2] = e[1] * si;
  e[1] *= co;
  e[6] = e[5] * si;
  e[5] *= co;
  e[9] = -si;
  e[10] = co;
  const squash = b.bump,
    grow = 1 + squash * 0.45;
  for (let i = 0; i <= 8; i += 4) {
    const dot = e[i] * b.nx + e[i + 1] * b.ny + e[i + 2] * b.nz;
    const k = r * (i === 4 ? elongate : 1);
    e[i] = k * (grow * e[i] - 1.45 * squash * dot * b.nx);
    e[i + 1] = k * (grow * e[i + 1] - 1.45 * squash * dot * b.ny);
    e[i + 2] = k * (grow * e[i + 2] - 1.45 * squash * dot * b.nz);
  }
  return matrix.setPosition(b.x, b.y, b.z);
}
function upload(attribute, n) {
  if (!n) return;
  attribute.clearUpdateRanges();
  attribute.addUpdateRange(0, n * attribute.itemSize);
  attribute.needsUpdate = true;
}
export function createDisplay(parent, w, h) {
  const pane = new Vector2(w * 0.5, h * 0.5),
    body = latex(pane),
    far = latex(pane, true);
  const { panel, paint } = windowPanel(w, h);
  const shade = new InstancedMesh(
    new PlaneGeometry(1, 1),
    new MeshBasicMaterial({ map: createShadowTexture(), transparent: true, depthWrite: false }),
    FINALE,
  );
  const bits = new InstancedMesh(createShredGeometry(), new MeshBasicMaterial({ side: DoubleSide }), 320);

  bits.setColorAt(0, palette[0]);
  const meshes = [body, far, shade, bits, panel];
  for (const m of meshes) {
    m.frustumCulled = false;
    if (m.isInstancedMesh) m.count = 0;
    else m.visible = false;
    parent.add(m);
  }
  const matrix = new Matrix4(),
    flakes = Array.from({ length: 320 }, () => ({ life: 0 }));
  let cursor = 0,
    t = 0,
    load = 0,
    fadeUntil = 0;
  function burst(b, last) {
    fadeUntil = t + 1.7;
    const [nx, ny, nz] = b.normal;
    // Emit a curling tear from the touched patch, then whip the loose knot
    // and string down. The cord pieces use the same pooled shred draw.
    const count = last ? (b.gold ? 190 : 55) : b.confetti ? 23 : load > 135 ? 6 : 14;
    for (let i = -5; i < count; i++) {
      const f = flakes[cursor++ % flakes.length];
      f.cord = i < 0;
      const confetti = (last || b.confetti) && i >= 6;
      const angle = i * 2.4,
        spread = confetti ? (b.gold ? 2.4 : 1.6) : 1.2;
      f.x = b.x + (f.cord ? Math.sin(angle) * 0.006 : nx * b.r * 0.92);
      f.y = b.y + (f.cord ? i * 0.052 - b.r : ny * b.r * 0.92);
      f.z = b.z + (f.cord ? 0 : nz * b.r * 0.92);
      f.vx = f.cord ? b.vx * 0.13 : Math.sin(angle) * spread - (confetti ? 0 : nx * 1.3);
      f.vy = f.cord ? 0.48 + i * 0.04 : confetti ? 1.2 + Math.random() * 2.2 : 0.6 + Math.sin(i * 4.3) - ny;
      f.vz = f.cord ? b.vz * 0.13 : Math.cos(angle) * spread - (confetti ? 0 : nz * 1.3);
      f.life = confetti ? 0.92 + Math.random() * 0.74 : 0.26 + Math.random() * 0.13;
      f.color = f.cord
        ? glint
        : confetti
          ? palette[i % 6]
          : b.gold
            ? gold
            : i % 5 === 0
              ? glint
              : palette[b.color];
      f.angle = angle;
    }
  }
  function update(dt, balls, floor, state, eye, boxes) {
    t += dt;
    paint(state);
    panel.visible = true;
    body.count = far.count = shade.count = 0;
    for (const b of balls) {
      if (!b.live) continue;
      const d2 = (b.x - eye.x) ** 2 + (b.y - eye.y) ** 2 + (b.z - eye.z) ** 2;
      b.far = !b.entered || (!b.gold && d2 > (b.far ? 1.21 : 1.69));
      const batch = b.far ? far : body,
        i = batch.count++;
      const { cord, dent } = batch.geometry.attributes;
      batch.setColorAt(i, b.gold ? gold : palette[b.color]);
      const m = pose(matrix, b, b.r * b.reachScale * (b.packed || 1));
      batch.setMatrixAt(i, m);
      dent.setXYZW(i, b.normal?.[0] || 0, b.normal?.[1] || 0, b.normal?.[2] || 0, b.dent && !b.jet ? 1 : 0);
      let ground = floor;
      for (const f of boxes) {
        if (
          b.y >= f.max[1] &&
          b.x > f.min[0] - 0.04 &&
          b.x < f.max[0] + 0.04 &&
          b.z > f.min[2] - 0.04 &&
          b.z < f.max[2] + 0.04
        )
          ground = Math.max(ground, f.max[1]);
      }
      const length =
        b.entered && !b.jet
          ? Math.max(0, Math.min(b.y - ground - 1.16 * m.elements[5], b.stringLength)) * b.reachScale
          : 0;
      cord.setXYZW(
        i,
        length ? -b.swingX * 0.39 : 0,
        length ? -b.swingZ * 0.39 : 0,
        length,
        b.jet ? -1 : b.entered ? 0 : 1,
      );
      if (!b.entered) continue;
      const size = (2.45 * b.r + 0.1 * (b.y - ground)) * b.reachScale;
      const k = shade.count++;

      const e = shade.instanceMatrix.array;
      const o = 16 * k;
      e[o] = size;
      e[o + 5] = 0;
      e[o + 6] = -size;
      e[o + 9] = 1;
      e[o + 10] = 0;
      e[o + 12] = b.x;
      e[o + 13] = ground + 0.008;
      e[o + 14] = b.z;
    }
    for (const batch of [body, far]) {
      upload(batch.geometry.attributes.cord, batch.count);
      upload(batch.geometry.attributes.dent, batch.count);
    }
    bits.count = 0;
    if (t < fadeUntil)
      for (const f of flakes) {
        if (f.life <= 0) continue;
        f.life -= dt;
        f.vy -= 5 * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        f.z += f.vz * dt;
        if (f.y < floor || f.life <= 0) continue;
        const k = Math.min(1, f.life * 5);
        const turn = f.cord ? 0.35 * Math.sin(f.angle + t * 18) : f.life * 19 + f.angle;
        const spin = f.cord ? 1 : Math.cos(t * 16 + f.angle);
        matrix.makeRotationZ(turn).setPosition(f.x, f.y, f.z);
        const e = matrix.elements,
          width = k * (f.cord ? 0.086 : spin);
        e[0] *= width;
        e[1] *= width;
        e[4] *= k;
        e[5] *= k;
        e[2] = f.cord ? 0 : k * Math.sin(t * 16 + f.angle);
        bits.setColorAt(bits.count, f.color);
        bits.setMatrixAt(bits.count++, matrix);
      }
    load = bits.count;
    for (const m of meshes) {
      if (m.instanceMatrix) upload(m.instanceMatrix, m.count);
      if (m.instanceColor) upload(m.instanceColor, m.count);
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
        m.dispose?.();
      }
    },
  };
}
