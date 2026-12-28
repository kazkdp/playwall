import { Group } from 'three';
import { kart, bumper, RED, paint } from './paint.js';

function back(g, w, h) {
  const sky = g.createLinearGradient(0, 0, 0, h);
  sky.addColorStop(0, '#251464');
  sky.addColorStop(.72, '#ff6442');
  sky.addColorStop(1, '#ffcc55');
  g.fillStyle = sky;
  g.fillRect(0, 0, w, h);
  for (let i = 0; i < 12; i++) {
    for (let j = 0; j < 3; j++) {
      g.fillStyle = (i+j)%2 ? '#fff8cf' : '#241530';
      g.fillRect(i*w/12, (j+1)*h/12, w/12+1, h/12+1);
    }
  }
  for (let i = 0; i < 7; i++) {
    g.fillStyle = '#fff7ba';
    g.fillRect((.24+.085*i)*w, .42*h, .022*w, .022*h);
  }
}

export default {
  id: 'bumper-rush', title: 'Bumper Rush', order: 216, color: 0xff3042,
  board: 'carnival', room: true, hideWallOutline: true,
  icon(g, w, h) {
    back(g,w,h);
    g.fillStyle = '#251535';
    g.fillRect(.16*w,.7*h,.68*w,.13*h);
    g.fillStyle = '#ff2038';
    g.beginPath(); g.ellipse(w/2,h*.66,.28*w,.16*h,0,0,Math.PI*2); g.fill();
    g.fillStyle = '#ffeb94';
    for (const f of [.34,.66]) { g.beginPath(); g.arc(w*f,h*.65,.049*w,0,Math.PI*2); g.fill(); }
  },
  preview: {
    back,
    build(group, {r, depth}) {
      const car = new Group();
      group.add(car);
      car.scale.setScalar(8.2*r);
      car.position.z = depth*.5;
      kart(car,RED);
      const tire = bumper(car), p = paint();
      p.drum(0xffbf2c,.044,.094,.03,.003,.085);
      p.ball(0xfff099,.044,.14,.03,.011);
      p.mesh(car);
      return { update(dt,t) {
        car.position.y = r*(-.55+.055*Math.sin(4*t));
        car.rotation.set(.25,Math.PI+.54*Math.sin(2*t),.065*Math.cos(4*t));
        tire.rotation.y += 4*dt;
      } };
    },
  },
  load: () => import('./game.js'),
};
