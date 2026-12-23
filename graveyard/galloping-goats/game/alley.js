import {
  Group, Mesh, MeshBasicMaterial, MeshStandardMaterial, Path, PlaneGeometry,
  Shape, ShapeGeometry, SphereGeometry, Vector3,
} from '@iwsdk/core';
import { canvasTex } from '../kit.js';
import { clamp, GUTTER, HALF, R, REST, random } from './layout.js';

const crimson = 0xd51d2e, wine = 0x75172a, gold = 0xf7b64e, brass = 0xba6123;
const enamel = [0xf32832, 0x1672ed, 0xffb003];
const light = [0xff9285, 0x75f5ff, 0xfffb94];

function grain(g, w, h, red = false) {
  const rand = random(301);
  const colors = red ? ['#951220','#bc1420','#de2023','#ed392c'] :
    ['#d78a48','#de9550','#e8a95d','#edb365','#e6a058'];
  const boards = red ? 1 : 7;
  for (let j = 0; j < boards; j++) {
    const x = w * j / boards, a = w / boards;
    g.fillStyle = colors[red ? 2 : (j * 3 + 1) % 5];
    g.fillRect(x, 0, a + 1, h);
    const knot = rand() * h, offset = x + a * rand();
    for (let k = 0; k < a * 1.35; k++) {
      const u = x + a * rand();
      g.beginPath();
      g.strokeStyle = rand() < .56 ? '#682713' : '#fffcbf';
      g.globalAlpha = .016 + rand() * .097;
      g.lineWidth = .45 + rand() ** 4 * 5;
      for (let v = 0; v <= 60; v++) {
        const y = v * h / 60;
        const d = Math.hypot(u - offset, (y - knot) * .38);
        const ripple = Math.sin(v * .31 + j) * 2 + 3 * Math.sin(v * .17 + u * .026);
        g.lineTo(u + ripple + (u - offset) * .93 * Math.exp(-d * .038), y);
      }
      g.stroke();
    }
    g.globalAlpha = 1;
    if (j) {
      g.fillStyle = '#82311a88'; g.fillRect(x, 0, 2, h);
      g.fillStyle = '#fff6acaa'; g.fillRect(x + 2, 0, 1.5, h);
    }
  }
}

function varnish(length, holes) {
  return canvasTex(768, Math.min(2048, Math.round(768 * length / (HALF * 2))), (g, w, h) => {
    grain(g, w, h);
    const shade = g.createLinearGradient(0, 0, w, 0);
    for (const [p, c] of [[0,'#561810b0'],[.09,'#7028000d'],[.43,'#fff8c539'],[.9,'#ffeaa611'],[1,'#561310b0']]) shade.addColorStop(p, c);
    g.fillStyle = shade; g.fillRect(0, 0, w, h);
    g.translate(w / 2, h); g.scale(w / (HALF * 2), -h / length);
    const stripe = (x, y, a, b, color) => { g.fillStyle = color; g.fillRect(x, y, a, b); };
    for (const side of [-1, 1]) {
      g.save(); g.scale(side, 1);
      stripe(.217, .01, .003, length, '#853329');
      stripe(.213, .01, .002, length, '#fff3af');
      g.strokeStyle = '#9a4326'; g.lineWidth = .002;
      for (const u of [0, .009]) {
        g.beginPath(); g.moveTo(.2 - u, .06);
        g.bezierCurveTo(.12, .064, .155, .158, .089, .135 + u);
        g.bezierCurveTo(.038, .12 + u, .076, .076, .098, .1);
        g.stroke();
      }
      g.fillStyle = '#913429';
      for (let j = 0; j < 4; j++) {
        g.beginPath(); g.ellipse(.128 + j * .012, .104 + j * .007, .004, .014, -.58, 0, 7); g.fill();
      }
      g.restore();
    }
    // A pair of inlaid chevrons leading out of the starting cup.
    for (let i = 0; i < 2; i++) {
      const s = REST + .063 + i * .022;
      g.beginPath(); g.moveTo(-.031, s); g.lineTo(0, s + .012); g.lineTo(.031, s);
      g.strokeStyle = '#a02822'; g.lineWidth = .01; g.stroke();
      g.strokeStyle = '#fff2bf'; g.lineWidth = .004; g.stroke();
    }
    for (const { x, s, r, kind } of holes) {
      const ao = g.createRadialGradient(x, s, r, x, s, r + .031);
      ao.addColorStop(0, '#491004e6'); ao.addColorStop(1, '#98341300');
      g.fillStyle = ao; g.fillRect(x - r - .032, s - r - .032, 2 * r + .064, 2 * r + .064);
      g.save(); g.translate(x, s - r - .027);
      for (let j = 0; j <= kind; j++) {
        const u = (j - kind / 2) * .022;
        for (const side of [-1, 1]) {
          g.beginPath(); g.ellipse(u + side * .004, 0, .0037, .009, side * .19, 0, 7);
          g.lineWidth = .0025; g.strokeStyle = '#ffefac'; g.stroke();
          g.fillStyle = ['#ac1b21','#104385','#98500d'][kind]; g.fill();
        }
      }
      g.restore();
    }
  });
}

function marbleTexture() {
  return canvasTex(512, 256, (g, w, h) => {
    grain(g, w, h, true);
    for (const side of [-1, 1]) {
      g.fillStyle = '#901125'; g.fillRect(0, h/2 + side*22 - 5, w, 10);
      g.fillStyle = '#ffda7b'; g.fillRect(0, h/2 + side*22 - 3, w, 6);
      g.fillStyle = '#fff8dc'; g.fillRect(0, h/2 + side*22 - 2, w, 2);
    }
    for (let i = 0; i < 6; i++) {
      g.beginPath();
      for (let j = 0; j < 10; j++) {
        const a = j * Math.PI / 5 - Math.PI / 2, r = j % 2 ? 6 : 14;
        g.lineTo(w * (i + .5) / 6 + r*Math.cos(a), h/2 + r*Math.sin(a));
      }
      g.fillStyle = '#ffe392'; g.fill();
    }
  });
}

function trim(batch, root, width, height, glass) {
  const b = batch();
  for (const side of [-1, 1]) {
    b.round(wine, side*width/2, 0, glass+.008, .039, height+.026, .028, .011);
    b.round(crimson, 0, side*height/2, glass+.009, width+.032, .037, .027, .012);
    for (const line of [-.012,.012]) {
      b.box(gold, side*width/2+line, 0, glass+.022, .0026, height-.007, .002);
      b.box(gold, 0, side*height/2+line, glass+.023, width-.006, .0026, .002);
    }
    for (let j=1; j<Math.round(height/.075); j++) {
      b.bud(0xfff4b5, side*width/2, height*(j/Math.round(height/.075)-.5), glass+.022, .007,.007,.005,0,0,0,false);
    }
    for (const up of [-1,1]) {
      b.box(brass, side*width/2, up*height/2, glass+.028, .047,.047,.01,Math.PI/4);
      b.box(gold, side*width/2, up*height/2, glass+.034, .036,.036,.005,Math.PI/4);
      b.bud(0xfff5b4, side*width/2, up*height/2, glass+.04, .011,.011,.009,0,0,0,false);
    }
  }
  b.mesh(root);
}

export function alley(root, size, glass, batch, sim) {
  const { x, y, near, angle, scale, length: L } = size;
  trim(batch, root, size.width, size.height, glass);
  const deck = new Group();
  deck.position.set(x, y, near); deck.rotation.x = angle; deck.scale.setScalar(scale);
  root.add(deck);
  const b = batch();
  const board = new Shape();
  board.moveTo(-HALF, 0); board.lineTo(HALF, 0);
  board.lineTo(HALF, L); board.lineTo(-HALF, L); board.closePath();
  const flashes = [];
  for (const h of sim.holes) {
    const { x, s, r, kind } = h;
    const p = new Path(); p.absarc(x, s, r, 0, Math.PI * 2, true); board.holes.push(p);
    // Revolved well with a rolled brass lip and a dark, tapered lining.
    let last;
    for (const [radius, height, color] of [
      [r+.014, 0, brass], [r+.012,.004,gold], [r+.009,.005,enamel[kind]],
      [r+.003,.005,enamel[kind]], [r,.001,light[kind]], [r,-.007,enamel[kind]],
      [r,-.026,0x431725], [r,-.074,0x190d19], [0,-.075,0x100913],
    ]) {
      let first;
      for (let i=0; i<= 40; i++) {
        const a=i*2*Math.PI/40;
        const id=b.vertex(x+radius*Math.cos(a),height,-s+radius*Math.sin(a),color);
        if (!i) first=id;
        else if (last !== undefined) b.face(last+i-1,id,last+i, last+i-1,id-1,id);
      }
      last=first;
    }
    const glow = batch();
    glow.ring(light[kind],x,.0053,-s,r+.007,.0016,Math.PI/2,false);
    flashes.push(glow.mesh(deck));
  }
  const top = new ShapeGeometry(board, 28);
  const { position, uv } = top.attributes;
  for (let i=0; i<position.count; i++) uv.setXY(i, position.getX(i)/(2*HALF)+.5, position.getY(i)/L);
  const wood = new Mesh(top,new MeshBasicMaterial({ map: varnish(L, sim.holes), toneMapped: false }));
  wood.rotation.x = -Math.PI/2; deck.add(wood);

  b.round(0x461728,.023,-.106,-L/2,.6,.045,L+.045,.012);
  b.box(wine,0,-.043,-L,.485,.07,.014);
  // Underside only: leave the actual bore of every pocket clear.
  b.round(0x451923,0,-.091,-L/2,.47,.015,L,.006);
  b.round(crimson,0,.016,-L-.01,HALF*2,.064,.027,.009);
  b.round(gold,0,.046,-L-.01,HALF*2,.006,.026,.003);
  // Gold leaf and a central lozenge on the sprung end rail.
  for (const side of [-1,1]) {
    b.box(gold,side*.124,.023,-L+.005,.19,.0028,.002);
    b.box(gold,side*.043,.023,-L+.006,.01,.01,.003,Math.PI/4);
  }
  b.box(gold,0,.023,-L+.005,.023,.023,.003,Math.PI/4);
  b.box(wine,0,.023,-L+.007,.016,.016,.002,Math.PI/4);
  b.bud(0xfff1a1,0,.023,-L+.009,.006,.006,.004);
  for (const side of [-1,1]) {
    const u = side*(HALF+.014);
    b.round(wine,u,-.022,-L/2,.036,.133,L+.034,.011);
    b.round(crimson,u,.036,-L/2,.035,.044,L+.04,.011);
    b.box(gold,u-.01*side,.058,-L/2,.003,.002,L+.012);
    b.box(gold,u+.01*side,.058,-L/2,.003,.002,L+.012);
    const count = Math.ceil(L/.075);
    for(let i=0; i<=count; i++) {
      const z = -.013-(L-.026)*i/count;
      b.rod(brass,u,.059,z,.009,.005,1,10);
      b.bud(0xffefad,u,.063,z,.0068,.0068,.0068,0,0,0,false);
      if (i<count) {
        b.rod(gold,u,.059,z-.5*(L-.026)/count,.004,.002,1);
        b.box(0x8f4020,u,.0602,z-.5*(L-.026)/count,.005,.0006,.001,0,0,.56*i);
      }
    }
    for(const z of [-.012,-L+.01]) b.round(gold,u,.01,z,.038,.1,.014,.005);
  }
  // Brass-lined open return trough. The last turn crosses under the right
  // rail and comes out into the starting cup from the player's right.
  b.round(0x63202a,GUTTER,-.032,-L/2,.08,.05,L+.036,.009);
  for(const u of [GUTTER-.018,GUTTER+.018])
    b.rod(gold,u,-.008,-L/2,.004,L,1,8,0,Math.PI/2);
  b.round(crimson,GUTTER+.039,-.016,-L/2,.016,.08,L+.03,.007);
  b.box(gold,GUTTER+.039,.024,-L/2,.005,.001,L);
  b.round(wine,GUTTER,.023,-L+.012,.09,.071,.059,.014);
  b.rod(0x2b1118,GUTTER,.019,-L+.042,.031,.003,1,16,0,Math.PI/2);
  b.ring(brass,GUTTER,.019,-L+.044,.031,.003,0,true,24);
  b.round(0x923021,.027,-.034,.009,.598,.063,.043,.011);
  b.round(crimson,.027,.004,.019,.6,.043,.021,.009);
  b.box(gold,.027,.025,.019,.584,.003,.006);
  b.ring(0xab5624,0,.001,-REST,.037,.006);
  b.ring(gold,0,.004,-REST,.033,.002);
  for(const side of [-1,1]) b.bud(brass,side*.031,.006,-REST+.019,.008,.007,.01);
  b.mesh(deck);

  const sphere = new SphereGeometry(R, 22, 16);
  const paint = new MeshStandardMaterial({ map: marbleTexture(), roughness:.27, metalness:.06 });
  const blob = canvasTex(64,64,(g,w,h)=>{
    const grad=g.createRadialGradient(32,32,0,32,32,32);
    grad.addColorStop(0,'#310d09da'); grad.addColorStop(.45,'#3a100886'); grad.addColorStop(1,'#571c1000');
    g.fillStyle=grad; g.fillRect(0,0,w,h);
  });
  const shadowMat = new MeshBasicMaterial({map:blob,transparent:true,depthWrite:false});
  const disc = new PlaneGeometry(.096,.096);
  const balls = sim.balls.map(() => {
    const ball = new Mesh(sphere,paint), shadow = new Mesh(disc,shadowMat);
    shadow.rotation.x = -Math.PI/2; ball.rotation.z = .53;
    deck.add(ball,shadow);
    return {ball,shadow};
  });
  const axis = new Vector3();
  function draw(t) {
    for (let i=0; i<balls.length; i++) {
      const {ball,shadow}=balls[i], a=sim.balls[i];
      ball.visible = a.mode !== 'store';
      shadow.visible = ball.visible && a.y >= R-.002 && Math.abs(a.x)<HALF && a.s>.032;
      if (!ball.visible) continue;
      if (a.mode === 'roll' || a.mode === 'push' || a.mode === 'return' || a.mode === 'feed') {
        axis.set(-a.s-ball.position.z,0,ball.position.x-a.x);
        const dist=axis.length();
        if (dist>1e-6 && dist<.18) ball.rotateOnWorldAxis(axis.multiplyScalar(1/dist),dist/R);
      }
      ball.position.set(a.x,a.y,-a.s);
      shadow.position.set(a.x,.001,-a.s);
      shadow.scale.setScalar(clamp(1-(a.y-R)*6,.38,1));
    }
    for (let i=0;i<flashes.length;i++) {
      const h=sim.holes[i];
      flashes[i].material.color.setScalar(.89+.11*Math.sin(3*t+i)+h.flash*3);
    }
  }
  return { deck, draw };
}
