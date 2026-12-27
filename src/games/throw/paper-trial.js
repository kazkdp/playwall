// Optional page-one visitors. Independent of the living storybook finale.
// Flockmates share a folded sheet but keep independent poses and paint.
import { paperLight } from './paper-light.js';
import { smallPaper } from './small-paper.js';
import { angularPaper } from './angular-paper.js';
import { stars } from './paper-stars.js';
import { seaVisitors } from './paper-sea.js';
import {
  BufferGeometry, BufferAttribute, Color, DoubleSide, Mesh, MeshStandardMaterial,
  Triangle, Vector3, DataTexture, RedFormat, RepeatWrapping, LinearFilter, LinearMipMapLinearFilter,
} from '@iwsdk/core';

// Only the first spread uses these designs.
export const PAPER_SHOWCASE = true;
export const LIVING_FINALE = false;

// Cut paper in cm. Each point carries its own crease shade. Pigment strength
// belongs to the panel, so the same seam can have a dark and a light side.
const INK = -1, IVORY = 0;
const mirror = ([x,y,z,a]) => [-x,y,z,a];

function sheetGeometry(design) {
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
  // One sharp ridge, two broad folds and a tucked lower seam. Each row
  // is [z, ridge height, half width, edge height, keel height]. A single
  // point at either end closes the sheet without a rounded cap.
  function fold(rows, top = 1, bottom = .85) {
    let prev;
    for (const [z,high,w,edge=high,low=high] of rows) {
      const ridge = [0,high,z], side = [w,edge,z,.83], keel = [0,low,z,.68];
      if (prev) {
        if (prev.width) {
          pair(top, prev.ridge, prev.side, ridge);
          pair(bottom, prev.side, prev.keel, keel);
        }
        if (w) {
          pair(top, prev.side, side, ridge);
          pair(bottom, prev.side, keel, side);
        }
      }
      prev = { width:w, side, ridge, keel };
    }
  }
  // A tiny printed ink dash, flush with the face, without a raised eye.
  function eye(x,y,z,r,tilt = 0) {
    const p = (a,b) => [x + tilt*a*r, y+b*r, z+a*r];
    pair(INK,p(-.78,.06),p(-.15,.48),p(.72,.05),p(.1,-.48));
  }
  design.build({ pair, panel, loft, fold, fan, eye, part: id => { joint = id; } });
  // A folded envelope shares the same draw call and pigment. Its eight
  // facets are collapsed until the sides tuck together on the way home.
  const sheetVertices = positions.length/3;
  if (!design.zones && !design.walkSpeed) {
    joint = 99;
    for (const z of [-2,2]) {
      pair(.5,[0,9,0],[6,0,0],[0,0,z]);
      pair(1.36,[0,0,z],[6,0,0],[0,-9,0]);
    }
  }
  const geometry = new BufferGeometry();
  geometry.setAttribute('position', new BufferAttribute(new Float32Array(positions), 3));
  geometry.setAttribute('aFold', new BufferAttribute(new Float32Array(folds), 3));
  geometry.userData.sheetVertices=sheetVertices;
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

function crane({ loft, fold, pair, eye, part, fan }) {
  // A raised diamond back, a deep keel and a reverse-folded tail.
  fold([[-11,1,0],[-7,4,3.9,.8,-3],[0,7,5.4,.1,-4.8],
    [7,3.3,3.5,0,-2.5],[19,6,0]],1.18,.83);
  pair(1.44,[0,2,5],[4,.4,5],[0,8,17]);
  pair(.72,[0,-1.4,7],[4,.4,5],[0,8,17]);
  part(2);
  // An angular S-bend opens from the breast to a slender bill.
  fold([[-21.5,12,0],[-18.5,14,1.9,12.1,10.5],[-15,13,1.6,10,7.8],
    [-12,10,1.58,6.4,3.6],[-9,6,2.15,2.5,-1.3],[-4,1,0]],1.26,.72);
  loft([[-23,12,0,0],[-20.5,12.6,2.3,2.25],[-18,12.8,2.4,2.45],
    [-15.5,12,0,0]], [1.54,1.06,.86,.71]);
  fold([[-30,9,0],[-22,13,1.5,12,11],[-20,12,0]],1.87,2.21);
  eye(2.36,12.92,-20.25,.62,.1);
  part(1);
  // A pleated fan tucks under the leading edge. Its outer corners
  // separate into pointed paper feathers as the wing opens.
  const root=[3,2,-6,.67], elbow=[13,6,-7], tip=[32,5,8];
  const wrist=[16,4.8,-9], seam=[13,3.8,-4];
  pair(1.26,root,wrist,elbow);
  pair(.81,wrist,tip,elbow);
  pair(1.42,root,seam,wrist);
  pair(1.16,seam,tip,wrist);
  pair(.82,root,elbow,seam);
  pair(.68,seam,elbow,tip);
  fan(elbow,[root,[3,1,6],[8,1.8,8],[11,.6,8],[15,2.1,11],
    [17,1,9],[22,3,12],[23,1.9,9],[28,3.8,11],[27,3,7],tip],
    [.82,1.3,.91,1.27,.85,1.24,.71,1.31,.96,1.27],.14);
}

function swallow({ pair, fold, eye, part, fan }) {
  fold([[-13,1,0],[-10,2.6,1.75,1,-.4],[-6,2.4,2.5,.8,-1.6],
    [1,1.4,2.3,.1,-1.3],[9,.22,0]],1.22,.86);
  fold([[-15.6,1,0],[-11,1.65,.93,1,.65],[-9,1,0]],INK,INK);
  eye(1.95,1,-9.4,.48,.17);
  // Forked streamers fold down the middle, leaving a deep V between them.
  pair(1.46, [0,.2,4], [3,.65,9], [7.4,1.8,21]);
  pair(.86, [0,.2,4], [7.4,1.8,21], [0,.5,11]);
  part(1);
  const root = [2,.9,-3,.64], elbow = [10,3,-6], tip = [21,2.6,7];
  const wrist = [11.25,1.9,-7.5];
  pair(1.38, root, wrist, elbow);
  pair(1.5, wrist, tip, elbow);
  fan(elbow, [root,[2,1,4],[6,2,5.5],[9,.6,5],[12,2.5,6.4],
    [14,1.3,5.6],[17,2.5,7.1],tip], [.67,.88,1.25,.98,1.34,1,1.29], .15);
}

function luna({ pair, fold, fan, part, eye }) {
  fold([[-7,0,0],[-5,1.2,1.35,0,-.76],[0,.96,1,0,-.85],[8,0,0]],1.36,1.1);
  eye(1.31,.08,-5.16,.32,.48);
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
  // Faceted cheeks and a tucked belly between the tall paper sails.
  loft([[-13,0,0,0],[-10,.15,1.6,3],[-7,.54,2.45,5.7],[-3,.5,3.08,7.65],
    [2,.37,2.32,5.98],[6,0,1,2],[8,0,0,0]], [1.33,1.04,.88,.65]);
  eye(2.14,.78,-8.32,.64,.29);
  pair(1.35,[2.52,.5,-7],[2.38,3.4,-5],[3.19,.47,-3],[2.57,-2.76,-5]);
  // Folded sails and the two long filament fins.
  for (const s of [-1,1]) {
    const root = [0,4*s,-6,.68], peak = [0,16*s,9], mid = [1.15,9*s,2];
    pair(1.22, root, mid, peak);
    pair(.59, mid, [0,6*s,6], peak);
    pair(.94, mid, [0,6*s,6],[0,0,7],root);
  }
  pair(.55, [.54,-4,-5],[1,-3,-3],[1.4,-13,3],[1.6,-17,9]);
  part(1);
  const hinge = [2.87,.86,-4.7], tip = [6.8,-2,3], rib = [5.74,-.8,.4];
  pair(.52,hinge,tip,[5,-4,1],[2.63,-2,-4]);
  pair(1.28,hinge,rib,tip);
  pair(.82,hinge,[5.1,1,1],rib);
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
// Pin the inner edge of each panel. The outer folds lag the downstroke.
// Swallows have short flapping runs between long, nearly level glides.
function wings(hinge, amplitude, glide) {
  return `
    if (joint > .5) {
      float x = max(abs(position.x) - ${hinge.toFixed(3)}, 0.);
      float stroke = uPhase - x*2.4 - (joint > 1.5 ? .55 : 0.);
      float effort = ${glide ? '.09+.91*smoothstep(-.42,.33,sin(.21*uPhase))' : '1.'};
      float angle = .13 + effort * ${amplitude} * (sin(stroke) + .12*sin(2.*stroke));
      transformed.x += sign(position.x)*x*(cos(angle)-1.);
      transformed.y += x*sin(angle);
    } else {
      transformed.y += .012*smoothstep(.05,.22,position.z)*sin(uPhase*.52);
    }`;
}
const CRANE_POSE = `
  if (joint == 1.) {
    float span = max(abs(position.x)-.03,0.);
    float beat = uPhase - span*2.8;
    float effort = .11+.89*smoothstep(-.27,.38,sin(uPhase*.27));
    float angle = .19 + effort*(.68*sin(beat)+.11*sin(2.*beat));
    transformed.x += sign(position.x)*span*(cos(angle)-1.);
    transformed.y += span*sin(angle);
  } else if (joint == 2.) {
    float reach = smoothstep(.07,.2,-position.z);
    transformed.y += .014*reach*sin(uPhase*.54);
    transformed.x += .018*reach*sin(uPhase*.31);
  }`;
const FISH_POSE = `
  float wave = sin(uPhase - position.z*13.);
  transformed.x += wave * (.002 + .046*smoothstep(-.02,.165,position.z));
  if (joint == 1.) {
    float fin = smoothstep(.03,.068,abs(position.x));
    transformed.z += .014*sin(uPhase*1.8)*fin;
    transformed.y += .017*cos(uPhase*1.8)*fin;
  }`;
// A short listening pause between trots. The same envelope plants all
// four paws, so the fox can turn its head without freezing mid-stride.
function listen(t) {
  const x = Math.max(0, Math.min(1, (Math.sin(t*.93 - 1.35)-.68)/.23));
  return x*x*(3-2*x);
}

const FOX_POSE = `
  float trot = 1.-uListen;
  float bob = .009 * trot * (.5 - .5*cos(2.*uPhase));
  if (joint >= 3.) {
    // Diagonal pairs trot together. Stance feet travel backwards at
    // ground speed. On the return stroke they lift and tuck in.
    float t = fract(uPhase/6.2831853 + ((joint == 3. || joint == 6.) ? .5 : 0.));
    float swing = max(0., 2.*t-1.);
    float stride = t < .5 ? 1.-4.*t : -cos(swing*3.14159265);
    float lift = sin(swing*3.14159265);
    float shin = 1.-smoothstep(.045,.27,position.y);
    transformed.z += trot*(.093*stride*shin + .027*lift*sin(shin*3.14159265));
    transformed.y += .054*trot*lift*shin + bob*(1.-shin);
  } else {
    transformed.y += bob;
    if (joint == 1.) {
      float turn = .16*sin(uPhase*.32) + .08*sin(uPhase*.13) + .4*uListen;
      vec2 neck = position.xz - vec2(0.,.16);
      transformed.xz = mat2(cos(turn),-sin(turn),sin(turn),cos(turn))*neck + vec2(0.,.16);
      transformed.y += .008*sin(2.*uPhase-.8) + .014*uListen;
      transformed.x += sign(position.x)*.012*sin(uPhase*.9)*smoothstep(.46,.59,position.y);
    } else if (joint == 2.) {
      float tip = smoothstep(.14,.59,-position.z);
      transformed.x += .13*tip*sin(uPhase*.52 + position.z*3.);
      transformed.y += tip*(.038*sin(uPhase-.8) + .078*uListen);
    }
  }`;

export const visitors = {
  ...stars,
  ...angularPaper,
  ...smallPaper,
  ...seaVisitors,
  crane: { build: crane, flight: 'crane', radius: .2, span: .64, washSeconds: .56, pose: CRANE_POSE, frequency: 5.35 },
  fox: {
    build: fox, walkSpeed: 0.4, listen, radius: 0.23, span: 0.96, washSeconds: 0.76, pose: FOX_POSE,
    // Local spheres for muzzle & ears, chest, haunches and brush.
    targets: [[0.385, 0.25, 0.166], [0.246, 0.09, 0.17], [0.218, -0.12, 0.16], [0.29, -0.355, 0.125]],
  },
  luna: { build: luna, flight: 'butterfly', radius: 0.162, span: 0.37, washSeconds: 0.58, pose: wings(.01,.79,false), frequency: 9.8 },
  swallow: { build: swallow, flight: 'crane', radius: 0.17, span: 0.41, washSeconds: 0.56, pose: wings(.021,.56,true), frequency: 8.6 },
  angelfish: { build: angelfish, flight: 'goldfish', radius: 0.15, span: 0.32, washSeconds: 0.6, pose: FISH_POSE, frequency: 5.3 },
};

// One of each design. The first six peel in order, then fill openings
// in the room from the remaining illustrations, one at a time.
const opening = [
  ['rhamphorhynchus',1], ['sailfish',1], ['peregrine',1], ['thresher',1],
  ['seahorse',.8], ['hare',1.12],
];
export const OPENING_COUNT = opening.length;
export const firstPageVisitors = [
  ...opening,
  ['oarfish',.94], ['kiteRay',.95],
  ['betta',1.08], ['comet',1], ['orchid',1.04], ['dragon',1],
  ['hatchling',1.09], ['crane',1], ['angelfish',1], ['fox',.46],
  ['whale',.88], ['luna',1.05], ['squid',1], ['swallow',1],
  ['manta',1.32], ['goldfish',1.22], ['bat',1.22],
  ['dragonfly',1.22], ['hummingbird',1.22], ['jellyfish',1.22],
  ['butterfly',1.22], ['pterodactyl',1.22],
].map(([kind, scale], flock) => ({kind, scale, flock, showcase:true}));

// Release one queued design per opening. A deliberate touch can still
// peel a specific drawing. Recalled or already returning sheets never re-enter.
export function releaseVisitor(list) {
  let next, active=0;
  for (const f of list) {
    if (f.state==='wait' && f.queued) next ??= f;
    else if (f.state==='peel' || f.state==='out' || f.state==='fly') active++;
  }
  if (!next || active>=5) return false;
  next.queued=false;
  next.t=0;
  return true;
}

// Leave room to turn before a wall. Keep the formation level during climbs
// and limit its yaw rate so a waypoint reversal cannot swap the wing tips.
function inward(x, lo, hi, margin) {
  return Math.max(0,lo+margin-x) - Math.max(0,x-hi+margin);
}

export function steerVisitors(fl, room, dt) {
  const { pos, vel } = fl;
  const margin = fl.visitorKind === 'crane' || fl.visitorKind === 'angelfish' ? .82 : .4;
  vel.x += inward(pos.x, room.x0, room.x1, margin) * dt * 4;
  vel.z += inward(pos.z, room.z0, room.zMax, margin) * dt * 4;
  const delta = Math.atan2(vel.x, vel.z) - fl.heading;
  const turn = Math.hypot(vel.x,vel.z) < .08 ? 0
    : Math.max(-1.55, Math.min(1.55, Math.atan2(Math.sin(delta),Math.cos(delta))*4));
  fl.turn += (turn-fl.turn)*Math.min(1,dt*7);
  fl.heading += fl.turn*dt;
  fl.clock += dt;
  // Coast between paddle strokes and jet pulses.
  if (fl.visitorKind === 'squid') return .71 + .84*Math.pow(.5+.5*Math.cos(fl.clock*visitors.squid.frequency),3);
  if (fl.visitorKind === 'hatchling') return .82 + .21*Math.cos(fl.clock*visitors.hatchling.frequency);
  return 1;
}

export function sampleVisitor(fl, f, out) {
  const t = fl.clock, rank = f.rank;
  const side = rank === 0 ? 0 : rank === 1 ? -1 : 1;
  let lateral = 0, back = 0, rise = 0;
  // Phase delay travels down the group. Each sheet leaves independently on hit.
  f.animPhase = t*f.visitor.frequency - rank*.64;
  f.flightBank = -.23*fl.turn;
  switch (f.kind) {
    case 'rhamphorhynchus':
      rise=.12*Math.cos(t*1.3);
      f.flightBank+=.21*Math.sin(t*1.3);
      break;
    case 'sailfish':
      lateral=.09*Math.cos(t*2.1);
      rise=.055*Math.sin(t*2.1);
      f.flightBank*=.55;
      break;
    case 'peregrine':
      // Fold back the wrists as the falcon drops into its stoop.
      rise=.18*Math.cos(f.animPhase*.25);
      f.flightBank+=.16*Math.cos(f.animPhase*.25);
      break;
    case 'thresher':
      lateral=.14*Math.sin(t*1.55);
      f.flightBank=.11*Math.sin(t*1.55)-.12*fl.turn;
      break;
    case 'seahorse':
      rise=.069*Math.cos(f.animPhase);
      lateral=.058*Math.sin(t*1.6);
      f.flightBank*=.31;
      break;
    case 'betta':
      lateral=.145*Math.sin(t*1.8);
      rise=.08*Math.sin(t*2.3);
      f.flightBank=.12*Math.cos(t*1.8)-.11*fl.turn;
      break;
    case 'comet':
      rise=.23*Math.sin(t*1.94);
      lateral=.15*Math.cos(t*1.94);
      f.flightBank+=.23*Math.cos(t*1.94);
      break;
    case 'orchid':
      rise=.12*Math.sin(t*3.1);
      lateral=.1*Math.cos(t*1.6);
      f.flightBank+=.21*Math.cos(t*1.6);
      break;
    case 'crane': {
      // The second bird rides just behind the first, a beat late.
      lateral = rank*(.69 + .055*Math.cos(t*1.06));
      back = rank*.38;
      rise = .12*Math.sin(f.animPhase*.27) - .17*rank;
      f.flightBank += .08*Math.cos(f.animPhase*.27);
      break;
    }
    case 'swallow': {
      const swoop = t*1.73 - rank*.29;
      lateral = side*(.43 + .043*Math.sin(t*1.2));
      back = rank ? .34 + rank*.05 : 0;
      rise = .145*Math.sin(swoop) + side*.079;
      f.flightBank += .09*Math.cos(swoop);
      break;
    }
    case 'angelfish': {
      const ripple = t*2.1 - rank*.64;
      lateral = .097*Math.sin(ripple) + side*.18;
      back = rank*.295;
      rise = side*.135 + .078*Math.cos(ripple);
      f.flightBank = -.12*fl.turn + .087*Math.sin(ripple);
      break;
    }
    case 'hatchling':
      rise = .045*Math.sin(f.animPhase-.75);
      lateral = .066*Math.sin(t*1.1);
      break;
    case 'squid':
      rise = .092*Math.sin(f.animPhase*.5) + .026*Math.sin(f.animPhase);
      break;
    case 'luna':
      lateral = .104*Math.sin(t*2.8);
      rise = .092*Math.sin(t*3.6);
      f.flightBank += .23*Math.sin(t*2.8);
      break;
  }
  const x = Math.sin(fl.heading), z = Math.cos(fl.heading);
  out.set(fl.pos.x + lateral*z - back*x, fl.pos.y + rise, fl.pos.z - lateral*x - back*z);
}

// Paper reserves, ink and pigment weights stay in rest coordinates.
const details = {
  crane: `
    if (vFold.z == 1.) {
      float band = abs(p.z - .27*abs(p.x) + .026);
      dye = mix(dye,1.68,1.-smoothstep(.003,.008,band));
      delay = .18*smoothstep(.035,.32,abs(p.x));
    }`,
  luna: `
    vec2 wing = vec2(abs(p.x),p.z);
    vec2 moon = (wing - vec2(.102,-.039))*vec2(.81,1.);
    float crescent = (1.-smoothstep(.014,.017,length(moon)))
                   * smoothstep(.011,.014,length(moon+vec2(.007,.003)));
    dye = mix(dye,1.74,crescent);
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

function createVisitor(kind, paper, geometry) {
  const design = visitors[kind];
  const material = new MeshStandardMaterial({ side: DoubleSide, flatShading: true, roughness: .94 });
  const uniforms = {
    uPaper: { value: paper }, uPhase: { value: 0 }, uWash: { value: 0 },
    uPigment: { value: new Color() }, uHit: { value: new Vector3() },
    uRainbow: { value: 0 }, uFlash: { value: 0 }, uSpan: { value: design.span },
  };
  uniforms.uReaction = { value: 0 };
  uniforms.uFold = { value: 0 };
  if ((paperLight[kind] || design.shine) && !design.zones) uniforms.uPaintAge = { value: 0 };
  if (design.shellLight) uniforms.uShell = { value: [0,0] };
  if (design.listen) uniforms.uListen = { value: 0 };
  if (design.zones) Object.assign(uniforms, {
    uCelebration: { value: [0,0] },
    uReveal: { value: [0,0,0,0] },
    uTint: { value: Array.from({length:4}, () => new Color()) },
    uOrigin: { value: Array.from({length:4}, () => new Vector3()) },
    uPrism: { value: [0,0,0,0] },
  });
  material.customProgramCacheKey = () => 'throw-trial-' + kind;
  material.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, uniforms);
    const vary = 'varying vec3 vSheet, vFold;\n';
    sh.vertexShader = vary + 'attribute vec3 aFold; uniform float uPhase, uListen, uReaction, uFold;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', `
        #include <begin_vertex>
        vSheet = position;
        vFold = aFold;
        float joint = aFold.z;
        if (joint==99.) {
          transformed *= smoothstep(.32,.91,uFold);
        } else {
          ${design.pose}
          if (uFold>0.) {
            float angle = uFold*1.43;
            transformed.y += abs(transformed.x)*sin(angle);
            transformed.x *= cos(angle);
            transformed *= 1.-smoothstep(.23,.89,uFold);
          }
        }
      `);
    sh.fragmentShader = vary + `
      uniform vec3 uPigment, uHit;
      uniform float uWash, uSpan, uRainbow, uFlash;
      uniform sampler2D uPaper;
      ${uniforms.uPaintAge ? 'uniform float uPaintAge;' : ''}
      ${design.zones ? 'uniform float uPhase; uniform vec2 uCelebration;' : ''}
      ${design.shellLight ? 'uniform vec2 uShell;' : ''}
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
      if (uWash > 0. && vFold.x >= 0.) {
        float dye = vFold.x;
        float delay = 0.;
        ${design.detail ?? details[kind]}
        float wet, rim;
        vec3 hue;
        float spectrumPhase = dot(p/uSpan,vec3(.86,.61,.89))+.5;
        vec3 spectrum = .52+.46*cos(6.2831853*(spectrumPhase + vec3(0.,.667,.333)));
        ${design.zones ? spineWash : singleWash}
        float strength = dye + .12*pulp + .23*rim + (1.-min(1.,vFold.y))*.21;
        // Pale folds take a lighter tint of the same paint. Only printed
        // ink is exempt, including when the player sees the underside.
        float coverage = .85 + .15*smoothstep(.03,.88,strength);
        float depth = exp2(-1.88*max(0.,strength-1.));
        vec3 stain = mix(paper,hue,coverage)*depth;
        // Match the paint ball even on the shadowed side. The fold and
        // paper grain modulate this lift. Blank paper and ink stay matte.
        fluorescent = hue * coverage * wet * depth * (.34+.11*light+.2*rim)
                     * (.68+.32*vFold.y) * (1.+.11*grain);
        stock = mix(stock,stain,wet);
        ${design.shellLight ?? design.shine ?? paperLight[kind] ?? ''}
        if(vFold.z==99.) {
          stock=hue*vFold.x;
          fluorescent=.31*hue;
        }
      }
      diffuseColor.rgb = stock * shade * (1.+grain*.13+pulp*.06);
      ${design.ink ?? ''}
    `).replace('#include <emissivemap_fragment>', `
      #include <emissivemap_fragment>
      totalEmissiveRadiance += fluorescent;
      if (vFold.x >= 0.) totalEmissiveRadiance += mix(uPigment,vec3(1.),.5) * uFlash * .52;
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
  for (let i=0; i<geometry.userData.sheetVertices; i+=3) {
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
  const sheets = new Map();
  let paper;
  function hide() {
    for (const { mesh } of actors.values()) mesh.visible = false;
  }
  function getActor(kind, rank = 0) {
    const key = kind + rank;
    if (!actors.has(key)) {
      if (!sheets.has(kind)) sheets.set(kind, sheetGeometry(visitors[kind]));
      const actor = createVisitor(kind, paper ??= fibreTexture(), sheets.get(kind));
      actor.mesh.visible = false;
      actors.set(key, actor);
      parent.add(actor.mesh);
    }
    return actors.get(key);
  }
  function show(f, scale, dt) {
    const design = visitors[f.kind];
    const { mesh, uniforms: u } = getActor(f.kind, f.rank);
    mesh.visible = true;
    mesh.position.copy(f.pos);
    mesh.quaternion.copy(f.quat);
    mesh.scale.set(scale*(f.spanScale ?? 1),scale*(f.heightScale ?? 1),scale);
    u.uFold.value = f.fold ?? 0;
    u.uReaction.value = f.reactionStrength ?? 0;
    if (design.zones) {
      u.uReaction.value = f.state==='hit' ? Math.sin(Math.PI*f.t/f.dragonShimmer) : f.hitPulse;
      u.uCelebration.value[0] = f.sectionsHit===3 ? f.hitPulse : 0;
      u.uCelebration.value[1] = f.state==='hit' ? f.t/f.dragonShimmer : -1;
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
    if (design.listen) u.uListen.value = f.state === 'fly' ? design.listen(f.t) : 0;
    // A half stride covers 18.6 cm. Match the footfall period to floor speed.
    const frequency = design.frequency ?? Math.min(1.2,Math.hypot(f.vel.x,f.vel.z)/f.scale)*Math.PI/.186;
    // During flight the group clock already drives the wing beats.
    if (design.hop) f.animPhase = f.state === 'fly' ? design.hop(f.t) : 0;
    else if (design.walkSpeed || (f.state !== 'fly' && f.state !== 'out')) f.animPhase += dt * frequency * (f.beatSpeed ?? 1);
    u.uPhase.value = f.animPhase;
    if (f.slot.colors) {
      if (f.washTime === undefined) {
        anchorWash(mesh.geometry, f.hitLocal, u.uHit.value);
        if (u.uShell) u.uShell.value[1] = design.shellPlate(u.uHit.value);
        f.washTime = 0;
      }
      f.washTime += dt;
    }
    if (u.uPaintAge) u.uPaintAge.value = f.washTime ?? 0;
    if (u.uShell) u.uShell.value[0] = f.washTime ?? 0;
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
      mesh.material.dispose();
    }
    actors.clear();
    for (const sheet of sheets.values()) sheet.dispose();
    sheets.clear();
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
  rhamphorhynchus:{
    fill:[symmetric([[0,.82],[.13,.31],[.5,.46],[.99,-.19],[.52,.01],[.08,-.2],
      [.038,-.54],[.16,-.73],[0,-.99]])],
    creases:[[[0,.73],[0,-.96]],[[-.98,-.18],[-.47,.21],[0,-.12],[.47,.21],[.98,-.18]],
      [[-.51,.45],[-.47,.21],[-.52,.01]],[[.51,.45],[.47,.21],[.52,.01]],[[-.15,-.73],[.15,-.73]]],
    eyes:[[-.061,.4,.031],[.061,.4,.031]],
  },
  sailfish:{
    fill:[[[1,.04],[.43,.09],[.31,.16],[.23,.63],[-.04,.59],[-.29,.44],[-.52,.06],
      [-.68,.02],[-.96,.36],[-.81,-.04],[-.94,-.42],[-.67,-.1],[-.13,-.22],
      [-.21,-.42],[.17,-.22],[.4,-.06]]],
    creases:[[[.4,.06],[.08,.12],[-.68,-.03]],[[.31,.16],[.08,.12],[-.05,.57]],
      [[-.28,.44],[.08,.12],[.23,.63]],[[-.19,-.4],[.22,-.04],[.17,-.22]]],
    eyes:[[.31,.005,.045]],
  },
  peregrine:{
    fill:[symmetric([[0,.61],[.14,.52],[.2,.32],[.49,.51],[.84,.18],[.97,-.53],
      [.74,-.29],[.79,-.48],[.15,-.19],[.26,-.73],[0,-.83]])],
    creases:[[[0,.59],[0,-.79]],...[-1,1].flatMap(s=>[[[s*.98,-.52],[s*.44,.19],[s*.19,.32]],
      [[s*.49,.5],[s*.44,.19],[s*.15,-.19],[0,-.31],[s*.26,-.73]]])],
    eyes:[[-.083,.43,.042],[.083,.43,.042]],
  },
  thresher:{
    fill:[[[.99,-.09],[.68,.09],[.38,.13],[.09,.48],[.12,.12],[-.37,-.05],
      [-.65,.4],[-.98,.69],[-.64,.19],[-.52,-.1],[-.68,-.41],[-.38,-.19],
      [.01,-.28],[-.14,-.59],[.41,-.29],[.73,-.23]]],
    creases:[[[.94,-.1],[.37,-.08],[-.4,-.12],[-.75,.44]],[[.38,.12],[.12,.12]],
      [[-.12,-.56],[.44,-.1],[.4,-.3]]],
    eyes:[[.7,-.058,.052]],
  },
  oarfish:{
    sections:[
      [[.98,.08],[.72,.32],[.42,.47],[.55,.27],[.39,.18],[.5,-.25],[.65,-.05],[.78,-.08]],
      [[.39,.18],[.35,.32],[.26,.18],[.18,.25],[.08,.06],[-.04,.05],[-.04,-.24],[.19,-.18],[.5,-.25]],
      [[-.04,.05],[-.14,.13],[-.22,.04],[-.36,.2],[-.47,.15],[-.47,-.09],[-.22,-.26],[-.04,-.24]],
      [[-.47,.15],[-.61,.3],[-.7,.21],[-.84,.25],[-1,.07],[-.69,.1],[-.47,-.09]],
    ],
    creases:[[[.96,.08],[.62,.14],[.31,.03],[-.11,-.13],[-.34,-.03],[-.64,.16],[-.97,.08]]],
  },
  kiteRay:{
    sections:[
      [[0,.87],[.21,.51],[.16,.18],[0,-.02],[-.16,.18],[-.21,.51]],
      [[-.21,.51],[-.68,.4],[-.98,-.01],[-.46,.09],[-.16,.18]],
      [[.21,.51],[.68,.4],[.98,-.01],[.46,.09],[.16,.18]],
      [[-.05,.06],[.05,.06],[.23,-.23],[.08,-.56],[.03,-.69],[.2,-.8],[.07,-.99],[-.08,-.81],[-.05,-.58],[.11,-.23]],
    ],
    creases:[[[0,.83],[0,.01]],[[-.96,.01],[-.21,.41],[0,.1],[.21,.41],[.96,.01]]],
  },
  seahorse:{
    scale:.8,
    fill:[[[.83,.4],[.48,.39],[.32,.23],[.41,-.08],[.02,-.44],[.09,-.69],[.4,-.65],[.35,-.49],[.24,-.54],
      [.36,-.38],[.58,-.5],[.47,-.83],[.05,-.92],[-.28,-.67],[-.25,-.33],[-.11,-.17],[-.57,-.28],[-.65,.13],
      [-.36,.34],[-.31,.59],[-.08,.97],[.18,.83],[.42,.61],[.83,.51]]],
    creases:[[[.38,.39],[-.24,.54],[.39,-.08],[-.23,-.28]],[[-.56,-.21],[-.13,.08],[-.6,.11]]],
    eyes:[[.21,.57,.08]],
  },
  hare:{
    fill:[[[.95,.05],[.64,.4],[.54,.94],[.37,.42],[.03,.89],[.21,.29],[-.28,.38],
      [-.63,.25],[-.9,.38],[-.84,.05],[-.71,.03],[-.57,-.39],[-.04,-.39],[-.14,-.23],
      [.3,-.21],[.33,-.39],[.77,-.39],[.6,-.11]]],
    creases:[[[.94,.05],[.4,.04],[.21,.29],[-.13,-.22],[-.59,.23],[-.57,-.39]],[[.41,.04],[.3,-.21]]],
    eyes:[[.61,.17,.064]],
  },
  betta: {
    fill: [[[-.97,.61],[-.65,.68],[-.33,.34],[-.44,.7],[-.18,.78],[.19,.42],[.68,.34],[.96,.06],
      [.71,-.14],[.82,-.61],[.47,-.25],[.17,-.46],[-.04,-.82],[-.39,-.79],[-.72,-.62],[-1,-.23],[-.92,.02]]],
    creases: [[[-.95,.31],[-.04,.1],[-.69,.65]],[[-.72,-.59],[-.04,.1],[-.26,-.76]],
      [[-.95,-.17],[-.04,.1],[.61,.32],[.47,-.18],[-.04,.1]]],
    eyes: [[.7,.1,.071]],
  },
  comet: {
    fill: [symmetric([[0,.78],[.12,.55],[.42,.59],[.92,-.21],[.4,.1],[.1,.08],[.29,-.96],[0,-.26]])],
    creases: [-1,1].flatMap(s=>[[[0,.53],[s*.42,.59],[s*.4,.1]],[[s*.1,.08],[s*.42,.59]],[[0,-.26],[s*.1,.08]]]),
    eyes: [[-.065,.56,.032],[.065,.56,.032]],
  },
  orchid: {
    fill: [symmetric([[0,.44],[.09,.21],[.41,.57],[.96,.52],[.81,.08],[.55,-.1],
      [.68,-.31],[.51,-.78],[.18,-.55],[.065,-.25],[0,-.51]])],
    creases: [-1,1].flatMap(s=>[[[0,.12],[s*.96,.52]],[[0,.12],[s*.55,-.1]],
      [[0,.12],[s*.51,-.78]],[[0,.38],[s*.24,.7]],[[s*.21,.13],[s*.61,.27],[s*.48,.09],[s*.21,.13]]]),
    eyes: [[-.04,.33,.034],[.04,.33,.034]],
  },
  hatchling: {
    fill: [symmetric([[0,.88],[.16,.79],[.15,.52],[.33,.42],[.73,.52],[.98,-.21],
      [.54,.04],[.45,-.26],[.56,-.64],[.27,-.47],[0,-.67]])],
    creases: [[[0,.57],[.4,.24],[.45,-.26],[0,-.54],[-.45,-.26],[-.4,.24],[0,.57]],
      [[0,.32],[.23,0],[0,-.28],[-.23,0],[0,.32]], [[-.4,.24],[-.23,0],[-.45,-.26]],
      [[.4,.24],[.23,0],[.45,-.26]]],
    eyes: [[-.096,.746,.042],[.096,.746,.042]],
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
    eyes: [[-.035,.34,.021],[.035,.34,.021]],
  },
  swallow: {
    fill: [symmetric([[0,.81],[.12,.57],[.16,.29],[.51,.48],[1,-.17],[.64,-.02],
      [.51,-.12],[.13,.01],[.12,-.27],[.4,-.89],[0,-.54]])],
    creases: [-1,1].flatMap(s => [[[0,.06],[s*.51,.48],[s*.64,-.02]],[[0,-.54],[s*.12,-.27],[0,.06]]]),
    eyes: [[-.07,.54,.022],[.07,.54,.022]],
  },
  angelfish: {
    fill: [[[-.91,.41],[-.44,.1],[-.29,.41],[-.52,.94],[.22,.46],[.74,.01],[.3,-.33],
      [-.43,-.93],[-.26,-.35],[-.44,-.08],[-.91,-.43],[-.82,0]]],
    creases: [[[-.44,.1],[.22,.46],[.3,-.33],[-.44,-.08]],[[.22,.46],[-.26,-.35]],
      [[-.91,.41],[-.44,-.08]],[[.3,-.33],[-.12,-.8]]],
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
    g.beginPath(); g.ellipse(x,y,size*.62,size*.43,0,0,2*Math.PI); g.fill();
  }
  g.restore();
}
