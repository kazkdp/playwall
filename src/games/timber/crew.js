import { SphereGeometry, TorusGeometry } from 'three';
import { paint, gloss, mesh, PAT } from './art.js';

export const names = ['Bumbo', 'Wiggle', 'Pip', 'Soufflé', 'Rosie', 'Sprout', 'Honey', 'Tango', 'Inky'];
// A separate cake stand beyond the left edge of the counter. Set it
// farther back for narrow openings so all three seats remain in view.
export function partyTray(root, half, floor, glass, mood) {
  const a = paint(), width = .6, height = Math.min(.43, half);
  const x = -half-.425, z = -Math.max(1.08, .79/half);
  // Stem, foot and fluted collar reach down to the frosting meadow.
  const stem = height+.55;
  a.state.pattern = PAT.marble;
  a.drum(0xffdbe0,0,-stem/2,0,.115,stem,.115);
  a.drum(0xf03e6c,0,-stem+.05,0,.44,.107,.44);
  a.drum(0xfff8de,0,-stem+.14,0,.28,.09,.28);
  a.drum(0xfff8de,0,-.05,0,.28,.085,.19);
  for (let i=0; i<5; i++) {
    a.drum(i%2 ? 0xfff1c5 : 0xff6281,0,-.17-i*(stem-.46)/4,0,.14,.063,.14);
  }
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
  tray.position.set(x, floor+height, z);
  return {
    z, seatY: height+.038,
    slot(i, count) { return tray.position.x + (i - (count - 1)/2) * width / 3 * (count===2 ? 2 : 1); },
  };
}
