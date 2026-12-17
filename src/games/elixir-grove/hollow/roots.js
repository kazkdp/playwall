// The roots: they meet at the soil joint where the stalk and both climbing
// vines start, then run left, right and down into the dark. Each pour
// sends a pulse of its colour from the soil along every root. One draw.
import { CatmullRomCurve3, Float32BufferAttribute, Mesh, ShaderMaterial, TubeGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CLIP, EYE, NOISE } from './shared.js';

export const SAP_SPEED = .9; // m/s along the roots

// Tapered tube. `along` = metres from the soil joint, for the sap pulse.
function root(points, r0, r1, offset = 0, segments = 40, radial = 12, sway = 0) {
  const curve = new CatmullRomCurve3(points);
  const length = curve.getLength();
  const geo = new TubeGeometry(curve, segments, 1, radial, false);
  const pos = geo.attributes.position, uv = geo.attributes.uv, centre = new Vector3(), p = new Vector3();
  const along = new Float32Array(pos.count), swing = new Float32Array(pos.count);
  const seed = points[0].x * 13.7 + points[0].z * 7.1;
  for (let i = 0; i < pos.count; i++) {
    const t = Math.min(1, uv.getX(i)), around = uv.getY(i) * 2 * Math.PI;
    curve.getPointAt(t, centre);
    p.fromBufferAttribute(pos, i).sub(centre);
    // Knobbly, twisting bark, flaring where it leaves its parent.
    const knob = 1 + .13 * Math.sin(t * length * 8 + seed) * Math.sin(around * 2 + t * 11)
      + .07 * Math.sin(around * 5 + t * length * 23);
    const flare = 1 + .35 * Math.exp(-t * length * 9);
    p.multiplyScalar((r0 + (r1 - r0) * Math.pow(t, .7)) * knob * flare).add(centre);
    pos.setXYZ(i, p.x, p.y, p.z);
    along[i] = offset + t * length;
    swing[i] = sway * t * t;
  }
  geo.setAttribute('along', new Float32BufferAttribute(along, 1));
  geo.setAttribute('swing', new Float32BufferAttribute(swing, 1));
  geo.computeVertexNormals();
  return geo;
}

// Wall metres. [points, radius at start, radius at end, metres from soil at start].
export function rootCurves(w, h, soil, fit) {
  const { perch } = fit.destination;
  const R = .17, y = soil.y - R + .006, z = soil.z;
  const v = (x, yy, zz) => new Vector3(x, yy, zz);
  // The right root carries the low runner vine along its top.
  const right = [v(soil.x, y, z), v(soil.x + .3, y - .004, z + .012), v(w * .12, y - .01, z + .02),
    v(w * .36, y - .04, z - .05), v(w * .5 + .3, y - .42, z - 1.0), v(w * .5 + .55, y - 1.6, z - 3.3)];
  const rightCurve = new CatmullRomCurve3(right);
  // The perch twig leaves the right root where it starts to dive.
  const fork = rightCurve.getPointAt(.52);
  const forkAt = rightCurve.getLength() * .52;
  return [
    [[v(soil.x, y, z), v(soil.x - .25, y - .02, z - .02), v(-w * .5 - .1, y - .2, z - .45),
      v(-w * .5 - .55, y - .95, z - 1.9), v(-w * .5 - .3, y - 2.3, z - 4.6)], R, .05, 0],
    [right, R, .05, 0],
    [[v(soil.x, y - .02, z), v(soil.x + .12, y - .45, z - .55), v(.25, y - 1.6, -2.5), v(-.3, y - 3.4, -5.2)], .19, .06, 0],
    [[fork.clone().setY(fork.y + .06), v(perch.x - .25, perch.y - .06, perch.z * .6),
      v(perch.x - .04, perch.y - .026, perch.z + .05), v(perch.x + .22, perch.y - .008, perch.z - .12),
      v(perch.x + .45, perch.y + .1, perch.z - .3)], .05, .014, forkAt],
    // Two thinner roots climbing the hollow's sides into the dark above.
    [[v(-w * .5 - .1, y - .2, z - .45), v(-w * .5 - .32, y + .2 + h * .3, -.9), v(-w * .5 - .4, h * .5 + .35, -1.4),
      v(-w * .5 - .1, h * .5 + .9, -2.2)], .07, .02, .7],
    [[v(w * .5 + .3, y - .42, z - 1.0), v(w * .5 + .45, y + h * .35, -1.6), v(w * .5 + .35, h * .5 + .4, -2.1),
      v(w * .5, h * .5 + 1.0, -2.8)], .065, .02, forkAt + .7],
  ];
}

// Thin roots hanging from the dark above, at different depths, so the
// hollow has layers to look past. No sap reaches them.
export function tendrils(w, h) {
  const v = (x, y, z) => new Vector3(x, y, z);
  const out = [];
  const spots = [[-.38, -.8, .55], [.3, -1.1, .7], [-.1, -1.7, .85], [.46, -2.3, .6], [-.55, -2.6, 1.0], [.1, -3.2, 1.1], [-.25, -3.8, .9]];
  for (const [fx, z, len] of spots) {
    const x = fx * (w + .4), top = h * .5 + .55 + .15 * Math.abs(z);
    const end = top - len * (h * .45 + .35);
    out.push([[v(x, top, z), v(x + .04, (top * 2 + end) / 3, z - .03), v(x - .03, (top + end * 2) / 3, z + .02), v(x + .02, end, z)],
      .022, .004, 99]);
  }
  return out;
}

export function createRoots(root0, u, w, h, soil, fit) {
  const parts = rootCurves(w, h, soil, fit).map(([pts, a, b, off], i) => root(pts, a, b, off, i < 3 ? 56 : 32, i < 3 ? 16 : 10))
    .concat(tendrils(w, h).map(([pts, a, b, off]) => root(pts, a, b, off, 20, 6, 1)));
  const geo = mergeGeometries(parts);
  for (const p of parts) p.dispose();
  u.soil.value.copy(soil);
  const mat = new ShaderMaterial({
    uniforms: u,
    vertexShader: /* glsl */ `
      attribute float along, swing;
      uniform float time, wind;
      varying vec3 vWorld, vEye, vNormal;
      varying float vAlong;
      varying vec2 vUv;
      void main(){
        vec3 p=position;
        // Hanging tendrils drift a little in the air of the hollow.
        p.x+=swing*(.035*sin(time*.6+p.z*3.)+.02*wind);
        p.z+=swing*.02*sin(time*.47+p.x*4.);
        vWorld=p; vNormal=normal; vAlong=along; vUv=uv;
        ${EYE}
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader: /* glsl */ `
      ${CLIP}
      ${NOISE}
      uniform vec4 junction;
      uniform float time;
      varying vec3 vNormal;
      varying float vAlong;
      varying vec2 vUv;
      void main(){
        if(hidden(vWorld)) discard;
        vec3 n=normalize(vNormal);
        float around=vUv.y*6.2832;
        float bark=.6*noise(vec2(vAlong*7.,around*2.))+.4*noise(vec2(vAlong*19.,around*5.));
        vec3 c=mix(vec3(.16,.10,.065),vec3(.30,.20,.13),bark);
        // Lit from the hole and the room, fading into the dark.
        float depth=-vWorld.z;
        c*=(.45+.55*max(n.y,0.)+.35*max(n.z,0.))*exp(-depth*.55);
        // A cool edge so the roots read against the black.
        vec3 view=normalize(vEye-vWorld);
        c+=vec3(.05,.07,.11)*pow(1.-abs(dot(n,view)),3.)*exp(-depth*.25);
        // The sap pulse: a bright front leaving the soil, a glow behind it.
        float age=time-junction.w;
        if(age>0. && age<14.) {
          float front=age*${SAP_SPEED.toFixed(2)};
          float head=exp(-pow((vAlong-front)*3.2,2.));
          float trail=smoothstep(front,front-.8,vAlong)*exp(-age*.32);
          vec3 sap=junction.rgb*(1.6*head+.45*trail)*(.75+.25*sin(around*3.+vAlong*9.));
          c+=sap*smoothstep(14.,9.,age);
        }
        gl_FragColor=vec4(c,1.);
      }`,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = 'Roots';
  mesh.frustumCulled = false;
  root0.add(mesh);
  return mesh;
}
