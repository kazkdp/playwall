// Bake toy shading into one indexed, vertex-coloured mesh per moving part.
// No scene lights or runtime geometry changes. Also used by the board miniature.
import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry,
} from 'three';

export const RED = 0xf32942, INK = 0x211635, IVORY = 0xfff3ce, GOLD = 0xffb22e;
export const PALETTE = [RED, 0x208bff, 0xffca18, 0x19db8e, 0xae59ff, 0xff7735];
export const PI = Math.PI;

export function paint() {
  const points = [], colors = [], indices = [], c = new Color();
  function add(g, color, x, y, z, lit = true) {
    const base = points.length / 3, p = g.attributes.position, n = g.attributes.normal;
    c.setHex(color);
    for (let i = 0; i < p.count; i++) {
      points.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z);
      const key = -.44 * n.getX(i) + .74 * n.getY(i) + .51 * n.getZ(i);
      const k = lit ? .57 + .55 * Math.max(0, key) + .13 * n.getY(i) : 1;
      const glint = lit ? .25 * Math.pow(Math.max(0, key), 20) : 0;
      colors.push(c.r * k + glint, c.g * k + glint, c.b * k + glint);
    }
    const idx = g.index;
    for (let i = 0; i < (idx ? idx.count : p.count); i++) indices.push(base + (idx ? idx.getX(i) : i));
    g.dispose();
  }
  function box(color, x, y, z, w, h, d, angle = 0, lit = true) {
    add(new BoxGeometry(w, h, d).rotateZ(angle), color, x, y, z, lit);
  }
  function ball(color, x, y, z, w, h = w, d = w, sides = 10, lit = true) {
    add(new SphereGeometry(1, sides, Math.max(3, sides / 2)).scale(w, h, d), color, x, y, z, lit);
  }
  function drum(color, x, y, z, r, length, tilt = 0, top = r, sides = 16) {
    add(new CylinderGeometry(top, r, length, sides).rotateX(tilt), color, x, y, z);
  }
  function ring(color, x, y, z, r, tube, tilt = 0, sides = 24) {
    add(new TorusGeometry(r, tube, 7, sides).rotateX(tilt), color, x, y, z);
  }
  function mesh(parent) {
    const g = new BufferGeometry();
    g.setAttribute('position', new Float32BufferAttribute(points, 3));
    g.setAttribute('color', new Float32BufferAttribute(colors, 3));
    g.setIndex(indices);
    const m = new Mesh(g, new MeshBasicMaterial({ vertexColors: true, toneMapped: false }));
    parent?.add(m);
    return m;
  }
  return { add, box, ball, drum, ring, mesh };
}

// A pressed-metal shell described in millimetres, with rolled edges. Each
// section gives height, half-width, half-length and longitudinal offset.
// The exponent rounds the corners without losing the flat rear light panel.
function coachwork(sections, exponent=.62) {
  const xyz=[], faces=[], n=32;
  const curve=v=>Math.sign(v)*Math.pow(Math.abs(v),exponent);
  for (const [y,w,d,z=0] of sections) {
    const start=xyz.length/3;
    for (let j=0;j<n;j++) {
      const a=2*PI*j/n;
      xyz.push(w*curve(Math.sin(a))*.001,y*.001,(z+d*curve(Math.cos(a)))*.001);
      if (start) {
        const i=start+j, k=start+(j+1)%n;
        faces.push(i-n,k-n,i, k-n,k,i);
      }
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(xyz,3));
  g.setIndex(faces);
  g.computeVertexNormals();
  return g;
}

const CHROME=0xbcdce4, JET=0x12152b;
export function bumper(parent) {
  const p=paint();
  p.add(coachwork([[3,0,0],[3,66,76],[7,77,85],[16,80,88],[24,78,86],
    [28,73,82],[28,0,0]]),0x202237,0,0,0);
  p.add(coachwork([[11,79,87],[13,81,89],[16,81,89],[17,80,88]]),0x0c1022,0,0,0);
  p.add(coachwork([[25,77,85],[29,76,84],[31,71,78]]),CHROME,0,0,0);
  for (const sign of [-1,1]) for (let j=-3;j<=3;j++) {
    p.box(0x393d54,sign*.079,.016,j*.014,.003,.016,.005,.08*sign);
  }
  return p.mesh(parent);
}

// Race numbers stay legible from behind without six text textures.
export function plate(p,i) {
  p.box(IVORY,0,.048,.076,.027,.022,.004);
  if (!i) {
    p.box(JET,0,.048,.0785,.004,.017,.001);
    p.box(JET,-.003,.054,.0785,.008,.003,.001,.54);
    p.box(JET,0,.041,.0785,.011,.003,.001);
    return;
  }
  const segments=['bc','abdeg','abcdg','bcfg','acdfg','acdefg'][i];
  for (const [j,[x,y]] of [[0,7],[5,3.5],[5,-3.5],[0,-7],[-5,-3.5],[-5,3.5],[0,0]].entries()) {
    if (!segments.includes('abcdefg'[j])) continue;
    p.box(JET,x*.001,.048+y*.001,.0785,x?.003:.011,x?.008:.003,.001);
  }
}

export function kart(parent,color,animated=false) {
  const i=PALETTE.indexOf(color), p=paint();
  const trim=i===0 ? GOLD : IVORY;
  const fin=[0,.005,.001,.009,.004,-.003][i];
  p.add(coachwork([[24,67,74],[33,72,79],[46,71,77],[57,65,72],
    [64,54,59,-3],[66,42,44,-5],[65,0,0]]),color,0,0,0);
  p.add(coachwork([[35,72,79],[38,73,80],[40,72,79]]),trim,0,0,0);
  // Deep bucket seat, coaming and a raked miniature windscreen.
  p.add(coachwork([[60,43,47,-6],[68,44,43,-6],[70,40,40,-6],[70,0,0]],.85),JET,0,0,0);
  p.ball(0x3b4462,0,.071,.025,.039,.017,.012,12);
  p.ball(0x25496e,0,.069,-.043,.042,.018,.012,12);
  p.ball(0x8df6ff,-.012,.078,-.052,.019,.002,.003,8,false);
  p.box(JET,0,.047,.073,.101,.021,.009);
  if (!animated) plate(p,i);
  for (const k of [-1,1]) {
    // Bullet fenders rising into tail fins, twin lamps and hot exhausts.
    const x=k*.054;
    p.ball(color,x,.056,-.001,.016,.019,.069,12);
    p.ball(color,x,.065,.046,.013,.022+fin,.032,12);
    p.ball(trim,x,.078+fin,.05,.005,.009,.031,10);
    p.ball(CHROME,x,.053,.072,.015,.016,.009,10);
    p.ball(JET,x,.053,.077,.012,.013,.007,10);
    p.ball(0xf41431,x,.053,.08,.010,.011,.007,10,false);
    p.ball(0xffbf6b,x,.055,.085,.007,.005,.003,8,false);
    p.ball(0xffffff,x-.003,.058,.087,.0025,.002,.001,6,false);
    p.drum(CHROME,k*.029,.047,.078,.010,.011,PI/2,.011,10);
    p.drum(JET,k*.029,.047,.084,.0075,.003,PI/2,.0075,10);
    p.ring(0x57eaff,k*.029,.047,.086,.005,.0014,0,10);
    p.ball(CHROME,k*.047,.051,-.069,.014,.014,.009);
    p.ball(0xfff6ac,k*.047,.051,-.074,.011,.011,.009,10,false);
    p.ball(IVORY,k*.011,.061,-.061,.005,.004,.015);
    p.ball(0xfff2cd,k*.022,.062,.058,.006,.002,.013);
    if (!animated) p.ball(trim,k*.033,.079,-.027,.009,.01,.012,8);
  }
  p.mesh(parent);

  // Separate neck pivot so the driver's head lags the chassis on contact.
  const h=paint(), shell=i===0 ? IVORY : color;
  const stripe=i===0 ? RED : i===2 ? JET : IVORY;
  h.ball(JET,0,.005,0,.024,.013,.021,12);
  h.ball(shell,0,.029,0,.035,.034,.034,20);
  // A coloured longitudinal stripe follows the curved helmet surface.
  for (const k of i%2 ? [-1,1] : [0]) {
    const a=k*.23;
    h.add(new SphereGeometry(.0346,20,3,0,PI*2,PI/2+a-.13,.26)
      .rotateZ(PI/2).scale(1,.99,.99),stripe,0,.029,0);
  }
  h.ball(JET,0,.028,-.019,.035,.018,.021,14);
  h.ball(0x477ab0,-.008,.036,-.036,.017,.003,.002,10,false);
  h.ball(0xfff7ed,-.018,.051,.017,.007,.003,.004,8,false);
  for (const k of [-1,1]) {
    h.ball(JET,k*.033,.026,0,.006,.012,.012,10);
    h.ball(trim,k*.037,.026,0,.004,.008,.008,8);
  }
  // A ridged crest, goggles, twin pips, a star or a fin identify each helmet.
  if(i===0) h.box(GOLD,0,.061,.004,.008,.007,.038);
  if(i===1) h.box(IVORY,0,.057,.018,.054,.005,.012);
  if(i===2) for(const side of [-1,1]) h.ring(GOLD,side*.014,.028,-.037,.012,.002,0,10);
  if(i===3) for(const side of [-1,1]) h.ball(IVORY,side*.018,.059,0,.009);
  if(i===4) for(let j=0;j<3;j++) h.box(GOLD,0,.032,.034,.005,.023,.003,j*PI/3);
  if(i===5) h.box(JET,0,.06,.002,.005,.014,.042);
  const driver=h.mesh(parent);
  driver.position.set(0,.071,-.005);
  return driver;
}
