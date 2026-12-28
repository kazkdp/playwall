// Each spread's illustrations are paper cutouts pinned to the book.
// Paint each part once as it lands. During the finale only the corners of
// the cutouts move, without uploading a new full-page texture each frame.
import {
  BufferAttribute, BufferGeometry, CanvasTexture, DoubleSide, DynamicDrawUsage,
  Mesh, MeshBasicMaterial, SRGBColorSpace,
} from '@iwsdk/core';
import { RAINBOW } from '../kit.js';
import { storyAnimals } from './story-animals.js';
import { storyCuts } from './story-cuts.js';

const ink = '#32213b', milk = '#fff9d7';
const hex = c => '#' + c.toString(16).padStart(6, '0');
function smooth(x) {
  const t = Math.max(0,Math.min(1,x));
  return t*t*(3-2*t);
}

// Illustration coordinates are in hundredths of the slot radius, Y down.
// Keep the original paint at the centre of each wash, with translucent
// shadows, scored paper edges and highlights laid over the same pigment.
function paints(g, slot, mode='colored') {
  const blank = mode==='on_page', traceOnly = mode==='out';
  function fill(path, color) {
    if (traceOnly) return;
    g.fillStyle = color;
    g.fill(new Path2D(path));
  }
  function dot(x, y, r, color = ink) {
    if (traceOnly) return;
    g.fillStyle = color;
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI*2);
    g.fill();
  }
  function cut(zone, outline, light, dark, marks) {
    const path = new Path2D(outline);
    g.lineJoin = 'round';
    if (traceOnly) {
      g.setLineDash([7,6]);
      g.strokeStyle = 'rgba(80,48,27,.48)';
      g.lineWidth = 2.8;
      g.stroke(path);
      return;
    }
    const prismatic = slot.sectionColors ? slot.sectionRainbow?.[zone] : slot.rainbow;
    const color = slot.sectionColors?.[zone] ?? slot.colors?.[0];
    if (blank) {
      g.lineWidth = 5;
      g.strokeStyle = '#fff4d7';
      g.stroke(path);
      g.fillStyle = '#f6e9ce';
    } else if (prismatic) {
      // Use a tighter spectrum for a single, independently hit fold.
      const grad = slot.sectionColors
        ? g.createLinearGradient(-96,-72,96,72)
        : g.createLinearGradient(-57,-47,57,47);
      const bands = slot.sectionColors ? 4 : 1;
      for(let j=0;j<bands;j++) {
        RAINBOW.forEach((c,i)=>grad.addColorStop((j+i/(RAINBOW.length-1))/bands,hex(c)));
      }
      g.fillStyle = grad;
    } else g.fillStyle = hex(color);
    g.fill(path);
    g.save();
    g.clip(path);
    if (!blank) {
      const wash = g.createLinearGradient(-32,-80,32,80);
      wash.addColorStop(0,'rgba(255,239,200,.18)');
      wash.addColorStop(.5,'rgba(255,239,200,0)');
      wash.addColorStop(1,'rgba(55,26,55,.16)');
      g.fillStyle = wash;
      g.fill(path);
    }
    if (light) fill(light,'rgba(255,249,229,.36)');
    if (dark) fill(dark,blank ? '#9c755653' : 'rgba(36,11,62,.36)');
    if (marks) fill(marks,'rgba(255,249,218,.71)');
    g.restore();
    g.strokeStyle = blank ? '#705036' : ink;
    g.lineWidth = 2.8;
    g.stroke(path);
  }
  return { cut, fill, dot };
}

// Each part specifies its drawing square, its hinge, and a local pose
// [rotation, dx, dy, width, height]. For every species zero energy is
// both the resting pose on landing and the last frame before the turn.
function turtle(part, { cut, fill, dot }) {
  for (const side of [-1,1]) {
    part([side*57,-4,91], [side*32,-21], (t,e) => [side*.54*e*Math.sin(6*t)], g => {
      g.scale(side,1);
      cut(side<0 ? 1 : 2,'M24 -26 L68 -44 86 -29 94 13 67 -4 33 8Z',
        'M24 -26 L68 -44 84 -31 61 -24Z','M33 8 L61 -24 94 13 67 -4Z',
        'M68 -35 L76 -30 72 -23 65 -27Z M79 -22 L85 -12 78 -15Z');
    });
  }
  part([0,-58,70],[0,-40], (t,e) => [e*.2*Math.sin(4*t),0,-10*e], () => {
    cut(0,'M-12 -33 L-19 -65 -10 -83 8 -85 19 -66 12 -33Z',
      'M-19 -65 L-10 -83 8 -85 0 -71Z','M0 -71 L19 -66 12 -33 -12 -33Z');
    dot(-11,-66,3.3); dot(11,-66,3.3);
  });
  part([0,12,156],[0,0],null, () => {
    cut(3,'M-28 32 L-54 63 -25 57 0 77 25 57 54 63 28 32Z',null,'M-54 63 L0 37 54 63 0 77Z');
    cut(3,'M-30 -45 L0 -56 30 -45 49 -12 42 28 19 56 -19 56 -42 28 -49 -12Z',
      'M-49 -12 L0 -56 49 -12 0 0Z','M-49 -12 L0 0 49 -12 19 56 -19 56Z');
    // Scutes surround a central jewel. The seams follow the shell.
    for (let i=0;i<6;i++) {
      const a = i*Math.PI/3;
      const point = (r,d) => [Math.round(r*Math.sin(a+d)),Math.round(-r*1.15*Math.cos(a+d))].join(' ');
      const corners = [point(23,-.49),point(40,-.47),point(44,0),point(40,.47),point(23,.49)];
      fill('M'+corners.join('L')+'Z', i%2 ? '#2813487d' : '#ffffe99c');
      fill('M'+corners[0]+'L'+corners[2]+'L'+corners[4]+'Z','#321a5359');
    }
    cut(3,'M0 -25 L20 -12 20 12 0 25 -20 12 -20 -12Z',
      'M-20 -12 L0 -25 20 -12 0 0Z','M0 0 L20 -12 20 12 0 25Z');
  });
  part([0,0,42],[0,0], (t,e) => {
    const flash = e*Math.pow(Math.sin(4*t),4);
    return [.5*flash,0,0,1+flash,1+flash];
  }, () => {
    fill('M0 -15 L4 -4 13 0 4 4 0 15 -4 4 -13 0 -4 -4Z', milk);
  });
}

function fish(part, { cut, dot }) {
  part([-65,3,104],[-39,0], (t,e) => [.32*e*Math.sin(t*10),0,0,1-.25*e*(1-Math.cos(t*10))], () => {
    cut(0,'M-32 0 L-91 -42 -79 0 -91 42Z','M-32 0 L-91 -42 -79 0Z','M-32 0 L-79 0 -91 42Z');
  });
  part([0,0,198],[0,0],null, () => {
    cut(0,'M-48 0 L-25 -34 -49 -89 21 -45 81 0 22 38 -43 89 -17 32Z',
      'M-49 -89 L21 -45 81 0 -10 -14Z M-43 89 L22 38 -17 32Z',
      'M-48 0 L-25 -34 -10 -14 22 38 -17 32Z M-49 -89 L-29 -9 4 0Z M-6 -68 L14 42 36 33 12 -57Z',
      'M-16 -69 L-2 -42 6 53 -4 61 -9 -36Z');
    dot(47,-7,4.8); dot(48,-9,1.6,milk);
  });
  part([-6,11,70],[16,0], (t,e) => [.38*e*Math.sin(10*t-.9)], () => {
    cut(0,'M17 -5 L-36 9 -25 28 7 13Z','M17 -5 L-36 9 -25 28Z');
  });
}

function crane(part, { cut, dot }) {
  const wing = () => {
    cut(0,'M-19 3 L-57 -61 -8 -79 16 -44 15 -10Z',
      'M-19 3 L-57 -61 -8 -79Z','M-19 3 L-8 -79 4 -60Z M-19 3 L16 -44 15 -10Z',
      'M-55 -62 L-8 -79 -4 -73Z');
  };
  part([-11,-36,104],[0,0], (t,e) => [.35+e*.27*Math.sin(7*t-.5),0,0,1,.92-e*.8*(.5+.5*Math.sin(7*t-.5))], wing);
  part([0,-8,208],[0,0],null, () => {
    cut(0,'M-93 -30 L-27 -3 13 -16 49 -66 67 -61 96 -38 63 -46 28 17 -6 33 -33 16Z',
      'M-93 -30 L-27 -3 13 -16 49 -66 63 -46 4 6Z',
      'M-93 -30 L4 6 -6 33 -33 16Z M49 -66 L96 -38 63 -46Z');
    dot(58,-55,3.2);
  });
  part([-19,-36,95],[-5,0], (t,e) => [-.2+e*.31*Math.sin(7*t),0,0,1,1-e*1.39*(.5+.5*Math.sin(7*t))], wing);
}

function fox(part, { cut, dot }) {
  part([-55,-15,106],[-27,9], (t,e) => [.41*e*Math.sin(10*t)], () => {
    cut(0,'M-23 8 L-57 -8 -92 -59 -91 -4 -66 23 -34 28Z',
      'M-23 8 L-92 -59 -76 2Z','M-91 -4 L-23 8 -34 28 -66 23Z',
      'M-92 -59 L-55 -18 -72 -23 -68 -8 -92 -14Z');
  });
  part([0,26,129],[0,0],null, () => {
    cut(0,'M-45 9 L-25 -11 30 -18 52 7 31 61 15 61 16 28 -18 28 -35 61 -50 61 -36 28Z',
      'M-45 9 L30 -18 16 28Z','M-45 9 L16 28 -18 28 -35 61 -50 61Z',
      'M12 -15 L52 7 26 32Z');
  });
  part([44,-27,113],[27,-6], (t,e) => [.31*e*Math.sin(t*4)], () => {
    cut(0,'M0 -69 L32 -48 55 -51 77 -77 75 -28 93 -8 55 4 30 -3 4 3 12 -33Z',
      'M0 -69 L32 -48 55 -51 93 -8 45 -24Z',
      'M9 -56 L24 -39 15 -29Z M57 -39 L71 -64 69 -32Z',
      'M4 3 L36 -27 49 -13 93 -8 55 4 30 -3Z');
    dot(51,-25,4); dot(89,-8,4.6);
  });
}

function rex(part, { cut, dot }) {
  for (const side of [-1,1]) {
    part([side*22,42,82],[side*19,13], (t,e) => [side*.34*e*Math.sin(t*8),0,-13*e*Math.max(0,side*Math.cos(8*t))], g => {
      g.translate(side*19,0);
      cut(side<0 ? 2 : 3,'M-14 11 L11 7 18 28 5 53 21 60 25 73 -14 73 -12 48 -23 30Z',
        'M-14 11 L18 28 5 53Z','M-23 30 L5 53 -14 73Z');
    });
  }
  part([-35,1,145],[-3,0], (t,e) => [.21*e*Math.sin(8*t-.8)], () => {
    cut(1,'M-95 -12 L-58 1 -12 -25 26 -27 6 16 -40 20Z',
      'M-95 -12 L-58 1 -12 -25 26 -27 -15 -5Z','M-95 -12 L6 16 -40 20Z');
  });
  part([12,-7,119],[0,0],null, () => {
    cut(1,'M-40 5 L-23 -24 30 -55 49 -29 30 -5 54 -1 51 11 25 5 10 31 -21 24Z',
      'M-40 5 L30 -55 9 -11Z','M-40 5 L9 -11 10 31 -21 24Z',
      'M-28 -15 L-16 -6 -17 -26Z M-11 -31 L1 -19 4 -41Z');
  });
  part([57,-46,88],[31,-42], (t,e) => [.38*e*Math.max(0,Math.sin(5*t))], () => {
    cut(0,'M24 -51 L90 -41 79 -26 38 -27Z',null,'M24 -51 L90 -41 79 -26Z');
  });
  part([55,-48,98],[30,-38], (t,e) => [-.16*e*Math.max(0,Math.sin(5*t))], () => {
    cut(0,'M13 -43 L34 -76 74 -71 94 -55 92 -37 48 -45 32 -31Z',
      'M13 -43 L34 -76 74 -71 94 -55 44 -62Z','M13 -43 L44 -62 48 -45 32 -31Z');
    dot(51,-55,4.3); dot(83,-51,2.5);
  });
}

function whale(part, { cut, dot, fill }) {
  part([-63,7,79],[-38,7], (t,e) => [.51*e*Math.sin(t*6-.8)], () => {
    cut(3,'M-32 3 L-61 4 -88 -24 -86 7 -96 34 -61 16 -34 16Z',
      'M-88 -24 L-61 4 -32 3 -86 7Z','M-86 7 L-61 16 -96 34Z');
  });
  part([-21,0,93],[-1,0], (t,e) => [.14*e*Math.sin(6*t)], () => {
    cut(2,'M-58 7 L-30 -12 -24 -27 -14 -18 14 -29 10 27 -52 16Z',
      'M-58 7 L-14 -18 14 -29 4 -5Z','M-58 7 L4 -5 10 27 -52 16Z');
  });
  part([22,1,86],[0,0],null, () => {
    cut(1,'M-10 -18 L24 -34 53 -35 47 31 9 27 -7 17Z',
      'M-10 -18 L24 -34 53 -35 19 -8Z','M-10 -18 L19 -8 9 27 -7 17Z');
  });
  part([64,0,90],[0,0],null, () => {
    cut(0,'M34 -35 L69 -33 91 -20 96 4 84 23 60 31 34 29 26 5Z',
      'M34 -35 L69 -33 91 -20 96 4 53 -12Z','M26 5 L67 14 96 4 84 23 60 31 34 29Z',
      'M36 11 L41 27 45 29Z M46 13 L49 31 54 31Z M57 16 L61 31 65 30Z');
    dot(52,1,3.2); dot(53,0,1,milk);
  });
  part([0,28,79],[21,10], (t,e) => [.48*e*Math.sin(6*t+1)], () => {
    cut(1,'M25 6 L11 30 -28 49 -10 18Z','M25 6 L-10 18 -28 49Z');
  });
  // A fan of little drops cut from the same sheet as the whale's head.
  part([40,-55,72],[40,-34], (t,e) => {
    const jet = e*Math.max(0,Math.sin(3.7*t-1));
    return [0,0,0,jet,jet];
  }, () => {
    cut(0,'M40 -37 Q33 -62 14 -59 Q25 -78 40 -49 Q46 -78 67 -65 Q49 -64 40 -37Z',
      'M12 -72 L63 -73 44 -56Z');
    fill('M39 -85 Q30 -73 39 -73 Q48 -73 39 -85 M12 -56 Q5 -47 12 -47 Q19 -47 12 -56 M67 -60 Q60 -51 67 -51 Q74 -51 67 -60', milk);
  });
}

export const illustrations = { ...storyCuts, ...storyAnimals, turtle, whale, crane, angelfish: fish, hatchling: turtle, fox, trex: rex };
const rest = [0];
const corners = [[-1,-1],[-1,1],[1,1],[1,-1]];

// Use exactly the same drawing and resting hinges for the opening, the peel,
// the empty pencil trace and the final painted cutout.
function facingOf(slot) {
  // Keep the ray's left and right wing pigments on their original sides.
  return slot.x > 0 && !['kiteRay','phoenix','owl','turtle','trex'].includes(slot.kind) ? -1 : 1;
}

function stamp(slot, mode) {
  const card = document.createElement('canvas');
  card.width = card.height = 240;
  const ctx = card.getContext('2d');
  ctx.translate(120,120);
  ctx.scale(facingOf(slot),1);
  illustrations[slot.kind]((box,[x,y],motion,paint)=>{
    const [a,dx=0,dy=0,sx=1,sy=1] = motion ? motion(0,0) : rest;
    ctx.save();
    ctx.translate(x+dx,y+dy);
    ctx.rotate(a);
    ctx.scale(sx,sy);
    ctx.translate(-x,-y);
    paint(ctx);
    ctx.restore();
  }, paints(ctx,slot,mode));
  return card;
}

// Allocate one square per moving part. Count them from the actual spread so
// the last illustrations never fall off the bottom of the shared texture.
export function storyPartCount(slots) {
  let count = 0;
  for (const {kind} of slots) illustrations[kind](()=>count++,{});
  return count;
}

export function createLivingPage(group,slots) {
  const capacity = storyPartCount(slots);
  const grid = Math.ceil(Math.sqrt(capacity));
  // Keep even the largest spread within one 2048² texture. Leave a
  // transparent gutter around each hinged piece for mip filtering.
  const cell = Math.min(288, Math.floor(2048/grid));
  const inner = cell-24;
  const cards = new Map();
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = grid*cell;
  const g = canvas.getContext('2d');
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  texture.anisotropy = 4;
  const geometry = new BufferGeometry();
  const position = new BufferAttribute(new Float32Array(capacity*12),3).setUsage(DynamicDrawUsage);
  const uv = new BufferAttribute(new Float32Array(capacity*8),2);
  const indices = [];
  for (let i=0; i<capacity; i++) {
    const v = i*4;
    indices.push(v,v+1,v+2,v,v+2,v+3);
    for (const [k,[x,y]] of corners.entries()) {
      uv.setXY(v+k, (i%grid+.5+x*.49)/grid, 1-(Math.floor(i/grid)+.5+y*.49)/grid);
    }
  }
  geometry.setIndex(indices);
  geometry.setAttribute('position',position);
  geometry.setAttribute('uv',uv);
  geometry.setDrawRange(0,0);
  const material = new MeshBasicMaterial({
    map: texture, transparent: true, side: DoubleSide, depthWrite: false, toneMapped: false,
  });
  material.forceSinglePass = true;
  const sheet = new Mesh(geometry,material);
  sheet.name = 'Living storybook';
  sheet.position.z = .003;
  sheet.visible = false;
  sheet.frustumCulled = false;
  group.add(sheet);
  const actors = new Map();
  let count = 0, elapsed = 0;

  function add(slot) {
    if (actors.has(slot)) return;
    const pieces = [];
    function part([x,y,width], [hx,hy], motion, paint) {
      const i = count++;
      const px = i%grid*cell, py = Math.floor(i/grid)*cell;
      g.save();
      g.beginPath();
      g.rect(px+8,py+8,cell-16,cell-16);
      g.clip();
      g.translate(px+cell/2,py+cell/2);
      g.scale(inner/width,inner/width);
      g.translate(-x,-y);
      paint(g);
      g.restore();
      pieces.push({ i,x,y,hx,hy,half:width*cell*.49/inner,motion });
    }
    illustrations[slot.kind](part,paints(g,slot));
    actors.set(slot,pieces);
    geometry.setDrawRange(0,count*6);
  }

  // Bake new parts on landing, but only upload the texture once, at the
  // start of the finale. The regular page redraw uses cached flat stamps.
  function draw(ctx,slot,x,y,r,mode,complete=false) {
    if (mode==='colored') {
      add(slot);
      if (complete) return;
    }
    let card = cards.get(slot);
    if (card?.mode!==mode) {
      card = {mode, canvas:stamp(slot,mode)};
      cards.set(slot,card);
    }
    ctx.save();
    ctx.translate(x,y);
    ctx.rotate(slot.rot);
    if (mode==='on_page') {
      ctx.shadowColor='rgba(46,22,13,.42)';
      ctx.shadowBlur=r*.095;
      ctx.shadowOffsetY=r*.055;
    }
    ctx.drawImage(card.canvas,-1.2*r,-1.2*r,2.4*r,2.4*r);
    ctx.restore();
  }

  function pose(slot,pieces,t,e) {
    const swim = e*Math.sin(6*t);
    let roll = 0, lift = 0, glide = 0;
    switch (slot.kind) {
      case 'whale': roll = .13*swim; lift = -9*e*Math.sin(3.7*t-1); break;
      case 'turtle': case 'hatchling': roll = .23*swim; lift = -12*e; break;
      case 'hammerhead': roll = .15*swim; glide = 8*swim; lift = -10*e; break;
      case 'koi': case 'angelfish': case 'sailfish': case 'goldfish': case 'betta': case 'thresher':
        roll = .13*swim; glide = 13*e*Math.sin(3.5*t); lift=6*swim; break;
      case 'dragon': case 'oarfish': lift = 7*swim; break;
      case 'jellyfish': case 'squid': lift = -15*e*Math.sin(6*t); roll=.08*swim; break;
      case 'hummingbird': case 'dragonfly': lift = 7*swim; glide = 12*e*Math.sin(7*t); break;
      case 'manta': case 'kiteRay': lift = 9*swim; roll = .17*e*Math.sin(4*t); break;
      case 'crane': lift = -13*e*Math.cos(7*t); glide = 11*e*Math.sin(3*t); break;
      case 'wolf': case 'wolfPup': case 'fox': lift = -20*e*Math.max(0,Math.sin(5*t)); roll = -.11*swim; break;
      case 'trex': lift = -8*e*Math.abs(Math.cos(8*t)); roll = .09*swim; break;
      default: lift = 8*swim; roll = .16*e*Math.sin(3.5*t);
    }
    // Let the two halves of the illustration face each other.
    const facing = facingOf(slot);
    const angle = slot.rot+roll*facing;
    const c = Math.cos(angle)*slot.r/100, s = Math.sin(angle)*slot.r/100;
    for (const p of pieces) {
      const [a,dx=0,dy=0,sx=1,sy=1] = p.motion ? p.motion(t,e) : rest;
      const ca = Math.cos(a), sa = Math.sin(a);
      for (let k=0;k<4;k++) {
        const x = (p.x+corners[k][0]*p.half-p.hx)*sx;
        const y = (p.y+corners[k][1]*p.half-p.hy)*sy;
        const u = p.hx+dx+glide+x*ca-y*sa, v = p.hy+dy+lift+x*sa+y*ca;
        position.setXYZ(p.i*4+k,slot.x+facing*u*c-v*s,slot.y-facing*u*s-v*c,0);
      }
    }
  }

  function update(dt,turning) {
    // Stagger the drawings, then settle before the existing 2.6s turn.
    if (elapsed >= 2.55) return;
    if (!sheet.visible) {
      cards.clear();
      sheet.visible = true;
    }
    elapsed = turning ? 2.55 : elapsed+dt;
    for (const [slot,pieces] of actors) {
      // A wave starts at the gutter and moves out across both pages.
      const t = elapsed - (slot.storyDelay ?? 0);
      pose(slot,pieces,t,smooth(t/.28)*smooth((2.5-elapsed)/.35));
    }
    position.needsUpdate = true;
  }

  function dispose() {
    sheet.removeFromParent();
    material.dispose();
    geometry.dispose();
    texture.dispose();
    actors.clear();
    cards.clear();
  }
  return { draw, update, dispose };
}
