import { CylinderGeometry, Group, Matrix4, Mesh, PlaneGeometry, SphereGeometry } from 'three';
import { canvasTex } from '../kit.js';
import { BACK, clamp } from './play.js';
import { batch, paints, flat, jelly, wood, INK, PLUM, RED, MINT, GOLD, BLUE, PINK, CREAM, colors } from './paint.js';

// Printed sunburst, pin stars and layered curtains behind the moving pieces.
function mural(g, w, h) {
  g.translate(w/2,h/2);
  const shade = g.createRadialGradient(0,0,0,0,0,780);
  shade.addColorStop(0,'#48206c'); shade.addColorStop(.62,'#160f42'); shade.addColorStop(1,'#0d0a29');
  g.fillStyle = shade; g.fillRect(-w/2,-h/2,w,h);
  for (let i=0;i<32;i++) {
    g.rotate(Math.PI/16);
    g.fillStyle = '#e77aff0b'; g.beginPath(); g.moveTo(0,0); g.lineTo(1300,0); g.lineTo(1300,125); g.fill();
  }
  for (let i=0;i<230;i++) {
    const x = (i*379%1780)-890, y = (i*631%980)-490, r = i%7 ? 2 : 8;
    g.fillStyle = i%3 ? '#ab73df' : '#608cdc';
    g.beginPath(); g.moveTo(x-r,y); g.lineTo(x,y-r*1.6); g.lineTo(x+r,y); g.lineTo(x,y+r*1.6); g.fill();
  }
  for (let k=-1;k<=1;k+=2) {
    for (let i=0;i<8;i++) {
      g.beginPath(); g.ellipse(k*(665+49*i),0,66,960,k*.07,0,7);
      g.fillStyle = i%2 ? '#53134b' : '#821849'; g.fill();
    }
    g.beginPath(); g.ellipse(475*k,-541,442,279,-k*.25,0,7);
    g.fillStyle = '#86134f'; g.fill(); g.strokeStyle = '#ff974d'; g.lineWidth=6; g.stroke();
  }
}

const TAU = Math.PI*2;
export function theatre(root, s) {
  const stage = new Group(); root.add(stage);
  const backdrop = flat(true);
  backdrop.map = canvasTex(2048,1024,mural);
  const board = new Mesh(new PlaneGeometry(10,5), backdrop);
  board.position.z = BACK;
  stage.add(board);
  // Rotate every piece of a new target together about its lower edge.
  const hinge = new Matrix4();
  const set = paints(stage,true,hinge);
  const { box, rod, ring, line, bulb, ball, badge } = set;
  const gloss = batch(stage,new SphereGeometry(1,20,14),jelly(true),12,hinge);
  const cups = batch(stage,new CylinderGeometry(.82,1,1,20),wood(true),20,hinge);
  const { targets } = s;

  function scenery(t) {
    line.put(0,0,BACK-.02,80,60,.02,0x100c29);
    box.put(0,-1.53,-6,12,.64,1.5,PLUM);
    line.put(0,-1.24,-5.23,12,.054,.05,MINT);
    line.put(0,-1.42,-5.23,12,.022,.05,PINK);
    for (let i=-18;i<=18;i++) {
      bulb.put(i*.22,-1.33,-5.22,.037,.037,.022,(i+Math.floor(t*4))%4 ? GOLD : CREAM);
      line.put(i*.33,-1.66,-5.23,.19,.36,.02,i%2 ? RED : INK,.3);
    }
    // Nested light rails give the opening real depth.
    for (let j=0; j<3; j++) {
      const x = 3.1-j*.28, z = -6.62+j*1.24, y = 1.58-j*.035;
      for (let k=-1;k<=1;k+=2) {
        rod.link(k*x,-2,z,k*x,y-.24,z,.028,j%2?BLUE:PINK);
        rod.link(k*x,y-.24,z,k*(x-.26),y,z,.028,j%2?BLUE:PINK);
      }
      rod.link(.26-x,y,z,x-.26,y,z,.028,j%2?BLUE:PINK);
    }
    for (let i=-10;i<=10;i++) {
      const y = 1.49+.22*Math.abs(Math.cos(i*.47));
      rod.link(i*.29,y,-6.54,(i+1)*.29,1.49+.22*Math.abs(Math.cos((i+1)*.47)),-6.54,.011,GOLD);
      bulb.put(i*.29,y-.04,-6.54,.048,.063,.048,colors[(i+10)%5]);
    }
  }

  function wheel() {
    const x = -1.62*s.side, z = -6.34;
    for (let k=-1; k<=1; k+=2) {
      rod.link(x,.12,z-.09,x+k*.62,-1.26,z-.09,.07,RED);
      ring.put(x,.13,z,.87+k*.064,.87+k*.064,.69,k<0?PINK:GOLD);
    }
    for (let i=0;i<36;i++) {
      const a = s.wheel + TAU*i/36, u = Math.cos(a)*s.side, v = Math.sin(a);
      bulb.put(x+u*.87,.13+v*.87,z+.05,.045,.045,.041,i%2 ? CREAM : MINT);
      if (i%6) continue;
      rod.link(x,.13,z,x+u*.87,.13+v*.87,z,.026,BLUE);
      rod.link(x+u*.87,.13+v*.87,z,x+u*.87,.13+v*.87,-6.04,.026,GOLD);
    }
    ball.put(x,.13,z+.03,.27,.27,.12,RED);
    ring.put(x,.13,z+.13,.218,.218,.16,CREAM);
    badge.put(x,.13,z+.16,.18,.18,.01,GOLD,s.wheel*s.side);
  }

  function cup(x,y,z,c,a,flip) {
    cups.put(x,y,z,.208,.366*flip,.208,c,a);
    const dx = .15*Math.sin(a)*flip, dy = .15*Math.cos(a)*flip;
    cups.put(x-dx,y+dy,z,.175,.043*flip,.175,CREAM,a);
    cups.put(x+dx,y-dy,z,.214,.04*flip,.214,INK,a);
    badge.put(x,y,z+.199,.099,.099*flip,.01,GOLD,a);
  }

  function critter(q,x,y,z,hit) {
    const a = q.angle, c = q.index ? 0xe57940 : 0xffbbae;
    const blink = hit ? .25 : 1-.92*Math.pow(Math.max(0,Math.cos(s.time*2.8+q.index)),80);
    for (let k=-1;k<=1;k+=2) {
      const ex = x+k*.194-a*.28, ey = y+(.265+k*.19*a);
      ball.put(ex,ey,z,.108,(q.index ? .146 : .218),.071,c,a-k*.24);
      ball.put(ex,ey,z+.04,.062,.124,.048,RED,a-k*.24);
    }
    ball.put(x,y,z,.355,.30,.115,c,a);
    ball.put(x,y+.019,z+.096,.298,.17,.065,INK,a);
    for (let k=-1;k<=1;k+=2) {
      const ey = y+(.026+k*.13*a), ex = x+k*.126;
      if (hit) {
        for (let j=-1;j<=1;j+=2) line.put(ex,ey,z+.164,.114,.028,.017,CREAM,j*.75);
      } else {
        bulb.put(ex+.023*Math.sin(s.time*3),ey,z+.154,.039,.079*blink,.018,MINT,a);
      }
      bulb.put(x+k*.226,y-.125,z+.1,.044,.027,.022,PINK);
    }
    ball.put(x,y-.148,z+.121,.05,.034,.03,INK);
    box.put(x,-1.141,z+.19,.79,.138,.16,PLUM);
    line.put(x,-1.078,z+.28,.78,.02,.02,GOLD);
  }

  function draw(juice) {
    stage.position.y = s.center;
    stage.scale.set(s.scale,s.scale,1);
    set.begin(); gloss.mesh.count = cups.mesh.count = 0;
    scenery(s.time); wheel();
    for (let i=0;i<targets.length;i++) {
      const q = targets[i], c = colors[(i+s.wave)%5], z = q.z;
      const x = q.x/s.scale, y = (q.y-s.center)/s.scale, a = q.angle;
      const age = s.time-q.hit;
      if (!q.alive && (q.kind !== 'critter' || age > 1.1)) continue;
      hinge.active = q.flip < 1;
      if (hinge.active) {
        const base = y-q.radius, angle = (1-q.flip)*Math.PI/2;
        const cos = Math.cos(angle), sin = Math.sin(angle);
        hinge.makeRotationX(angle).setPosition(0,base*(1-cos)+z*sin,z*(1-cos)-base*sin);
      }
      switch (q.kind) {
        case 'basket':
          for (let k=-1;k<=1;k+=2) rod.link(x,.13+y,z,x+k*.17,y-.034,z,.016,CREAM);
          box.put(x,y-.068,z,.415,.254,.21,c);
          box.put(x,y+.036,z,.47,.059,.24,GOLD);
          badge.put(x,y-.068,z+.11,.10,.10,.01,CREAM);
          break;
        case 'cup':
          cup(x,y,z,c,a,1);
          break;
        case 'critter':
          critter(q,x,y-(q.alive ? 0 : .59*clamp((age-.82)*4,0,1)),z,!q.alive);
          break;
        case 'spinner':
          ball.put(x,y,z,.349,.349,.062,INK);
          bulb.put(x,y,z+.043,.32,.32,.052,PINK);
          bulb.put(x,y,z+.076,.236,.236,.052,CREAM);
          bulb.put(x,y,z+.116,.138,.138,.037,RED);
          for (let j=0;j<6;j++) {
            const b = a+TAU*j/6;
            bulb.put(x+Math.cos(b)*.275,y+Math.sin(b)*.275,z+.081,.026,.026,.018,GOLD);
          }
          badge.put(x,y,z+.158,.091,.091,.01,CREAM,a);
          break;
        case 'balloon':
          rod.link(x,y-.29,z,x+.067*Math.sin(s.time*4+i),y-.55,z,.008,CREAM);
          gloss.put(x,y,z,.258,.32,.258,c);
          ball.put(x,y-.321,z,.047,.049,.043,c);
          bulb.put(x-.091,y+.124,z+.226,.036,.071,.018,CREAM,-.52);
          break;
      }
    }
    hinge.active = false;
    juice.draw(cup);
    set.flush(); gloss.flush(); cups.flush();
  }
  return { draw };
}
