// The treetop sea, built from the room canopy's own oak blade and palette
// (ceiling-leaves.js) so the leaves over your head and the forest through
// the hole are the same stuff. Three draws: blades, crown bodies, the far
// canopy floor. Eight taller "lantern trees" wake up when orbs reach them.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, IcosahedronGeometry,
  CircleGeometry, InstancedBufferAttribute, InstancedMesh, Matrix4, Mesh,
  Quaternion, ShaderMaterial, Vector3,
} from 'three';
import { profile, palette } from '../ceiling-leaves.js';
import { CLIP, EYE, SKY, LANTERN_TREES } from './shared.js';

const { sin, cos, min, max, PI, sqrt } = Math;
export const rng = seed => () => ((seed = seed * 16807 % 2147483647) / 2147483647);

// One folded oak blade, petiole at the origin, tip at +Y, face toward +Z.
export function bladeGeometry() {
  const rows = profile.filter((_, i) => i % 2 === 0 || i === profile.length - 1);
  const xyz = [], ix = [];
  for (const [t, width] of rows) {
    for (let s = -1; s <= 1; s++) {
      const x = s * width;
      xyz.push(x, t, -Math.abs(x) * .45 - .16 * t * t);
    }
  }
  for (let r = 1; r < rows.length; r++) {
    const a = (r - 1) * 3, b = r * 3;
    ix.push(a, a + 1, b + 1, a, b + 1, b, a + 1, a + 2, b + 2, a + 1, b + 2, b + 1);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(xyz, 3));
  geo.setIndex(ix);
  geo.computeVertexNormals();
  return geo;
}

// Crowns in wall metres. `eyeY` is a standing eye; the sea sits below it
// so the player looks out across and slightly down onto the treetops.
export function forestLayout(w, h, eyeY, fit) {
  const rand = rng(9173);
  const crowns = [];
  const add = (x, z, top, r, lantern = -1, size = r * .34, near = false) => {
    crowns.push({ centre: new Vector3(x, top - r * .72, z), r, lantern, size, near });
  };
  // The sea: log-spaced in distance, spread over the view through the hole.
  for (let i = 0; i < 60; i++) {
    const d = 7 * Math.pow(125 / 7, (i + rand()) / 60);
    const a = (rand() * 2 - 1) * (.95 - .25 * min(1, d / 80));
    const r = min(9, 2.6 + .055 * d + rand() * 1.4);
    add(d * sin(a), -d * cos(a), eyeY - 1.1 - rand() * 1.6 - .012 * d, r);
  }
  // Emergent lantern trees: taller crowns poking above the sea, nearest first.
  const spots = [[13, -.2], [20, .3], [27, -.45], [35, .12], [44, -.08], [55, .4], [68, -.3], [85, .05]];
  spots.slice(0, LANTERN_TREES).forEach(([d, a], i) => {
    add(d * sin(a), -d * cos(a), eyeY + .2 + .045 * d, min(8.5, 3.4 + .07 * d), i);
  });
  // Near foliage of our own tree framing the hole: left, right (the courier's
  // roost) and overhead, kept to the edges so the view stays open. Small
  // blades, so they read as single leaves up close. Centres, not tops.
  const { roost } = fit;
  const near = (x, y, z, r, size) => crowns.push({ centre: new Vector3(x, y, z), r, lantern: -1, size, near: true });
  near(-(w * .5 + 1.1), h * .5 + .35, -1.9, .6, .16);
  near(-(w * .5 + 1.7), -h * .05, -3.0, .7, .19);
  near(roost.x + .6, roost.y + .3, roost.z - .3, .45, .15);
  near(w * .5 + 1.9, h * .5 + .3, -3.8, .8, .2);
  near(-.4, h * .5 + 1.25, -2.3, .9, .2);
  near(1.0, h * .5 + 1.55, -3.6, 1.0, .22);
  return crowns;
}

const LEAF_VERT = /* glsl */ `
  attribute vec3 tint;
  attribute vec2 crown;      // lantern tree index (-1 none), depth in crown 0..1
  uniform float wind, time;
  uniform vec2 lean;
  varying vec3 vWorld, vEye, vNormal, vTint;
  varying vec2 vCrown;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    vec3 n=normalize(mat3(instanceMatrix)*normal);
    // Sway: near leaves move with the room canopy's wind, far ones barely.
    vec3 base=instanceMatrix[3].xyz;
    float far=clamp(-base.z/40.,0.,1.);
    float sway=(1.-.9*far)*(position.y)*(.06*wind+.025*sin(time*1.7+base.x*3.1+base.z*2.3)+.02*(lean.x+lean.y));
    p.x+=sway*.6; p.z+=sway*.25; p.y+=sway*.15;
    vWorld=p.xyz;
    ${EYE}
    vNormal=n; vTint=tint; vCrown=crown;
    gl_Position=projectionMatrix*modelViewMatrix*p;
  }`;

const LEAF_FRAG = /* glsl */ `
  ${CLIP}
  ${SKY}
  uniform vec4 glow[${LANTERN_TREES}];
  uniform vec3 lantern[${LANTERN_TREES}];
  varying vec3 vNormal, vTint;
  varying vec2 vCrown;
  void main(){
    if(hidden(vWorld)) discard;
    vec3 n=normalize(vNormal);
    vec3 view=normalize(vWorld-vEye);
    if(dot(n,view)>0.) n=-n;
    float diff=max(dot(n,sunDir),0.);
    float wrap=.5+.5*dot(n,sunDir);
    // Light through the leaves when looking toward the sun.
    float through=pow(max(dot(view,sunDir),0.),3.)*(.35+.65*dusk);
    float inner=mix(1.,.55,vCrown.y);
    vec3 c=vTint*(ambient*(.55+.45*n.y)+sunCol*(.75*diff+.2*wrap))*inner;
    c+=vTint*vec3(1.,1.15,.45)*sunCol*through*.9;
    // A woken lantern tree glows from inside in the delivered colour.
    int i=int(vCrown.x+.5);
    if(vCrown.x>-.5) {
      vec4 g=glow[i];
      vec3 d=vWorld-lantern[i];
      float r=exp(-dot(d,d)*.05);
      c+=g.rgb*g.a*(.25+1.1*r)*(1.+1.6*dusk);
    }
    gl_FragColor=vec4(hazed(c,vWorld),1.);
  }`;

function place(crowns, rand) {
  const blades = [], bodies = [];
  const m = new Matrix4(), q = new Quaternion(), s = new Vector3(), pos = new Vector3();
  const nrm = new Vector3(), ax = new Vector3(), up = new Vector3(0, 1, 0), tmp = new Vector3();
  const zAxis = new Vector3(), yAxis = new Vector3(), xAxis = new Vector3();
  const tint = new Color(), shade = new Color();
  crowns.forEach((c, ci) => {
    const { centre, r, size, lantern, near } = c;
    if (!near) bodies.push({ m: new Matrix4().compose(centre.clone().add(tmp.set(0, -.05 * r, 0)), q.identity(),
      s.set(r * .86, r * .68, r * .86)), tint: tint.setHex(palette[ci % palette.length]).multiplyScalar(.5).clone(),
      crown: [lantern, 1] });
    const dist = -centre.z;
    const count = near ? 70 : lantern >= 0 ? 110 : Math.round(min(90, max(28, 110 - dist * .7)));
    for (let k = 0; k < count; k++) {
      // Mostly the upper dome; a few lower to round the silhouette.
      const v = 1 - Math.pow(rand(), .75) * 1.35, a = rand() * 2 * PI;
      const ring = sqrt(max(0, 1 - v * v));
      nrm.set(ring * cos(a), v, ring * sin(a)).normalize();
      const depth = rand() * .3;
      pos.set(nrm.x * r, nrm.y * r * .8, nrm.z * r).multiplyScalar(1 - depth * .5).add(centre);
      ax.set(-sin(a), 0, cos(a)).multiplyScalar(rand() * 2 - 1);
      yAxis.copy(nrm).multiplyScalar(.7).add(ax).addScaledVector(up, .25).normalize();
      zAxis.copy(nrm).addScaledVector(yAxis, -nrm.dot(yAxis)).normalize();
      xAxis.crossVectors(yAxis, zAxis).normalize();
      m.makeBasis(xAxis, yAxis, zAxis);
      const sz = size * (.75 + .5 * rand());
      m.scale(s.setScalar(sz));
      pos.addScaledVector(yAxis, -sz * .25);
      m.setPosition(pos);
      tint.setHex(palette[Math.floor(rand() * palette.length)]);
      shade.setHex(0xffffff).multiplyScalar(.85 + .3 * rand());
      tint.multiply(shade);
      blades.push({ m: m.clone(), tint: tint.clone(), crown: [lantern, depth / .3 * .6 + (1 - (v + 1) / 2) * .4] });
    }
  });
  return { blades, bodies };
}

function instanced(geo, list, uniforms, name) {
  const mat = new ShaderMaterial({ uniforms, vertexShader: LEAF_VERT, fragmentShader: LEAF_FRAG, side: DoubleSide });
  const mesh = new InstancedMesh(geo, mat, list.length);
  const tints = new Float32Array(list.length * 3), crowns = new Float32Array(list.length * 2);
  list.forEach((b, i) => {
    mesh.setMatrixAt(i, b.m);
    b.tint.toArray(tints, i * 3);
    crowns[i * 2] = b.crown[0];
    crowns[i * 2 + 1] = b.crown[1];
  });
  geo.setAttribute('tint', new InstancedBufferAttribute(tints, 3));
  geo.setAttribute('crown', new InstancedBufferAttribute(crowns, 2));
  mesh.name = name;
  mesh.frustumCulled = false;
  return mesh;
}

// The deep canopy between and beyond the crowns, fading into the haze.
function canopyFloor(u, y) {
  const geo = new CircleGeometry(185, 48);
  geo.rotateX(-PI / 2);
  geo.translate(0, y, 0);
  const mat = new ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      varying vec3 vWorld, vEye;
      void main(){ vWorld=position; ${EYE} gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${SKY}
      void main(){
        if(hidden(vWorld)) discard;
        vec2 q=vWorld.xz;
        float n=.55*noise(q*.18)+.3*noise(q*.55+3.)+.15*noise(q*1.7);
        vec3 c=mix(vec3(.05,.12,.06),vec3(.20,.34,.13),n)*(ambient*.9+sunCol*.35*max(sunDir.y,.15));
        gl_FragColor=vec4(hazed(c,vWorld),1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Deep canopy';
  mesh.frustumCulled = false;
  return mesh;
}

export function createForest(root, u, w, h, eyeY, fit) {
  const crowns = forestLayout(w, h, eyeY, fit);
  const { blades, bodies } = place(crowns, rng(4421));
  const leaves = instanced(bladeGeometry(), blades, u, 'Treetop leaves');
  const masses = instanced(new IcosahedronGeometry(1, 2), bodies, u, 'Treetop crowns');
  const floor = canopyFloor(u, eyeY - 5.2);
  root.add(floor, masses, leaves);
  // Where each lantern tree's light sits, for the glow and the orb flights.
  for (const c of crowns) if (c.lantern >= 0) u.lantern.value[c.lantern].copy(c.centre).add(new Vector3(0, c.r * .15, 0));
  return { crowns, meshes: [leaves, masses, floor] };
}
