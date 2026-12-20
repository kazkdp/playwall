import { SphereGeometry, TorusGeometry } from 'three';
import { paint, gloss, mesh, PAT } from './art.js';

export const names = ['Bumbo', 'Wiggle', 'Pip', 'Soufflé', 'Rosie', 'Sprout'];
// The tray hugs the front lip, below the ball's path. Its slots keep
// rescued friends out of the way of the remaining low supports.
export function partyTray(root, half, floor, glass, mood) {
  const a = paint(), width = Math.min(.55, half * 1.78);
  a.state.pattern = PAT.gold;
  a.soft(0xffae1c, 0,.014,0, width,.028,.205);
  a.state.pattern = PAT.plain;
  a.soft(0xfffbeb, 0,.029,0, width-.018,.014,.189);
  // Three chased saucers with scalloped porcelain rims.
  for (let i=-1;i<=1;i++) {
    const x=i*width/3;
    a.drum(0xe4a461,x,.036,0,.134,.002,.134);
    a.drum(0xffeee2,x,.037,0,.123,.002,.123);
    a.add(new TorusGeometry(.052,.0022,4,24),0xff87a4,x,.038,0,1,1,1,Math.PI/2);
  }
  for (let i=0;i<=22;i++) {
    const x=width*.89*(i/22-.5);
    a.add(new SphereGeometry(.5,8,5),0xfff1c5,x,.03,.092,.029,.022,.022);
  }
  a.soft(0xef376f, 0,.016,.1, width-.02,.017,.012);
  for (const side of [-1,1]) {
    a.state.pattern = PAT.gold;
    a.add(new TorusGeometry(.042,.009,7,22),0xffcb39, side*width*.493,.033,0,.63,1.45,1,Math.PI/2,side*.4);
    a.state.pattern = PAT.jello;
    a.oval(0xf3316b,side*width*.527,.046,0,.028,.024,.056);
  }
  const tray = mesh(root, a.geometry(), gloss(mood, glass));
  tray.name = 'PartyTray';
  tray.position.set(-Math.min(.33, half - width*.55), floor, -.66);
  return {
    slot(i, count) { return tray.position.x + (i - (count - 1)/2) * width / 3 * (count===2 ? 2 : 1); },
    update(age, intro) {
      const pulse = intro ? Math.max(0, Math.sin((age - .55)*8)) : 0;
      tray.position.y = floor + .035 * pulse;
      return pulse;
    },
  };
}
