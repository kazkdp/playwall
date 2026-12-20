import { CatmullRomCurve3, ExtrudeGeometry, Shape, TubeGeometry, LatheGeometry, Path, SphereGeometry, Vector3 } from 'three';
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

// Sweep a changing radius along a curved spine. The duplicated end rings
// taper to a point, so horns, feelers and curled arms need no end caps.
function taper(a, color, points, radii, segments = 16, sides = 9) {
  const path = new CatmullRomCurve3(points.map(p => new Vector3(...p)));
  const g = new TubeGeometry(path, segments, 1, sides);
  const p = g.attributes.position;
  const center = new Vector3(), v = new Vector3();
  for (let i=0; i<=segments; i++) {
    path.getPointAt(i/segments,center);
    const t = i/segments*(radii.length-1), k = Math.min(radii.length-2,Math.floor(t));
    const radius = radii[k] + (radii[k+1]-radii[k])*(t-k);
    for (let j=0;j<=sides;j++) {
      const id=i*(sides+1)+j;
      v.fromBufferAttribute(p,id).sub(center).multiplyScalar(radius).add(center);
      p.setXYZ(id,v.x,v.y,v.z);
    }
  }
  g.computeVertexNormals();
  a.add(g,color,0,0,0);
}

function bee(a) {
  const p = new Path();
  p.moveTo(0,.036);
  p.bezierCurveTo(.33,.029,.466,.174,.473,.396);
  p.bezierCurveTo(.49,.692,.237,.793,0,.793);
  body(a,p,.98,1,.94);
  a.state.pattern=1;
  taper(a,0x49203c,[[0,.34,-.33],[0,.31,-.52],[0,.27,-.65]],[.119,.086,0],8);
  for (const s of [-1,1]) {
    a.state.pattern=1;
    a.oval(0x522137,.198*s,.081,.139,.231,.157,.259);
    a.oval(0xf58e20,.396*s,.256,.168,.151,.211,.165,.56*s);
    // Two overlapping pairs of sugar-glass wings.
    a.state.pattern=2;
    oval(a,0x74ddff,.474*s,.585,-.111,.277,.548,.105,-s*.81);
    oval(a,0xaffdfc,.507*s,.379,-.156,.229,.358,.086,-s*1.67);
    a.oval(0xeaffff,.55*s,.691,-.078,.145,.228,.047,-s*.8);
    a.state.pattern=3;
    taper(a,0x542141,[[.111*s,.738,.04],[.146*s,.884,.08],[.232*s,.923,.084]],
      [.026,.019,.022],9,7);
    a.oval(0x5c243b,.232*s,.926,.086,.116,.118,.116);
    a.oval(0xffcd51,.234*s,.949,.131,.066,.056,.042);
  }
}

function dragon(a) {
  const p = new Path();
  p.moveTo(0,.018);
  p.bezierCurveTo(.332,.01,.361,.179,.32,.301);
  p.bezierCurveTo(.596,.396,.497,.957,0,.953);
  body(a,p,.99,.91,.84);
  a.state.pattern=1;
  taper(a,0xe74136,[[0,.215,-.17],[.394,.16,-.324],[.548,.242,-.294],[.541,.368,-.23]],
    [.157,.134,.082,.054,0]);
  for(let i=0;i<3;i++) {
    a.oval(0xff9925,0,.935-i*i*.035,-i*.152,.151,.31-i*.04,.175,0,-.48);
  }
  for(const s of [-1,1]) {
    a.state.pattern=1;
    taper(a,0xffdf93,[[.242*s,.832,0],[.323*s,1.021,-.043],[.294*s,1.158,-.065]],
      [.108,.089,.045,0],12,12);
    a.oval(0xff6e21,.267*s,.898,0,.205,.095,.19,-s*.32);
    a.oval(0xd91f43,.199*s,.091,.123,.295,.181,.374);
    for(let i=0;i<3;i++) a.oval(0xffdd87,s*(.113+i*.075),.078,.306-.03*Math.abs(i-1),.057,.071,.081);
    a.oval(0xff804c,s*.264,.293,.23,.138,.243,.183,-s*.59);
    // Scalloped wing membrane, rolled leading edge and gold wing joint.
    a.state.pattern=2;
    const w = new Shape();
    w.moveTo(.31,.36);
    w.bezierCurveTo(.396,.664,.677,.78,.807,.714);
    w.quadraticCurveTo(.692,.592,.766,.45);
    w.quadraticCurveTo(.651,.49,.622,.358);
    w.quadraticCurveTo(.516,.426,.464,.316);
    w.closePath();
    a.add(new ExtrudeGeometry(w,{depth:.042,bevelSize:.014,bevelThickness:.018,
      bevelSegments:2,curveSegments:7}),0xff8e29,0,0,s<0?-.023:-.065,1,1,1,0,s<0?Math.PI:0);
    taper(a,0xea2444,[[.336*s,.372,0],[.52*s,.643,0],[.68*s,.723,0],[.808*s,.72,0]],
      [.064,.048,.03,0],12);
    taper(a,0xf64834,[[.551*s,.655,.006],[.61*s,.501,.006],[.622*s,.37,.006]],
      [.031,.021,0],8,7);
    a.oval(0xffdc60,s*.56,.667,.02,.086,.091,.075);
  }
}

function octopus(a) {
  const p = new Path();
  p.moveTo(0,.084);
  p.bezierCurveTo(.36,.068,.468,.283,.441,.528);
  p.bezierCurveTo(.422,.798,.219,.846,0,.846);
  body(a,p,1,.965,.85);
  // Eight separate arms wrap around the mantle. The two longest curl up
  // beside the cheeks, exposing little contrasting suction cups.
  a.state.pattern=2;
  for(let k=0;k<8;k++) {
    const angle=k*Math.PI/4, x=Math.cos(angle), z=Math.sin(angle);
    const curl=k%4===0;
    taper(a,0x8140f0,[[.212*x,.25,.212*z],[.347*x,.115,.347*z],
      [x*(curl?.553:.424),.089,z*.475],[x*(curl?.609:.469),curl?.213:.143,z*.538],
      [x*(curl?.55:.445),curl?.282:.184,z*.546]],
      [.111,.108,.088,.068,0],15,10);
    if(curl) {
      for(let j=0;j<3;j++) a.oval(0xff8bce,x*(.471+.111*Math.sin(j*.97)),.078+j*.074,.076,.074,.062,.05);
    } else if (z>0) a.oval(0xffb1e5,x*.443,.125,z*.527,.064,.071,.067);
  }
  // Soft starfish clasp following the dome, with a row of sugar pearls.
  a.state.pattern=1;
  for(let k=0;k<5;k++) {
    const t=k*Math.PI*.4+.24;
    a.oval(0xff7349,-.29+.08*Math.sin(t),.75+.08*Math.cos(t),.189,.091,.218,.079,-t);
  }
  a.oval(0xffdb47,-.29,.75,.218,.172,.165,.108);
  for(let i=0;i<3;i++) a.oval(0xfff6c1,-.337+.043*i,.764+.026*Math.sin(i*1.57),.262,.031,.031,.026);
}

const sculpts = [whale,bunny,axolotl,bee,dragon,octopus];
const labels = ['Whale','Rabbit','Axolotl','Bee','Dragon','Octopus'];

export function guestModel(j, parent, hat, limbs, glass) {
  const original = parent.children.filter(o => !o.isMesh || o.geometry.type !== 'SphereGeometry');
  const own = limbs.filter(l => l.owner === j);
  const animals = [];
  for (let i=j.kind; i<sculpts.length; i+=3) {
    const a = paint();
    sculpts[i](a);
    const animal = mesh(parent,a.geometry(),guestSkin(j.mat,glass,i));
    animal.name = labels[i];
    animal.visible = false;
    animals.push(animal);
  }
  return character => {
    const originalBody = character < 3;
    for (let i=0;i<animals.length;i++) animals[i].visible = character === j.kind+3*(i+1);
    for (const part of original) part.visible = originalBody;
    if (hat) hat.visible = originalBody;
    for (const limb of own) limb.hidden = !originalBody;
  };
}
