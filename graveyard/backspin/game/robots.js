import { SphereGeometry, Shape, Path } from '@iwsdk/core';
import { enamel, parts, pool, gold, brass, gilt, iron, night, blue, ivory, leather, red, pi } from './metal.js';
import { mix, smooth } from './flight.js';

function cuirass() {
  const p = parts();
  p.oval(night,.43, 0,-2,0, 63,69,55,20);
  p.tube(brass,.9, 0,-30,0, 60,55,19,0,0,0,20);
  p.tube(ivory,.22, 0,-30,0, 60.5,57,13,0,0,0,20);
  for (let i=0; i<12; i++) {
    const t = i*pi/6;
    p.oval(gold,.95, 59*Math.sin(t),-30,59*Math.cos(t), 2.8,2.8,2.8,6);
  }
  // Recessed face, rolled helmet brim, crown cap and finial.
  p.oval(0x171324,.28, 0,42,3, 52,39,52,20);
  p.ring(gold,.88, 0,26,1, 53,3,pi/2,0,0,20);
  p.add(new SphereGeometry(58,22,7,0,pi*2,0,1.46).scale(1,.79,1),ivory,.35,0,51,0);
  p.tube(gold,.9, 0,55,0, 58,61,5,0,0,0,22);
  p.add(new SphereGeometry(59,18,5,0,pi*2,0,.69).scale(1,.79,1),night,.56,0,52,0);
  p.ring(gilt,.86, 0,88,0, 36,2,pi/2);
  p.tube(gold,.92, 0,101,0, 4,8,11);
  p.oval(gold,1, 0,109,0, 7,6,7,10);
  p.tube(brass,.86, 0,67,54, 9,9,5,pi/2);
  p.box(gilt,.8, 0,67,57, 8,8,2,0,0,pi/4);
  for (const d of [-1,1]) {
    p.tube(brass,.88, d*51,48,0, 15,16,11,0,0,pi/2);
    p.tube(gilt,.84, d*58,48,0, 8,10,4,0,0,pi/2);
    p.oval(gold,.72, d*55,4,8, 16,17,17,10);
    p.tube(ivory,.18, d*54,-4,29, 13,15,39,pi*.39,-d*.22,0,10);
    p.oval(iron,.46, d*47,-10,51, 11,12,13,10);
    for (let i=0; i<3; i++) p.tube(brass,.6, d*42,67+i*4,31-i, 1,1,11,pi/2,d*.86);
  }
  return p.finish();
}

function foot() {
  const p = parts();
  p.tube(iron,.58,0,-6,0, 8,9,28);
  p.tube(gold,.95,0,-16,0, 13,14,7);
  p.tube(ivory,.32,0,-25,0, 12,11,13);
  p.oval(leather,.43,0,-37,5, 15,10,21);
  p.oval(brass,.8,0,-42,6, 14,6,21);
  return p.finish();
}

function eyes() {
  const p = parts();
  for (const d of [-1,1]) {
    p.oval(0xff870b,-1, d*15,42,54, 6.2,11.6,3.8);
    p.oval(0xffed95,-1, d*15,43,56, 3.6,9,3);
  }
  return p.finish();
}

function key() {
  const p = parts(), bow = new Shape();
  bow.moveTo(-10,0);
  bow.bezierCurveTo(-41,58,41,58,10,0);
  bow.bezierCurveTo(41,-58,-41,-58,-10,0);
  for (const d of [-1,1]) {
    const hole = new Path();
    hole.absellipse(0,d*23,8.3,10.2,0,2*pi,true);
    bow.holes.push(hole);
  }
  p.relief(bow,red,.39,-5,10,2.2);
  p.oval(0xff3422,.32,0,0,0, 15,16,8);
  p.tube(brass,.9,0,0,1, 5,5,19,pi/2);
  p.tube(gold,.93,0,0,26, 6,8,42,pi/2);
  p.tube(brass,.76,0,0,46, 14,12,13,pi/2);
  return p.finish();
}

function shield() {
  const p = parts();
  function plate(s) {
    const q = new Shape();
    q.moveTo(0,69*s); q.lineTo(59*s,50*s);
    q.bezierCurveTo(61*s,-4*s,51*s,-48*s,0,-72*s);
    q.bezierCurveTo(-51*s,-48*s,-61*s,-4*s,-59*s,50*s);
    q.closePath();
    return q;
  }
  p.relief(plate(1),brass,.73,-7,10,2.5);
  p.relief(plate(.976),gilt,.78,3,2,1.3);
  p.relief(plate(.88),blue,.4,5,2,1);
  // Inlaid fleur-de-lis across the convex blue field.
  const lily = new Shape();
  lily.moveTo(0,-43); lily.quadraticCurveTo(-1,14,-10,29);
  lily.lineTo(0,52); lily.lineTo(10,29); lily.quadraticCurveTo(1,14,0,-43);
  p.relief(lily,gilt,.66,7,1,.6);
  for (const d of [-1,1]) {
    const wing = new Shape();
    wing.moveTo(0,-24);
    wing.bezierCurveTo(7*d,17,30*d,36,38*d,9);
    wing.bezierCurveTo(28*d,16,10*d,4,0,-24);
    p.relief(wing,gilt,.62,7,1,.5);
    const leaf = new Shape();
    leaf.moveTo(0,-23);
    leaf.bezierCurveTo(16*d,-4,32*d,-12,25*d,-24);
    leaf.quadraticCurveTo(19*d,-16,0,-23);
    p.relief(leaf,gilt,.72,7,1,.6);
    for (const [x,y] of [[53,46],[50,0],[33,-38]]) p.oval(gold,.99,x*d,y,6,3.1,3.1,3.1,8);
  }
  p.box(gold,.7,0,-22,9,12,12,3,0,0,pi/4);
  const g = p.finish(), a = g.attributes.position;
  for (let i=0; i<a.count; i++) a.setZ(i,a.getZ(i)+10-.0029*a.getX(i)**2);
  g.computeVertexNormals();
  return g;
}

function regalia() {
  const p = parts();
  for (const d of [-1,1]) {
    p.tube(brass,.96, d*65,21,-52, 9,10,87,0,0,pi/2);
    p.tube(night,.55, d*84,9,-16, 33,26,46);
    p.tube(gold,.95, d*84,30,-16, 37,33,10);
    p.tube(ivory,.37, d*84,16,-16, 34,31,18);
    for (let i=0; i<3; i++) {
      p.oval(gilt,.88, d*(119-i*5),33-i*17,-11, 33-i*5,7,8,10,0,0,d*.52);
    }
  }
  p.tube(brass,.78,0,81,-48,8,12,96);
  p.ring(gold,.8,0,123,-73,25,3);
  return p.finish();
}

export function automatons(group) {
  const material = enamel();
  const body = pool(group,cuirass(),material,4,'Clockwork cuirass');
  const shoes = pool(group,foot(),material,8,'Boots');
  const face = pool(group,eyes(),material,4,'Lantern eyes');
  const buckler = pool(group,shield(),material,4,'Blue enamel');
  const winders = pool(group,key(),material,4,'Wind-up keys');
  const wings = pool(group,regalia(),material,1,'Admiral');
  const all = [body, shoes, face, buckler, winders, wings];
  return {
    update(wave, dt) {
      const t = wave.age;
      for (const item of all) item.reset();
      for (const b of wave.bots) {
        const { body: c, enter: u, side, dead: d, scale, i } = b;
        if (u <= 0 || d > 1.18) continue;
        const size = scale*(.12+.88*u)*(1-smooth(.64,1.18,d));
        const unit = size*.001;
        const pitch = Math.sin(29*d)*.34 + b.jolt*Math.cos(t*49);
        const yaw = side*(b.boss ? .08 : .48) + side*(1-u)*pi*1.4 + side*d*d*9;
        const roll = Math.sin(t*2+i)*.066 + Math.sin(35*d)*.39 - side*d*d*2;
        const x = c.x + size*.043*Math.sin(23*d);
        const y = c.y + scale*(.091*Math.sin(d*5.8)-.19*d*d);
        const z = c.z - .13*d*d;
        const root = body.put(x,y,z,unit,pitch,yaw,roll);
        if (b.boss) wings.put(0,0,0,1,0,0,0,root);
        const blink = Math.sin(t*2.1 + i*1.8) > .995;
        if ((!blink && !d) || d && Math.sin(47*d) > -.6) {
          face.put(0,0,0,1,0,0,0,root);
        }
        for (const dir of [-1,1]) shoes.put(dir*24,-52,0,1,
          .28+dir*Math.sin(t*4+i)*.33 + Math.sin(d*30)*1.1,dir*.13,dir*(.18+d),root);
        const k = b.knock*Math.sin(39*b.knock);
        const shieldTurn = side*(1-u)*pi*1.4 + side*.17;
        buckler.put(
          x + size*(.034*side*(b.boss ? 0 : 1) + .09*Math.sin(shieldTurn-side*.17) + side*d*.147),
          y - size*(.037 + d*d*.27), z + size*(.081*Math.cos(shieldTurn) - k*.065),
          unit, k*.56 + d*6, shieldTurn + k - d*5, .09*side + d*8);
        for (const key of b.keys) {
          if (key.off) {
            key.age += dt;
            const a = key.age, sign = key.slot || -side;
            if (a < .93) winders.put(key.x+sign*a*.21*scale, key.y+(.69-a*.94)*a*scale,
              key.z+a*.13, scale*.001*(1-smooth(.61,.93,a)), a*8, a*11, sign*a*5);
          } else {
            const angle = b.boss ? -key.slot*.893 : side*.71;
            const lift = key.slot === 0 && b.boss;
            const shaft = b.boss && key.slot ? .139 : .115;
            const turn = (1-u)*pi*1.4*side;
            winders.put(x - Math.sin(angle+turn)*shaft*size, y + (lift ? .126 : .026)*size,
              z - Math.cos(angle+turn)*(lift ? .087 : shaft)*size,unit,0,angle+turn,
              mix(.1,.24,Math.sin(t*2.5+i)) + smooth(.68,1,(t*.65)%1)*pi);
          }
        }
      }
    },
    dispose() { for (const item of all) item.mesh.dispose(); },
  };
}
