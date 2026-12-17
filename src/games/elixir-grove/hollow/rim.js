// The hole's edge is living bark: a thick rounded lip that curls back into
// the tree, filling the wall outside the arch. On arrival the hole is a
// knot of bark that peels open like petals. Geometry is in wall metres.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial } from 'three';
import { windowFit } from '../glassvine-fit.js';

const { sin, cos, PI } = Math;

const inArch = (x, y, w, h, { span, top, rise }) =>
  Math.abs(x) < span && y > -h / 2 && y < top - rise * (x / span) ** 2;
const inRect = (x, y, w, h) => Math.abs(x) <= w / 2 && Math.abs(y) <= h / 2;

// Distance from c along angle a to the edge of a region, by bisection.
function edge(c, a, inside) {
  const dx = cos(a), dy = sin(a);
  let lo = 0, hi = 4;
  for (let i = 0; i < 28; i++) {
    const m = (lo + hi) / 2;
    if (inside(c[0] + dx * m, c[1] + dy * m)) lo = m; else hi = m;
  }
  return [c[0] + dx * lo, c[1] + dy * lo];
}

export function archCentre(w, h) {
  const { top } = windowFit(w, h);
  return [0, (-h / 2 + top) / 2];
}

export function rimGeometry(w, h, cols = 160, rows = 7) {
  const fit = windowFit(w, h), c = archCentre(w, h);
  const xyz = [], uv = [], ix = [];
  for (let i = 0; i <= cols; i++) {
    const a = -PI + 2 * PI * i / cols;
    const [ix0, iy0] = edge(c, a, (x, y) => inArch(x, y, w, h, fit));
    const [ox, oy] = edge(c, a, (x, y) => inRect(x, y, w, h));
    // A little knobbly growth along the top curve only: the sides and the
    // floor line stay clear for the courier's approach and the low view.
    const onTop = iy0 > -h / 2 + .004 && Math.abs(ix0) < fit.span - .002;
    const knob = onTop ? .006 + .006 * sin(a * 7 + 1.3) + .004 * sin(a * 17) : 0;
    const dx = ix0 - c[0], dy = iy0 - c[1], len = Math.hypot(dx, dy) || 1;
    const inner = [ix0 - dx / len * knob, iy0 - dy / len * knob];
    for (let j = 0; j <= rows; j++) {
      const s = j / rows;
      // The lip rolls back into the tree from the face of the wall.
      const roll = (1 - s) ** 1.7;
      const x = inner[0] + (ox - inner[0]) * s, y = inner[1] + (oy - inner[1]) * s;
      xyz.push(x, y, -.045 * roll - .002);
      uv.push(i / cols, s);
    }
  }
  for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
    const a = i * (rows + 1) + j, b = a + rows + 1;
    ix.push(a, b, a + 1, a + 1, b, b + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

const BARK = /* glsl */ `
  float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float n1(vec2 p){
    vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(h1(i),h1(i+vec2(1,0)),f.x),mix(h1(i+vec2(0,1)),h1(i+vec2(1,1)),f.x),f.y);
  }
  // Bark that flows AROUND the hole like growth round a knot: long ridges
  // follow the opening (u), cracked into plates across it (v).
  vec3 barkAt(vec2 q, float ring) {
    float wob=n1(vec2(q.x*24.,q.y*3.))*.9+n1(vec2(q.x*70.,q.y*8.))*.35;
    float ridge=abs(fract(q.y*7.+wob)-.5);
    float groove=smoothstep(.10,.32,ridge);
    float plates=.6*n1(q*vec2(40.,14.))+.4*n1(q*vec2(110.,30.));
    float crack=smoothstep(.06,.0,abs(fract(q.x*26.+plates*1.4)-.5))*(1.-groove)*.6;
    vec3 c=mix(vec3(.16,.105,.07),vec3(.40,.30,.21),plates*.7+.3*groove);
    c*=.55+.45*groove;
    c*=1.-crack;
    // Pale heartwood where the lip rolls back into the hole.
    return mix(c,vec3(.50,.38,.25)*(.8+.3*plates),ring);
  }
`;

export function barkRim(w, h, magic) {
  const mat = new ShaderMaterial({
    side: DoubleSide, uniforms: { ...magic },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vN, vP;
      void main(){ vUv=uv; vN=normal; vP=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      ${BARK}
      varying vec2 vUv; varying vec3 vN, vP;
      uniform vec3 lampL, lampR, nectarLight, heartCentre;
      void main(){
        vec3 n=normalize(vN);
        float ring=smoothstep(.4,.0,vUv.y)*.45;
        vec3 c=barkAt(vec2(vUv.x,vUv.y),ring);
        // Moss gathers on the upper rim and in the grooves.
        float moss=smoothstep(.15,.55,vP.y/max(.2,abs(vP.x)+.4))*smoothstep(.45,.75,n1(vP.xy*28.)+.25*n1(vP.xy*90.));
        c=mix(c,vec3(.20,.30,.11)*(.8+.4*n1(vP.xy*140.)),moss*.75);
        float light=.62+.38*max(dot(n,normalize(vec3(-.42,.62,.66))),0.);
        // The lip darkens as it rolls into the hollow.
        c*=light*mix(.45,1.,smoothstep(.0,.35,vUv.y));
        // The hanging lanterns warm the bark around them.
        vec3 l=vP-(vP.x<0.?lampL:lampR);
        c+=vec3(.30,.14,.04)*max(0.,1.-dot(l,l)*16.);
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(rimGeometry(w, h), mat);
  mesh.name = 'Bark rim';
  return mesh;
}

// Petals of bark closing the hole; `open` 0 closed .. 1 gone.
export function barkDoor(w, h, petals = 7, cols = 10, rows = 8) {
  const fit = windowFit(w, h), c = archCentre(w, h);
  const xyz = [], edgeAttr = [], rad = [], petal = [], uv = [], ix = [];
  for (let p = 0; p < petals; p++) {
    const a0 = -PI / 2 + 2 * PI * p / petals, a1 = a0 + 2 * PI / petals;
    const base = xyz.length / 3;
    for (let i = 0; i <= cols; i++) {
      const a = a0 + (a1 - a0) * i / cols;
      const e = edge(c, a, (x, y) => inArch(x, y, w, h, fit));
      for (let j = 0; j <= rows; j++) {
        const s = j / rows;
        xyz.push(c[0] + (e[0] - c[0]) * s, c[1] + (e[1] - c[1]) * s, -.006 - .012 * (1 - s));
        edgeAttr.push(e[0], e[1], -.01);
        rad.push(s);
        petal.push(p);
        uv.push(i / cols, s);
      }
    }
    for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) {
      const a = base + i * (rows + 1) + j, b = a + rows + 1;
      ix.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setAttribute('edge', new Float32BufferAttribute(edgeAttr, 3));
  geo.setAttribute('rad', new Float32BufferAttribute(rad, 1));
  geo.setAttribute('petal', new Float32BufferAttribute(petal, 1));
  geo.setAttribute('uv', new Float32BufferAttribute(uv, 2));
  geo.setIndex(ix);
  const uniforms = { open: { value: new Array(8).fill(0) }, centre: { value: c } };
  const mat = new ShaderMaterial({
    side: DoubleSide, uniforms,
    vertexShader: /* glsl */ `
      attribute vec3 edge; attribute float rad, petal;
      uniform float open[8];
      varying vec2 vUv; varying float vRad, vK;
      void main(){
        float k=open[int(petal+.5)];
        // Collapse toward the rim while curling back into the tree.
        vec3 p=edge+(position-edge)*(1.-k);
        p.z-=(1.-rad)*sin(k*3.1416)*.32+k*.04;
        vUv=uv; vRad=rad; vK=k;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      ${BARK}
      varying vec2 vUv; varying float vRad, vK;
      void main(){
        // A knot: rings round the centre, bark toward the rim.
        float rings=.5+.5*sin(vRad*46.+4.*n1(vUv*vec2(6.,3.)));
        vec3 knot=mix(vec3(.35,.24,.15),vec3(.55,.42,.29),rings);
        vec3 c=mix(knot,barkAt(vec2(vUv.x*.3,vRad*.4),0.),smoothstep(.25,.7,vRad));
        // Dark cracks between petals.
        c*=.55+.45*smoothstep(.0,.08,min(vUv.x,1.-vUv.x));
        c*=.9-.25*vK;
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Bark knot';
  mesh.frustumCulled = false;
  let age = 0;
  return {
    mesh,
    // Opens 0.9 s after arrival, petals staggered, done by ~3.4 s.
    update(dt) {
      age += dt;
      if (!mesh.visible) return;
      let done = true;
      for (let p = 0; p < petals; p++) {
        const t = Math.min(1, Math.max(0, (age - .9 - p * .12) / 1.6));
        uniforms.open.value[p] = t * t * (3 - 2 * t);
        if (t < 1) done = false;
      }
      if (done) mesh.visible = false;
    },
    get opening() { return age > .9 && mesh.visible; },
    dispose() { geo.dispose(); mat.dispose(); },
  };
}

