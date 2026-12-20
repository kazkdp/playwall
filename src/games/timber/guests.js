import { LatheGeometry, Path, SphereGeometry, Vector3 } from 'three';
import { mesh, paint } from './art.js';
import { guestSkin } from './jellies/sugar.js';

// One surface per animal, including its limbs. Pattern numbers distinguish
// the face-bearing body, soft appendages, and small moving details.
function oval(a, color, x,y,z, w,h,d, angle = 0, tilt = 0) {
  a.add(new SphereGeometry(.5, 16, 10), color, x,y,z,w,h,d,tilt,0,angle);
}

function body(a, outline, width, depth, squareness) {
  const g = new LatheGeometry(outline.getPoints(10), 56);
  const p = g.attributes.position;
  const curve = x => Math.sign(x)*Math.pow(Math.abs(x), squareness);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x,z);
    if (r > .0001) p.setXYZ(i, width*r*curve(x/r), p.getY(i), depth*r*curve(z/r));
  }
  g.computeVertexNormals();
  const n = g.attributes.normal, avg = new Vector3(), other = new Vector3();
  for (let k = 0; k < p.count; k += 57) {
    avg.fromBufferAttribute(n,k).add(other.fromBufferAttribute(n,k+56)).normalize();
    n.setXYZ(k,avg.x,avg.y,avg.z);
    n.setXYZ(k+56,avg.x,avg.y,avg.z);
  }
  a.add(g, 0xffffff,0,0,0);
}

function whale(a) {
  const path = new Path();
  path.moveTo(0,.012);
  path.bezierCurveTo(.42,.003,.49,.17,.484,.354);
  path.bezierCurveTo(.48,.597,.31,.749,0,.743);
  body(a,path,1,.86,.91);
  a.state.pattern = 1;
  // Paired paddle fins, an upturned tail and a split fluke.
  oval(a,0x1975ed,0,.38,-.38,.42,.38,.64,0,.56);
  for (const s of [-1,1]) {
    oval(a,0x339fff,s*.46,.214,.04,.349,.124,.221,-s*.39);
    oval(a,0x41c9ff,s*.165,.62,-.621,.436,.191,.118,s*.53);
    oval(a,0x90eaff,s*.49,.23,.097,.174,.05,.116,-s*.47);
  }
  // A little fountain springs from the blowhole.
  a.state.pattern = 2;
  for (const s of [-1,1]) {
    oval(a,0x64edff,s*.075,.806,0,.082,.279,.085,-s*.69);
    oval(a,0x7af9ff,s*.175,.91,0,.156,.119,.126,-s*.14);
    oval(a,0xb5fdff,s*.256,.847,.018,.066,.08,.07,s*.39);
  }
}

function bunny(a) {
  const path = new Path();
  path.moveTo(0,.036);
  path.bezierCurveTo(.23,.028,.336,.081,.322,.27);
  path.bezierCurveTo(.568,.445,.479,.895,.012,.888);
  path.lineTo(0,.888);
  body(a,path,1,.86,.96);
  for (const s of [-1,1]) {
    a.state.pattern = 1;
    oval(a,0xff467a,s*.212,.097,.134,.306,.192,.356);
    oval(a,0xffbfd2,s*.226,.108,.302,.111,.075,.031);
    oval(a,0xff8fba,s*.317,.235,.148,.154,.245,.172,-s*.58);
    a.state.pattern = 2;
    const pitch = s === 1 ? -.27 : .12;
    oval(a,0xff4d87,s*.214,1.006,0,.237,.605,.205,-s*.225,pitch);
    oval(a,0xffbdba,s*.222,1.038,.075,.134,.45,.076,-s*.225,pitch);
  }
  a.state.pattern = 1;
  oval(a,0xffdddf,.289,.187,-.25,.236,.237,.242);
}

function axolotl(a) {
  const path = new Path();
  path.moveTo(0,.042);
  path.bezierCurveTo(.323,.034,.343,.118,.328,.26);
  path.bezierCurveTo(.49,.306,.487,.447,.455,.593);
  path.bezierCurveTo(.422,.791,.177,.76,0,.765);
  body(a,path,1,.74,.75);
  a.state.pattern = 1;
  oval(a,0x27c987,.132,.206,-.38,.388,.236,.653,0,.18);
  oval(a,0x8ffa70,.267,.315,-.563,.148,.32,.496,-.35,.51);
  for (const s of [-1,1]) {
    oval(a,0x8ce93b,s*.212,.098,.042,.263,.195,.36);
    oval(a,0xb6ff66,s*.344,.223,.105,.251,.113,.165,-s*.451);
    for (let k = -1; k <= 1; k++) {
      const r = .69*k+.14, x = Math.cos(r)*s, y = Math.sin(r);
      a.state.pattern = 2;
      oval(a,0x119c85,s*.369+.151*x,.5+.197*y,-.021,.323,.112,.104,r*s);
      oval(a,k===0 ? 0x28eac8 : 0x3ffaba,s*.369+.255*x,.5+.288*y,-.011,.198,.139,.126,r*s);
      oval(a,0xe2ff96,s*.369+.278*x,.53+.288*y,.038,.062,.034,.027,r*s);
    }
  }
}

export function guestModel(j, parent, hat, limbs, glass) {
  const i = j.kind, a = paint();
  [whale,bunny,axolotl][i](a);
  const original = parent.children.filter(o => !o.isMesh || o.geometry.type !== 'SphereGeometry');
  const own = limbs.filter(l => l.owner === j);
  const animal = mesh(parent,a.geometry(),guestSkin(j.mat,glass));
  animal.name = ['Whale','Rabbit','Axolotl'][i];
  animal.visible = false;
  return enabled => {
    animal.visible = enabled;
    for (const part of original) part.visible = !enabled;
    if (hat) hat.visible = !enabled;
    for (const limb of own) limb.hidden = enabled;
  };
}
