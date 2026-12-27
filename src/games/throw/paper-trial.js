// Optional page-one visitors. Set ENABLED to false to restore the original spread.
// Each visitor occurs once and owns one mesh. The whale uses four hits.
import { seaVisitors } from './paper-sea.js';
import {
  BufferGeometry, BufferAttribute, Color, DoubleSide, Mesh, MeshStandardMaterial,
  Triangle, Vector3, DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipMapLinearFilter,
} from '@iwsdk/core';

const ENABLED = true;

// Cut paper in cm. Each point carries its own crease shade. Pigment strength
// belongs to the panel, so the same seam can have a dark and a light side.
const INK = -1, IVORY = 0;
const mirror = ([x,y,z,a]) => [-x,y,z,a];

function sheetGeometry(build) {
  const positions = [], folds = [];
  let joint = 0;
  function panel(dye, ...pts) {
    for (let i = 1; i < pts.length - 1; i++) {
      for (const [x,y,z,shade = 1] of [pts[0], pts[i], pts[i+1]]) {
        positions.push(x * 0.01, y * 0.01, z * 0.01);
        folds.push(dye, shade, joint);
      }
    }
  }
  function pair(dye, ...pts) {
    panel(dye, ...pts);
    panel(dye, ...pts.map(mirror).reverse());
  }
  // Join successive octagonal folds along the spine. Top, flank and
  // underside can take separate washes. A zero-width end folds to a point.
  function loft(rows, tones) {
    let prev;
    for (const [z,y,w,h,offset = 0] of rows) {
      const ring = [[0,1], [.72,.68], [1,0], [.68,-.72], [0,-1], [-.68,-.72], [-1,0], [-.72,.68]]
        .map(([u,v]) => [offset + u*w, y + v*h, z, 0.87 + v*0.12]);
      if (prev) {
        for (let i = 0; i < 8; i++) {
          const j = (i+1)%8;
          const ink = tones[Math.min(i, 7-i)] ?? tones[0];
          if (w) panel(ink, prev[i], ring[i], ring[j]);
          if (prev[2][0] !== prev[6][0]) panel(ink, prev[i], ring[j], prev[j]);
        }
      }
      prev = ring;
    }
  }
  // A convex folded fan with a raised centre, alternating ridges and darker hems.
  function fan(root, edge, tones, hem = 0.09) {
    const inset = edge.map(p => p.slice(0,3).map((v,i) => v + (root[i]-v)*hem));
    for (let i = 1; i < edge.length; i++) {
      const dye = tones[(i-1)%tones.length];
      pair(dye, root, inset[i-1], inset[i]);
      pair(dye * 1.47, inset[i-1], edge[i-1], edge[i], inset[i]);
    }
  }
  // A small folded diamond of sumi ink with a paper catchlight.
  function eye(x,y,z,r,tilt = 0) {
    const p = (a,b) => [x + tilt*a*r, y+b*r, z+a*r];
    pair(INK,p(-1.12,0.27),p(-.44,.92),p(.6,.86),p(1,0),p(.4,-.9),p(-.58,-.67));
    const shine = (a,b) => { const v = p(a,b); v[0] += .08; return v; };
    pair(IVORY, shine(0,.4),shine(.3,.68),shine(.52,.36),shine(.26,.06));
  }
  build({ pair, panel, loft, fan, eye, part: id => { joint = id; } });
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aFold', new BufferAttribute(new Float32Array(folds), 3));
  geometry.computeVertexNormals();
  return geometry;
}

function fox({ pair, panel, loft, eye, part }) {
  // +Z forward. Angular haunches, a narrow waist and a folded white bib.
  loft([[-24,24,0,0],[-17,23,9,11],[-9,24,10,10],[1,25,8,8],
    [12,26,10,12],[20,28,7,10],[24,30,0,0]], [1.16,1,.8,.18]);
  loft([[5,32,0,0],[12,32,10,10],[18,33,10.7,11],[24,34,7,9],[29,34,0,0]], [1.2,.95,IVORY,IVORY]);
  const bib = [0,35,28], chest = [0,17,19,.78], ruff = [11.5,33,15,.83];
  const tuck = [8,26,21], fringe = [11.6,23,10,.72];
  pair(IVORY, bib, tuck, chest);
  pair(.12, bib, ruff, tuck);
  pair(.23, tuck, ruff, fringe);
  pair(IVORY, tuck, fringe, chest);
  pair(.81, ruff, [6,33,8], fringe);

  part(1); // head, flared cheek folds and tapered muzzle
  loft([[11,41,0,0],[17,41,10,9],[23,41,12.5,10],[29,40,9,7.5],
    [33,38,5.5,4.5],[38,37,2,2],[40,37,0,0]], [1,1.08,.16,IVORY]);
  const cheek = [14,38,17], jaw = [5.6,35,32], temple = [11.7,42,25,.75];
  pair(.84, [7,47,26], cheek, temple);
  pair(IVORY, cheek, temple, [9.1,39.6,29.6], jaw);
  pair(.12, cheek, jaw, [8,32,21,.7]);
  pair(1.4, [3,46,30], [8,46,28], [6,43,32]);
  pair(1, [0,48,29], [6,43,32], [0,38.7,38]);
  // Black paper nose, swept eyes with highlights and dark ear backs.
  loft([[36.8,37.7,0,0],[37.7,37.5,2.55,2.2],[40.1,37.6,1.4,1.3],[40.5,37.6,0,0]], [INK]);
  eye(8.05,41.9,30.4,1.42,-.79);
  const ear = [13.5,59,17], outer = [12,43,22], inner = [2.5,47,25], back = [5,43,13,.65];
  pair(1.7, outer, ear, back);
  pair(1.24, inner, back, ear);
  pair(.84, outer, inner, ear);
  pair(1.58, [11.6,46,22.5], [5,47.5,24.9], [12.6,56.9,18.7]);
  pair(.42, [11.6,46,22.5], [8.5,47,24.1], [12.6,56.9,18.7]);

  part(2); // segmented brush, with a jagged ivory tip
  loft([[-13,24,0,0],[-22,22,5,5],[-32,23,9.4,9.2],[-41,28,9,10],[-46,32,7.8,8]], [1.22,1,.86,.62]);
  loft([[-46,32,7.8,8],[-52,38,5,6],[-59,48,0,0]], [IVORY]);
  pair(IVORY, [8,32,-46], [9.85,27,-36], [5.9,37.6,-46]);
  pair(.12, [8,32,-46], [9.45,23,-39], [5.6,26,-46]);
  // Four jointed legs, with reverse folds at the hocks and tucked socks.
  for (const s of [-1,1]) for (const front of [false,true]) {
    part((front ? 3 : 5) + (s > 0 ? 1 : 0));
    const x = s*6.5, z = front ? 13 : -14;
    const leg = (y,d,w,r) => [[x-w,y,z+d],[x,y,z+d+r],[x+w,y,z+d],[x,y,z+d-r]];
    let above = leg(28,0,3,4);
    for (const [y,d,w,r,dye] of [[21,0,4.5,6,1],[14,front?-2:3,3,3.5,.85],
      [8,front?-1:-2,2.4,2.4,1.52],[3,.2,2.1,2,1.76],[1.8,1.45,3,4.1,1.85],[0,1.5,3.1,4.35,1.95]]) {
      const below = leg(y,d,w,r);
      for (let i=0; i<4; i++) {
        const j = (i+1)%4;
        panel(dye, above[i], above[j], below[j], below[i]);
      }
      above = below;
    }
    panel(1.9,...above);
  }
}

function swallow({ pair, loft, eye, part, fan }) {
  loft([[-13,1,0,0],[-10,1,2.1,2.3],[-6,.6,3.2,3.3],[-1,0,3.1,3],[6,0,1.9,2],[10,0,0,0]], [1.42,1.2,.3,IVORY]);
  loft([[-15,1,0,0],[-11,1.2,1.25,.72],[-10,.8,0,0]], [INK]);
  eye(2.44,1.51,-9.6,.63,.35);
  pair(1.65, [0,.2,4], [3,.65,9], [7.4,1.8,21], [1,.6,14]);
  pair(.84, [0,0,5], [1,.6,14], [0,0,11]);
  pair(IVORY, [1.4,.72,9.5], [2.8,.96,10.7], [4,1.29,15]);
  part(1);
  const root = [2,.9,-3,.64], elbow = [10,3,-6], tip = [21,2.6,7];
  const wrist = [11.25,1.9,-7.5];
  pair(1.38, root, wrist, elbow);
  pair(1.5, wrist, tip, elbow);
  fan(elbow, [root,[2,1,4],[6,2,5.5],[9,.6,5],[12,2.5,6.4],
    [14,1.3,5.6],[17,2.5,7.1],tip], [.67,.88,1.25,.98,1.34,1,1.29], .15);
}

function luna({ pair, loft, fan, part, eye }) {
  loft([[-7,0,0,0],[-5,0,1.7,1.5],[-1,0,1.35,1.35],[5,0,.88,1],[8,0,0,0]], [1.45,1.15,.9,.45]);
  eye(1.48,.4,-5.3,.52,.36);
  pair(1.35,[.58,1,-5],[3,3,-10],[4.6,3.8,-10.6],[1,1,-4.9]);
  part(1);
  const root = [1,0,-2,.64];
  fan(root, [[1.1,0,-4],[7,2,-8],[13,2.6,-9.6],[18,1.6,-10],
    [16.5,3,-5],[15,1,0],[11,2.4,2.4],[6,.4,2.8],[1,0,1]],
    [1.26,1,.74,.89,.63,.82,1,.7]);
  part(2);
  fan([1,-.4,1,.7], [[1,0,5],[4,-.4,9],[7,1,11],[10,.2,9.6],[13,1.7,6.6],
    [13.4,.3,3.5],[10,1,1],[6,-.3,-1]], [.65,.95,.8,.98,.73,.98,.84], .12);
  pair(1.15,[4,-.4,9],[7,1,11],[5.2,.6,16],[7.6,1.4,20]);
  pair(.54,[7,1,11],[10,.2,9.6],[5.2,.6,16]);
}

function angelfish({ loft, panel, pair, eye, part }) {
  loft([[-13,0,0,0],[-9,.4,2.8,4.4],[-4,.5,4,7.4],[1,.1,3.55,7],[6,0,1.75,3],[8,0,1,1.4],[9,0,0,0]], [.98,1,.7,.14]);
  eye(3.37,1.4,-8,1,.23);
  // Folded sails and the two long filament fins.
  for (const s of [-1,1]) {
    const root = [0,4*s,-6,.68], peak = [0,16*s,9], mid = [1.15,9*s,2];
    pair(1.22, root, mid, peak);
    pair(.59, mid, [0,6*s,6], peak);
    pair(.94, mid, [0,6*s,6],[0,0,7],root);
  }
  pair(.55, [1.6,-5,-5],[2.5,-4,-3],[3,-13,3],[3.6,-17,9]);
  part(1);
  pair(.52, [3.9,1,-4],[8,-2,3],[7,-4,1],[3.2,-2,-4]);
  pair(1.28, [3.9,1,-4],[8,-2,3],[7,0,2]);
  part(2);
  for (const s of [-1,1]) {
    const base = [0,0,6,.7], rim = [0,s*7,16], pleat = [.85,s*2.4,14];
    panel(1.35,base,[0,s*1.8,7],rim);
    pair(.88,base,rim,pleat);
    pair(.46,base,pleat,[0,0,14]);
  }
}

// Deform only the rendered vertices. All ink coordinates stay on the
// original sheet, even while wing tips turn over or the tail sways.
const WING_POSE = `
  if (joint > 0.5) {
    float lag = joint > 1.5 ? .55 : .12;
    float angle = .14 + sin(uPhase - lag - abs(position.x)*1.4) * .64;
    float x = abs(position.x) - .01;
    transformed.x = sign(position.x) * (.01 + x*cos(angle) - position.y*sin(angle));
    transformed.y = x*sin(angle) + position.y*cos(angle);
  }`;
const FISH_POSE = `
  float wave = sin(uPhase - position.z*14.);
  transformed.x += wave * (.004 + .038*smoothstep(-.025,.165,position.z));
  if (joint == 1.) transformed.z += .025*sin(uPhase*1.8)*smoothstep(.04,.08,abs(position.x));`;
const FOX_POSE = `
  float bob = .009 * (.5 - .5*cos(2.*uPhase));
  if (joint >= 3.) {
    // Diagonal pairs trot together. Stance feet travel backwards at
    // ground speed. On the return stroke they lift and tuck in.
    float t = fract(uPhase/6.2831853 + ((joint == 3. || joint == 6.) ? .5 : 0.));
    float swing = max(0., 2.*t-1.);
    float stride = t < .5 ? 1.-4.*t : -cos(swing*3.14159265);
    float lift = sin(swing*3.14159265);
    float shin = 1.-smoothstep(.045,.27,position.y);
    transformed.z += .093*stride*shin + .027*lift*sin(shin*3.14159265);
    transformed.y += .054*lift*shin + bob*(1.-shin);
  } else {
    transformed.y += bob;
    if (joint == 1.) {
      float turn = .16*sin(uPhase*.32) + .08*sin(uPhase*.13);
      vec2 neck = position.xz - vec2(0.,.16);
      transformed.xz = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*neck + vec2(0.,.16);
      transformed.y += .008*sin(2.*uPhase-.8);
      transformed.x += sign(position.x)*.012*sin(uPhase*.9)*smoothstep(.46,.59,position.y);
    } else if (joint == 2.) {
      float tip = smoothstep(.14,.59,-position.z);
      transformed.x += .13*tip*sin(uPhase*.52 + position.z*3.);
      transformed.y += .038*tip*sin(uPhase-.8);
    }
  }`;

export const visitors = ENABLED ? {
  ...seaVisitors,
  fox: {
    build: fox, walkSpeed: 0.76, radius: 0.23, span: 0.96, washSeconds: 0.76, pose: FOX_POSE,
    // Local spheres for muzzle & ears, chest, haunches and brush.
    targets: [[0.385, 0.25, 0.166], [0.246, 0.09, 0.17], [0.218, -0.12, 0.16], [0.29, -0.355, 0.125]],
  },
  luna: { build: luna, flight: 'butterfly', radius: 0.162, span: 0.37, washSeconds: 0.58, pose: WING_POSE, frequency: 8.4 },
  swallow: { build: swallow, flight: 'crane', radius: 0.17, span: 0.41, washSeconds: 0.56, pose: WING_POSE, frequency: 6.2 },
  angelfish: { build: angelfish, flight: 'goldfish', radius: 0.15, span: 0.32, washSeconds: 0.6, pose: FISH_POSE, frequency: 5.3 },
} : {};

// Keep previous prototypes available for comparison without loading them.
const trialKinds = ['whale', 'luna', 'swallow', 'angelfish', 'hatchling', 'toucan', 'squid'];
export const firstPageVisitors = ENABLED ? trialKinds.map((kind, i) => ({
  kind, scale: 1, flock: i, wave: 0,
})) : [];

// Paper reserves, ink and pigment weights stay in rest coordinates.
const details = {
  luna: `
    vec2 wing = vec2(abs(p.x),p.z);
    float r = min(length((wing-vec2(.101,-.038))*vec2(.87,1.))/.024,
                  length(wing-vec2(.071,.054))/.018);
    dye = mix(dye,1.95,1.-smoothstep(.91,1.,r));
    dye = mix(dye,.05,1.-smoothstep(.65,.75,r));
    dye = mix(dye,1.62,1.-smoothstep(.33,.42,r));
    delay = .13*smoothstep(.035,.16,abs(p.x)) + .12*smoothstep(.045,.16,p.z);`,
  swallow: `
    float chevron = abs(p.z - abs(abs(p.x)-.108)*.83 + .032);
    float shoulder = smoothstep(.048,.068,abs(p.x))*(1.-smoothstep(.13,.16,abs(p.x)));
    dye = mix(dye,.1,shoulder*(1.-smoothstep(.004,.007,chevron)));
    float bib = smoothstep(.038,.047,-p.z)*(1.-smoothstep(.09,.10,-p.z));
    dye = mix(dye,1.6,bib*(1.-smoothstep(-.012,-.004,p.y)));
    delay = .11*smoothstep(.02,.18,abs(p.x)) + .16*smoothstep(.055,.2,p.z);`,
  angelfish: `
    float stripe = p.z + .45*p.y - .9*p.y*p.y;
    float bar = min(abs(stripe+.021),abs(stripe-.035));
    float body = (1.-smoothstep(.07,.085,p.z))*(1.-step(.5,vFold.z));
    dye = mix(dye,1.85,body*(1.-smoothstep(.004,.015,bar)));
    delay = .16*smoothstep(-.04,.16,p.z) + .06*smoothstep(.04,.16,abs(p.y));`,
  fox: `
    delay = .13*smoothstep(.18,.49,-p.z) + .08*smoothstep(.41,.59,p.y);
    dye += .36*smoothstep(.49,.575,p.y) + .15*(1.-smoothstep(.035,.14,p.y));`,
};

function fibreTexture() {
  const bytes = new Uint8Array(128*128);
  let seed = 137;
  for (let i=0; i<bytes.length; i++) {
    seed = 16807*seed % 2147483647;
    bytes[i] = seed & 255;
  }
  const tex = new DataTexture(bytes,128,128,RedFormat);
  tex.wrapS = tex.wrapT = RepeatWrapping;
  tex.generateMipmaps = true;
  tex.magFilter = LinearFilter;
  tex.minFilter = LinearMipMapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

// Four independent colours follow the whale's spine. The feathered join
// shares pigment only where both advancing washes reach the same fold.
const spineWash = `
  float along = p.z/uSpan + .5 + .023*pulp;
  vec3 boundary = smoothstep(vec3(.21,.46,.71), vec3(.29,.54,.79), vec3(along));
  vec4 weight = vec4(boundary.z, boundary.y-boundary.z, boundary.x-boundary.y, 1.-boundary.x);
  wet = 0.;
  hue = vec3(0.);
  rim = 0.;
  for (int i=0; i<4; i++) {
    float reveal = uReveal[i];
    if (weight[i] > 0. && reveal > 0.) {
      float front = reveal - .82*length(p-uOrigin[i])/uSpan - .055*pulp - .022*grain;
      float cover = weight[i]*max(smoothstep(-.015,.045,front),smoothstep(.87,1.,reveal));
      hue += cover*mix(uTint[i],spectrum,uPrism[i]);
      wet += cover;
      rim += cover*(1.-smoothstep(.014,.063,abs(front-.035)))*(1.-smoothstep(.8,1.,reveal));
    }
  }
  hue /= max(wet,.0001);`;

const singleWash = `
  float dist = length(p-uHit)/uSpan;
  float arrival = dist*.86 + delay*smoothstep(0.,.24,dist) + pulp*.068 + grain*.024
                - (1.-vFold.y)*.15;
  float front = uWash*1.16 - arrival;
  wet = max(smoothstep(-.026,.07,front),smoothstep(.87,1.,uWash));
  rim = (1.-smoothstep(.018,.078,abs(front-.045)))*(1.-smoothstep(.83,1.,uWash));
  hue = mix(uPigment,spectrum,uRainbow);`;

function createVisitor(kind, paper) {
  const design = visitors[kind];
  const geometry = sheetGeometry(design.build);
  const material = new MeshStandardMaterial({ side: DoubleSide, flatShading: true, roughness: .94 });
  const uniforms = {
    uPaper: { value: paper }, uPhase: { value: 0 }, uWash: { value: 0 },
    uPigment: { value: new Color() }, uHit: { value: new Vector3() },
    uRainbow: { value: 0 }, uFlash: { value: 0 }, uSpan: { value: design.span },
  };
  if (design.zones) Object.assign(uniforms, {
    uReveal: { value: [0,0,0,0] },
    uTint: { value: Array.from({length:4}, () => new Color()) },
    uOrigin: { value: Array.from({length:4}, () => new Vector3()) },
    uPrism: { value: [0,0,0,0] },
  });
  material.customProgramCacheKey = () => 'throw-trial-' + kind;
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const vary = 'varying vec3 vSheet, vFold;\n';
    sh.vertexShader = vary + 'attribute vec3 aFold; uniform float uPhase;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vSheet = position;
        vFold = aFold;
        float joint = aFold.z;
        ${design.pose ?? WING_POSE}
      `);
    sh.fragmentShader = vary + `
      uniform vec3 uPigment, uHit;
      uniform float uWash, uSpan, uRainbow, uFlash;
      uniform sampler2D uPaper;
      ${design.zones ? 'uniform vec3 uTint[4], uOrigin[4]; uniform float uReveal[4], uPrism[4];' : ''}
    ` + sh.fragmentShader.replace('#include <color_fragment>', `
      #include <color_fragment>
      vec3 p = vSheet;
      vec2 uvPaper = (p.xy + vec2(.53,-.81)*p.z)/uSpan;
      float grain = texture2D(uPaper,uvPaper*2.4).r - .5;
      float pulp = texture2D(uPaper,uvPaper*.31).r - .5;
      vec3 face = normalize(cross(dFdx(vViewPosition),dFdy(vViewPosition)));
      float light = dot(face,vec3(-.36,.8,.48))*.5+.5;
      vec3 shade = mix(vec3(.54,.58,.69),vec3(1.07,1.04,1.),light) * vFold.y;
      vec3 paper = vec3(.98,.935,.84);
      vec3 stock = mix(vec3(.017,.012,.024),paper,step(-.5,vFold.x));
      vec3 fluorescent = vec3(0.);
      if (uWash > 0. && vFold.x > .001) {
        float dye = vFold.x;
        float delay = 0.;
        ${design.detail ?? details[kind]}
        float wet, rim;
        vec3 hue;
        float spectrumPhase = dot(p/uSpan,vec3(.86,.61,.89))+.5;
        vec3 spectrum = .52+.46*cos(6.2831853*(spectrumPhase + vec3(0.,.667,.333)));
        ${design.zones ? spineWash : singleWash}
        float strength = dye + .12*pulp + .23*rim + (1.-min(1.,vFold.y))*.21;
        float coverage = smoothstep(.03,.88,strength);
        float depth = exp2(-1.88*max(0.,strength-1.));
        vec3 stain = mix(paper,hue,coverage)*depth;
        // Match the paint ball even on the shadowed side. The fold and
        // paper grain modulate this lift. Ivory, blank paper and ink stay matte.
        fluorescent = hue * coverage * wet * depth * (.34+.11*light+.2*rim)
                     * (.68+.32*vFold.y) * (1.+.11*grain);
        stock = mix(stock,stain,wet);
      }
      diffuseColor.rgb = stock * shade * (1.+grain*.13+pulp*.06);
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += fluorescent;
      totalEmissiveRadiance += mix(uPigment,vec3(1.),.65) * uFlash * .95;
    `);
  };
  const mesh = new Mesh(geometry, material);
  mesh.name = 'Paper visitor ' + kind;
  mesh.frustumCulled = false;
  return { mesh, uniforms };
}

// The existing forgiving hit volume can extend beyond the silhouette.
// Anchor the visual wash to the nearest sheet without changing collision.
function anchorWash(geometry, contact, out) {
  const p = geometry.attributes.position;
  const tri = new Triangle(), point = new Vector3();
  let nearest = Infinity;
  for (let i=0; i<p.count; i+=3) {
    tri.a.fromBufferAttribute(p,i);
    tri.b.fromBufferAttribute(p,i+1);
    tri.c.fromBufferAttribute(p,i+2);
    tri.closestPointToPoint(contact, point);
    const d = point.distanceToSquared(contact);
    if (d < nearest) { nearest = d; out.copy(point); }
  }
}

export function createVisitorRenderer(parent) {
  const actors = new Map();
  let paper;
  function hide() {
    for (const { mesh } of actors.values()) mesh.visible = false;
  }
  function getActor(kind) {
    if (!actors.has(kind)) {
      const actor = createVisitor(kind, paper ??= fibreTexture());
      actor.mesh.visible = false;
      actors.set(kind, actor);
      parent.add(actor.mesh);
    }
    return actors.get(kind);
  }
  function show(f, scale, dt) {
    const design = visitors[f.kind];
    const { mesh, uniforms: u } = getActor(f.kind);
    mesh.visible = true;
    mesh.position.copy(f.pos);
    mesh.quaternion.copy(f.quat);
    mesh.scale.setScalar(scale);
    if (design.zones) {
      // Flight already advances the hero phase and four reveal clocks.
      u.uPhase.value = f.animPhase;
      u.uWash.value = f.sectionsHit;
      for (let i = 0; i < 4; i++) {
        u.uReveal.value[i] = f.zoneReveal[i];
        u.uOrigin.value[i].copy(f.zoneHitPos[i]);
        u.uTint.value[i].set(f.zoneTint[i]);
        u.uPrism.value[i] = f.zoneRainbow[i];
      }
      return;
    }
    // A half stride covers 18.6 cm. Match the footfall period to floor speed.
    const frequency = design.frequency ?? Math.min(1.2,Math.hypot(f.vel.x,f.vel.z))*Math.PI/.186;
    f.animPhase += dt * frequency;
    u.uPhase.value = f.animPhase;
    if (f.slot.colors) {
      if (f.washTime === undefined) {
        anchorWash(mesh.geometry, f.hitLocal, u.uHit.value);
        f.washTime = 0;
      }
      f.washTime += dt;
    }
    u.uWash.value = Math.min(1,(f.washTime ?? 0)/design.washSeconds);
    u.uPigment.value.set(f.paintColor);
    u.uRainbow.value = Number(f.rainbow);
    // The pup hop keeps its flash flag high until return. Use the
    // ordinary paper flash duration on the fox during that same hop.
    u.uFlash.value = design.walkSpeed
      ? Math.min(f.flash, Math.max(0, 1 - (f.washTime ?? 0) / .15))
      : f.flash;
  }
  function dispose() {
    for (const { mesh } of actors.values()) {
      mesh.removeFromParent();
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    actors.clear();
    paper?.dispose();
    paper = null;
  }
  function bounds(kind) {
    const geometry = getActor(kind).mesh.geometry;
    geometry.computeBoundingBox();
    return geometry.boundingBox;
  }
  return { hide, show, bounds, dispose };
}

// Matching folded silhouettes on the book. Coordinates are fractions of
// the slot radius, with the same +Y-up convention as the main roster.
function symmetric(points) {
  return [...points, ...points.slice(1,-1).reverse().map(([x,y]) => [-x,y])];
}
export const visitorArt = {
  hatchling: {
    fill: [symmetric([[0,.88],[.16,.79],[.15,.52],[.33,.42],[.73,.52],[.98,-.21],
      [.54,.04],[.45,-.26],[.56,-.64],[.27,-.47],[0,-.67]])],
    creases: [[[0,.57],[.4,.24],[.45,-.26],[0,-.54],[-.45,-.26],[-.4,.24],[0,.57]],
      [[0,.32],[.23,0],[0,-.28],[-.23,0],[0,.32]], [[-.4,.24],[-.23,0],[-.45,-.26]],
      [[.4,.24],[.23,0],[.45,-.26]]],
    eyes: [[-.096,.746,.042],[.096,.746,.042]],
  },
  toucan: {
    fill: [[[-.94,-.5],[-.46,-.14],[-.22,.28],[-.58,.76],[.02,.61],[.16,.37],[.3,.48],
      [.7,.42],[.94,.22],[.97,.02],[.77,.11],[.48,.09],[.23,-.19],[-.2,-.27],[-.85,-.64]]],
    creases: [[[-.46,-.14],[.16,.37],[-.17,.36],[-.58,.76]],[[.48,.09],[.47,.38],[.94,.22]]],
    ivory: [[[.15,.32],[.46,.33],[.48,.09],[.23,-.19]]],
    eyes: [[.35,.25,.066]],
  },
  squid: {
    fill: [symmetric([[0,.94],[.42,.48],[.5,.17],[.22,.24],[.25,-.08],[.13,-.23],
      [.46,-.85],[.29,-.73],[.11,-.39],[.13,-.68],[0,-.47]])],
    creases: [[[0,.94],[.22,.24],[-.22,.24],[0,.94]],[[-.13,-.23],[.13,-.23]],[[0,.94],[0,.24]]],
    eyes: [[-.14,.012,.088],[.14,.012,.088]],
  },
  fox: {
    fill: [[[-1,.43],[-.82,-.15],[-.48,-.18],[-.39,-.53],[-.2,-.53],[-.23,-.18],
      [.21,-.2],[.28,-.54],[.47,-.54],[.41,-.12],[.65,.1],[.96,.19],[.7,.41],
      [.66,.76],[.42,.52],[.17,.69],[.19,.33],[.02,.17],[-.39,.14],[-.52,.01],[-.77,.18]]],
    creases: [[[-.52,.01],[-.82,-.15]],[[-.39,.14],[-.23,-.18],[.02,.17],[.21,-.2]],
      [[.19,.33],[.44,.14],[.7,.41]],[[.44,.14],[.96,.19]],[[.42,.52],[.19,.33]]],
    ivory: [[[-1,.43],[-.86,-.05],[-.82,.06],[-.72,-.02],[-.77,.18]],[[.19,.33],[.44,.14],[.91,.19],[.41,-.12]]],
    eyes: [[.61,.32,.052]],
  },
  luna: {
    fill: [symmetric([[0,.46],[.09,.31],[.94,.73],[.85,.17],[.62,.01],[.73,-.17],
      [.52,-.38],[.29,-.52],[.4,-.9],[.2,-.54],[.08,-.23],[0,-.37]])],
    creases: [-1,1].flatMap(s => [[[0,.19],[s*.94,.73]], [[0,.05],[s*.62,.01]],
      [[0,.05],[s*.29,-.52]],[[0,.3],[s*.19,.64]]]),
    eyes: [-1,1].flatMap(s => [[s*.54,.29,.128],[s*.36,-.18,.095]]),
  },
  swallow: {
    fill: [symmetric([[0,.81],[.12,.57],[.16,.29],[.51,.48],[1,-.17],[.64,-.02],
      [.51,-.12],[.13,.01],[.12,-.27],[.4,-.89],[0,-.54]])],
    creases: [-1,1].flatMap(s => [[[0,.06],[s*.51,.48],[s*.64,-.02]],[[0,-.54],[s*.12,-.27],[0,.06]]]),
    ivory: [[[-.13,.46],[.13,.46],[0,-.34]]],
  },
  angelfish: {
    fill: [[[-.91,.41],[-.44,.1],[-.29,.41],[-.52,.94],[.22,.46],[.74,.01],[.3,-.33],
      [-.43,-.93],[-.26,-.35],[-.44,-.08],[-.91,-.43],[-.82,0]]],
    creases: [[[-.44,.1],[.22,.46],[.3,-.33],[-.44,-.08]],[[.22,.46],[-.26,-.35]],
      [[-.91,.41],[-.44,-.08]],[[.3,-.33],[-.12,-.8]]],
    ivory: [[[-.23,.54],[-.05,.5],[.26,-.42],[.09,-.52]]],
    eyes: [[.44,.08,.06]],
  },
};

export function drawVisitorInk(g, art, r) {
  g.save();
  g.scale(r,-r);
  g.fillStyle = '#fff7db';
  for (const path of art.ivory ?? []) {
    g.beginPath();
    for (const [x,y] of path) g.lineTo(x,y);
    g.fill();
  }
  for (const [x,y,size] of art.eyes ?? []) {
    g.fillStyle = '#262036';
    g.beginPath(); g.arc(x,y,size,0,2*Math.PI); g.fill();
    g.strokeStyle = '#fff7db';
    g.lineWidth = size*.3;
    g.beginPath(); g.arc(x,y,size*.58,0,2*Math.PI); g.stroke();
  }
  g.restore();
}
