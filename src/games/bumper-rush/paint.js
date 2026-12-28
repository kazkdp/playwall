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

// Forward is -Z. A helmeted driver with a wraparound visor, inset tail lights,
// candy paint, brass exhausts and a thick ribbed rubber skirt.
export function kart(parent, color) {
  const p = paint();
  p.ball(color,0,.046,0,.062,.036,.068,16);
  p.drum(INK,0,.072,0,.038,.012,0,.035);
  p.ball(IVORY,0,.092,0,.034,.033,.035,14);
  p.ball(color,0,.094,0,.0348,.032,.022,14);
  p.ball(INK,0,.094,-.02,.033,.019,.019);
  p.ball(INK,0,.09,.032,.024,.012,.006);
  for (const i of [-1,1]) {
    p.ball(IVORY,.011*i,.095,-.036,.004,.007,.003,8);
    p.ball(IVORY,.009*i,.091,.037,.003,.005,.002,8);
    p.ball(GOLD,.032*i,.09,0,.005,.009,.009,8);
    p.ball(INK,i*.029,.052,.057,.015,.011,.008,8);
    p.ball(0xff6c37,i*.029,.053,.062,.011,.006,.005,8,false);
    p.ball(IVORY,i*.029,.052,-.06,.012,.01,.008,8,false);
    p.drum(GOLD,i*.019,.033,.065,.007,.017,PI/2,.008,8);
    p.drum(INK,i*.019,.033,.074,.005,.002,PI/2,.005,8);
  }
  p.box(IVORY,0,.053,.066,.015,.018,.004);
  return p.mesh(parent);
}

export function bumper(parent) {
  const p = paint();
  p.ring(0x14142d,0,.024,0,.058,.019,PI/2,24);
  p.ring(0x98aec7,0,.038,0,.059,.004,PI/2,24);
  for (let i=0;i<8;i++) {
    const a = PI*i/4;
    p.ball(0x515470,.074*Math.sin(a),.025,.074*Math.cos(a),.005,.008,.005,6);
  }
  return p.mesh(parent);
}
