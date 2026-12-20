import * as T from 'three';
import { paint, roundedBox } from './art.js';

// Every recipe makes a single unit-sized mesh. The surface ID travels with
// each vertex, so the toppings, fillings and glaze share the food's draw.
const TAU = Math.PI * 2, H = Math.PI / 2;
const CRUMB = 1, MAPLE = 2, FRUIT = 3, CREAM = 4, SILVER = 5, GEL = 6,
  CRYSTAL = 7, BISCUIT = 8, ICING = 9, TIN = 10, SPONGE = 11, SCOOP = 12,
  WRAP = 13, FUDGE = 14, SHELL = 15, COOKIE = 16, PULP = 17, WAFER = 18, SLICE = 19,
  PAPER = 20, MELON = 21;
const WHITE = 0xffffff, MILK = 0xfff3d7, TOAST = 0xef9534;
const JIMMIES = [0xff395d, 0x73fff2, 0xffdf35, 0xfcf7ff, 0x7646ff, 0xa3ff58];

// Seamless rings with an optional sculpt at each point of the profile.
// Vertices around a ring are shared so highlights cross the seam smoothly.
function turn(profile, count = 32, sculpt) {
  const xyz = [], index = [];
  for (let j = 0; j < profile.length; j++) {
    const [radius, height] = profile[j];
    for (let i = 0; i < count; i++) {
      const a = TAU * i / count, k = j * count + i, next = j * count + (i + 1) % count;
      const [r, y] = sculpt ? sculpt(a, radius, height, j) : profile[j];
      xyz.push(r * Math.sin(a), y, r * Math.cos(a));
      if (j) index.push(k - count, next - count, k, k, next - count, next);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(xyz, 3));
  g.setIndex(index);
  g.computeVertexNormals();
  return g;
}

function bake(a, top) {
  a.state.pattern = CRUMB;
  const crust = turn([[0,-.49],[.36,-.49],[.435,-.47],[.478,-.37],[.498,-.15],
    [.5,.12],[.485,.32],[.46,.433],[.41,.486],[.28,.5],[0,.5]], 36, (u,r,y) => {
    const scallop = .012 * Math.sin(5*u) + .008 * Math.cos(9*u) + .01 * Math.sin(3*u);
    return [r * (1 + scallop), y + r * (.036*Math.sin(4*u) + .024*Math.sin(9*u))];
  });
  a.add(crust, WHITE, 0, 0, 0);
  if (!top) return;
  glaze(a, 1, .53, 1.03, 0xc44908, MAPLE);
  // Droplets hanging from the rounded ends of the two front rivulets.
  for (const u of [.091, -.701]) {
    pearl(a,0xff8316,.516*Math.sin(u),u>0?-.48:-.24,.516*Math.cos(u),.075,.29,.072);
  }
  // Show the syrup curling under the front edge as the stack tips.
  a.state.pattern = MAPLE;
  for (let i=-2; i<=2; i++) {
    const u=i*.49+.23;
    pearl(a,0xf6780c,.514*Math.sin(u),.297,.514*Math.cos(u),.09,.31,.052,0,u);
  }
  // A folded pat peeks out beside the jelly, with a little melted skirt.
  a.state.pattern = CREAM;
  a.oval(0xffb12a, -.192, .559, .272, .31, .115, .247);
  a.add(roundedBox(.16), 0xffe967, -.198, .643, .276, .222, .19, .17, 0, .41, -.07);
  a.state.pattern = CREAM;
  for (const side of [-1,1]) {
    pearl(a,side>0?0x66d835:0x93ef34,.16+side*.061,.717,.153,.099,.344,.065,.32,0,-side*.85);
  }
  for (let i = 0; i < 3; i++) {
    const x = .22 + .095 * Math.cos(i * 2.09), z = .268 + .079 * Math.sin(i * 2.09);
    a.state.pattern = FRUIT;
    a.oval(0x443cb8, x, .681, z, .126, .36, .126);
    pearl(a, 0x22144e, x, .852, z, .053, .039, .053);
    pearl(a, 0xa7dfff, x-.026, .751, z+.051, .022, .056, .015);
  }
}

// A continuous rounded lip with short beads and long rivulets. The same
// profile makes maple syrup, a filling layer and piped cake icing.
function glaze(a, span, y, depth, color, finish) {
  a.state.pattern = finish;
  const g = turn([[.42,-.10],[.473,-.17],[.499,-.18],[.516,-.13],[.517,-.035],
    [.496,.012],[.42,.03],[.23,.034],[0,.035]], 112, (u,r,v,j) => {
    // Broad shoulders and round drop tips. Warp the spacing and let a
    // few of the streams run most of the way down the layer.
    const phase = 8*u + .82*Math.cos(3*u);
    const bead = .5 + .5 * Math.sin(phase);
    const stem = bead ** 4;
    const drip = (.16 * bead + .84 * (1 - (1-stem)**2) ** 1.25) *
      (.55 + .34 * Math.cos(u * 3 + .35));
    return [r * (1 + .012 * Math.sin(5*u) + .011 * Math.cos(3*u)),
      (v - drip * Math.max(0, 1 - .32 * Math.max(0, j - 2))) * depth];
  });
  a.add(g, color, 0, y, 0, span, 1, span);
}

function berries(a, red) {
  a.state.pattern = FRUIT;
  if (red) {
    a.add(turn([[0,-.49],[.12,-.465],[.3,-.31],[.459,-.04],[.49,.19],[.428,.33],
      [.24,.393],[0,.36]], 24), 0xf51b3c, 0,0,0);
    a.state.pattern = CREAM;
    for (let i = 0; i < 7; i++) {
      const u = TAU * i / 7;
      a.oval(i % 2 ? 0x61ba19 : 0x95e829, .198*Math.sin(u), .374, .198*Math.cos(u),
        .18, .075, .48, .16, u, 0);
    }
    a.oval(0x41a625, 0,.42,0, .108,.2,.1, 0,0,.3);
  } else {
    a.oval(0x4747ce, 0,-.04,0, 1,.92,1);
    a.oval(0x171052, 0,.41,0, .39,.086,.39);
    for (let i = 0; i < 6; i++) {
      const u = TAU*i/6;
      pearl(a, 0x3931a2,.19*Math.sin(u),.418,.19*Math.cos(u),.154,.15,.13);
    }
  }
}

// A dimpled satsuma. The offset leaf and navel make the roll readable
// even from straight ahead.
function orange(a) {
  a.state.pattern = FRUIT;
  a.add(new T.SphereGeometry(.5, 32, 20), 0xff8806, 0, 0, 0, 1, .975, 1);
  a.state.pattern = CREAM;
  a.oval(0xb3490b, 0, -.481, 0, .095, .037, .095);
  a.drum(0x83651a, 0, .497, 0, .068, .1, .068);
  a.oval(0x69cf24, .137, .537, .032, .36, .067, .18, .59, 0, .22);
  a.oval(0xa5ed24, -.085, .511, .011, .215, .06, .12, .39, 0, -.34);
  for (let i = 0; i < 3; i++) {
    const x = -.2 + .063 * i, y = .185 + .05 * (i % 2);
    pearl(a, 0xffdb67, x, y, Math.sqrt(.25 - x*x - y*y), .038, .038, .02);
  }
}

function can(a) {
  const steel = 0xc6def7;
  a.state.pattern = TIN;
  a.add(turn([[0,-.48],[.382,-.48],[.42,-.455],[.48,-.41],[.5,-.36],
    [.5,.343],[.486,.385],[.417,.44],[.41,.463],[0,.463]],32), WHITE,0,0,0);
  a.state.pattern = SILVER;
  for (const y of [-.474,.47]) a.add(new T.TorusGeometry(.412,.036,7,32),steel,0,y,0,1,1,.73,H);
  a.drum(steel,0,.463,0,.814,.017,.814);
  a.oval(0x294867,0,.473,.16,.34,.008,.245);
  a.add(new T.TorusGeometry(.1,.032,5,16),WHITE,0,.486,-.05,1,1.47,.45,H);
  // Cold beads on the curved shoulder catch the light as the can spins.
  a.state.pattern = MAPLE;
  for (let i=0; i<16; i++) {
    const u=i*2.4, r=.035+.013*(i%3);
    pearl(a,0xadeaff,.494*Math.sin(u),.305*Math.cos(i*7),.494*Math.cos(u),r,r*.77,r*.61,0,u);
  }
  // Raised orange-slice seal on both sides of the blue enamel can.
  a.state.pattern = ICING;
  for (const side of [-1,1]) {
    a.oval(MILK,0,.02,.458*side,.706,.393,.136);
    a.oval(0xff7b09,0,.02,.483*side,.6,.331,.12);
    for (let i=0; i<6; i++) {
      const u = i*TAU/6;
      a.oval(0xffe668,.135*Math.sin(u),.02+.075*Math.cos(u),.538*side,.043,.123,.018,0,0,-u);
    }
  }
}

// Small garnishes need far fewer triangles than the main silhouettes.
function pearl(a, ...args) {
  a.add(new T.SphereGeometry(.5, 8, 5), ...args);
}

function donut(a) {
  a.state.pattern = BISCUIT;
  a.add(new T.TorusGeometry(.323,.171,14,32),TOAST,0,0,0,1,1,2.55);
  a.state.pattern = ICING;
  const g = new T.TorusGeometry(.323,.184,10,48);
  const p = g.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), u=Math.atan2(y,x);
    p.setZ(i, p.getZ(i) * 1.5 + .18 + .045*Math.sin(8*u) + .029*Math.cos(13*u));
  }
  g.computeVertexNormals();
  a.add(g,WHITE,0,0,0);
  a.state.pattern = CREAM;
  for (let i=0; i<23; i++) {
    const u=i*2.4, r=.32+.078*Math.sin(i*7);
    pearl(a, JIMMIES[i%6],r*Math.cos(u),r*Math.sin(u),.439+.045*Math.sin(8*u)+.029*Math.cos(13*u),
      .11,.032,.065,0,0,i*4.8);
  }
}

function waffle(a, wafer) {
  a.state.pattern = BISCUIT;
  if (wafer) {
    a.state.pattern = WAFER;
    a.add(roundedBox(.09),0xe99a3b,0,0,0);
    a.state.pattern = CREAM;
    for (const x of [-.29,0,.29]) a.soft(MILK,x,0,0,.078,1.003,1.015);
    a.state.pattern = FUDGE;
    for (const x of [-.346,.346]) a.soft(0x8a3719,x,0,0,.039,.99,1.012);
    return;
  }
  a.add(roundedBox(.07),0xca6016,0,-.113,0,1,.774,1);
  // A deep toasted rim under the lattice. Syrup collects in alternating
  // pockets and overflows the front in short amber strings.
  a.state.pattern = MAPLE;
  for (let i=0;i<7;i++) {
    const x=((i*3)%8-3.5)*.12;
    pearl(a,0xcf4f06,x,.305, i%2?.119:.345,.13,.155,.239);
    if (!(i%2)) pearl(a,0xff901a,x,.222,.493,.039,.334+.217*Math.cos(i),.06);
  }
  // Toasted seam around the outside of the waffle, visible below the grid.
  a.state.pattern = COOKIE;
  a.add(roundedBox(.07),0xffb541,0,-.075,0,1.009,.209,1.016);
  a.state.pattern = BISCUIT;
  // Real pockets cast painted inner shadows even on the falling waffle.
  for (let i=0; i<=8; i++) a.soft(0xffbd55,(i-4)*.12,.343,0,.043,.314,.993);
  for (let i=0; i<=4; i++) a.soft(0xffaf37,0,.357,(i-2)*.231,.99,.284,.069);
}

function candy(a) {
  a.state.pattern = FUDGE;
  a.add(roundedBox(.09),0x652519,0,0,0,.96,.982,.89);
  for (const x of [-.225,.225]) for (const z of [-.33,.33]) {
    a.add(roundedBox(.13),0x9a4327,x,.351,z,.437,.261,.366);
  }
  a.state.pattern = WRAP;
  a.add(roundedBox(.08),WHITE,0,-.094,0,1,.812,1);
  a.state.pattern = SILVER;
  a.soft(0xffeba1,0,.304,0,.994,.041,1.024);
  a.state.pattern = CREAM;
  for (const z of [-.507,.507]) {
    const star = new T.Shape();
    for (let i=0; i<10; i++) {
      const t=i*TAU/10, r=i % 2 ? .13 : .259;
      const x=Math.sin(t)*r, y=Math.cos(t)*r*.62;
      if (i===0) star.moveTo(x,y); else star.lineTo(x,y);
    }
    a.add(new T.ExtrudeGeometry(star,{ depth:.018, bevelThickness:.008, bevelSize:.016, bevelSegments:2 }),
      0xfff7ae,0,-.08,z,1,1,1,0,z<0?Math.PI:0,.2);
  }
}

function cake(a) {
  a.state.pattern = SPONGE;
  a.add(turn([[0,-.493],[.45,-.493],[.49,-.421],[.49,.398],[.45,.48],[0,.48]]),WHITE,0,0,0);
  glaze(a,1,.48,.52,0xfff5e0,ICING);
  // Alternate raspberry and vanilla rosettes along the rim of the crown.
  a.state.pattern = CREAM;
  for (let i=0; i<26; i++) {
    const u=i*TAU/26;
    pearl(a, i%2?0xfffbef:0xffde7c,.468*Math.sin(u),-.397,.468*Math.cos(u),.127,.213,.127);
    if (i%2) {
      a.add(turn([[0,0],[.067,.019],[.065,.159],[.048,.239],[0,.301]],12,
        (t,r,y)=>[r*(1+.22*Math.cos(6*t)),y]),MILK,.434*Math.sin(u),.48,.434*Math.cos(u));
      pearl(a, 0xfe1451,.434*Math.sin(u),.757,.434*Math.cos(u),.072,.219,.072);
    }
  }
}

function scoop(a) {
  a.state.pattern = SCOOP;
  const body = new T.SphereGeometry(.484,24,14), p=body.attributes.position;
  for (let i=0; i<p.count; i++) {
    const x=p.getX(i), y=p.getY(i), z=p.getZ(i);
    const s=1+.023*Math.sin(18*x+7*y)*Math.cos(14*z-6*y);
    p.setXYZ(i,x*s,y*s,z*s);
  }
  body.computeVertexNormals();
  a.add(body,WHITE,0,0,0);
  for (let i=0; i<11; i++) {
    const u=i*TAU/11;
    pearl(a, WHITE,.362*Math.sin(u),-.285,.362*Math.cos(u),.246,.236,.241);
  }
  a.state.pattern = FUDGE;
  for (let i=0; i<16; i++) {
    const u=i*2.4, y=.16+.204*Math.sin(i*1.44), r=Math.sqrt(.48**2-y*y);
    pearl(a, i%3?0x743422:0xffdee9, r*Math.sin(u),y,r*Math.cos(u),.074,.053,.086,u,0,i);
  }
}

function chili(a) {
  a.state.pattern = FRUIT;
  a.add(turn([[0,-.49],[.12,-.45],[.272,-.26],[.41,.015],[.429,.21],[.31,.302],[0,.31]],
    20),0xff230a,0,0,0,.9,1,1,0,0,-.29);
  a.state.pattern = CREAM;
  a.oval(0x73db19,-.071,.286,0,.69,.127,.625);
  a.oval(0x4cb51a,.005,.385,0,.18,.29,.174,0,0,-.6);
}

// Layered sweets use separate finishes for the outer shell, filling
// and garnishes but stay in one instanced draw per recipe.
function macaron(a) {
  a.state.pattern = CREAM;
  a.add(turn([[0,-.166],[.395,-.166],[.466,-.113],[.47,.097],[.392,.168],[0,.168]]),MILK,0,0,0);
  a.state.pattern = MAPLE;
  a.drum(0xbc1348,0,0,0,.947,.058,.947);
  // Fluted buttercream with berry coulis caught in the scallops.
  a.state.pattern = CREAM;
  a.add(turn([[.447,-.093],[.492,-.059],[.496,.008],[.465,.071]],64,
    (u,r,y)=>[r+.014*Math.cos(u*16),y+.039*Math.sin(u*8)]),MILK,0,0,0);
  a.state.pattern = MAPLE;
  for (let i=0;i<5;i++) {
    const u=i*TAU/5+.21;
    pearl(a,0xde1753,.484*Math.sin(u),-.024,.484*Math.cos(u),.135,.121,.093,0,u);
  }
  a.state.pattern = SHELL;
  const cap = [[0,.108],[.442,.108],[.493,.169],[.494,.248],[.445,.383],[.354,.477],[.237,.5],[0,.5]];
  for (const side of [-1,1]) {
    a.add(turn(cap,40,(u,r,y,j) => [r*(1+.007*Math.cos(6*u)),y+(j<4 ? .018*Math.sin(15*u) : 0)]),
      WHITE,0,0,0,1,1,1,side<0?Math.PI:0);
  }
}

function sandwich(a) {
  a.state.pattern = CREAM;
  a.drum(MILK,0,0,0,.922,.411,.922);
  a.drum(0xffdeb1,0,-.085,0,.93,.053,.93);
  a.state.pattern = COOKIE;
  for (const side of [-1,1]) {
    const waf = turn([[0,-.16],[.45,-.16],[.495,-.104],[.495,.118],[.456,.16],[0,.16]],60,
      (u,r,y)=>[r*(1+.026*Math.cos(30*u)),y]);
    a.add(waf,0x502333,0,.335*side,0);
  }
  a.add(new T.TorusGeometry(.392,.025,5,32),0x783c2c,0,.485,0,1,1,1.59,H);
  for (let i=0;i<10;i++) {
    const u=TAU*i/10;
    a.box(0x703727,.264*Math.sin(u),.502,.264*Math.cos(u),.074,.061,.137,0,u+.49);
  }
}

function brownie(a) {
  a.state.pattern = COOKIE;
  a.add(roundedBox(.095),0x7e3320,0,-.064,0,.99,.846,.99);
  a.state.pattern = FUDGE;
  a.add(roundedBox(.09),0x521428,0,.363,0,1,.229,1);
  a.state.pattern = MAPLE;
  for (let i=-2;i<=2;i++) {
    a.soft(0xffb329,0,.487,i*.176,.94,.051,.04,0,.092,0);
    pearl(a,0xe87511,i*.171,.348,.493,.059,.216+.14*Math.sin(31*i),.054);
  }
  a.state.pattern = CREAM;
  for (let i=0;i<7;i++) {
    pearl(a,i%2 ? 0xffcc77 : 0xffe6ab, .404*Math.sin(i*7),.026+.213*Math.sin(i*11),.49,.098,.181,.041);
  }
}

function citrus(a) {
  a.state.pattern = PULP;
  a.add(turn([[0,-.487],[.414,-.487],[.48,-.461],[.499,-.33],[.499,.33],[.48,.461],
    [.414,.487],[0,.487]],36),WHITE,0,0,0);
  a.state.pattern = CREAM;
  a.add(new T.TorusGeometry(.439,.023,5,36),MILK,0,.479,0,1,1,1,H);
  a.drum(MILK,0,.493,0,.11,.026,.11);
  a.state.pattern = MAPLE;
  for(let i=0;i<5;i++) {
    const u=TAU*i/5+.31;
    pearl(a,0xffb41a,.293*Math.sin(u),.489,.293*Math.cos(u),.066,.07,.174,0,u,0);
  }
}

function pudding(a) {
  a.state.pattern = GEL;
  const flute = (u,r,y) => [r*(1+.064*Math.cos(12*u)),y];
  a.add(turn([[0,-.494],[.415,-.494],[.469,-.422],[.46,-.304],[.354,.39],
    [.334,.451],[0,.451]],60,flute),WHITE,0,0,0);
  a.state.pattern = MAPLE;
  a.add(turn([[.337,.36],[.362,.33],[.37,.364],[.353,.461],[.317,.509],[0,.51]],72,
    (u,r,y,j) => flute(u,r,y-(j<3 ? .26*(.5+.5*Math.sin(7*u))**5 : 0))),0xc53d12,0,0,0);
}

function roll(a) {
  a.state.pattern = SPONGE;
  a.add(turn([[0,-.48],[.408,-.48],[.481,-.461],[.5,-.415],[.5,.415],[.479,.478],[0,.479]],28),
    0xffb344,0,0,0,1,1,1,H);
  a.state.pattern = CREAM;
  const path = [];
  for (let j=0;j<=52;j++) {
    const u = j*.29, r = .025+j*.00757;
    path.push(new T.Vector3(Math.sin(u)*r,Math.cos(u)*r,.477));
  }
  const curve = new T.CatmullRomCurve3(path);
  a.add(new T.TubeGeometry(curve,62,.047,6),MILK,0,0,0);
  a.add(new T.TubeGeometry(curve,62,.016,5),0xe92857,0,0,.038);
  for (let i=-1;i<=1;i++) pearl(a,0xfff6d9,i*.175,.454,0,.222,.18,.24);
}

function sundae(a) {
  // Banana halves cradle three scoops. Cut tips, ganache and a cherry
  // read from the front even when a jelly sits above them.
  a.state.pattern = FRUIT;
  for (const side of [-1,1]) {
    const path = new T.CatmullRomCurve3([
      new T.Vector3(-.468,.043,side*.259), new T.Vector3(-.305,-.24,side*.319),
      new T.Vector3(.051,-.337,side*.34), new T.Vector3(.354,-.186,side*.292),
      new T.Vector3(.474,.13,side*.23)]);
    a.add(new T.TubeGeometry(path,22,.113,10),0xffdc3e,0,0,0,1,1.26,1);
    pearl(a,0x89432b,-.467,.073,side*.259,.123,.112,.145);
    pearl(a,0x853a1a,.474,.166,side*.23,.114,.096,.13);
  }
  for (let i=-1;i<=1;i++) {
    const x = .265*i;
    a.state.pattern = SCOOP;
    a.oval([0xff84a7,0xfff4d4,0x87f9cc][i+1],x,.02,0,.416,.764,.743);
    a.state.pattern = FUDGE;
    a.oval(0x6c231b,x,.245,0,.36,.26,.659);
    pearl(a,0x67251d,x-.041,.132,.343,.067,.321,.105);
    a.state.pattern = CREAM;
    pearl(a,MILK,x,.394,0,.161,.17,.29);
  }
  a.state.pattern = FRUIT;
  a.oval(0xff1539,.272,.409,.156,.125,.259,.204);
  const stem=new T.CatmullRomCurve3([new T.Vector3(.27,.49,.156),new T.Vector3(.29,.628,.147),new T.Vector3(.348,.667,.122)]);
  a.add(new T.TubeGeometry(stem,10,.009,6),0x712332,0,0,0);
  a.state.pattern=ICING;
  for(let i=0;i<15;i++) {
    const x=(i%3-1)*.265+.113*Math.cos(i*8);
    pearl(a,JIMMIES[i%6],x,.312,.236+.049*Math.sin(i),.066,.034,.048,0,i*.12,i*2.4);
  }
}

function jam(a) {
  a.state.pattern = MAPLE;
  a.add(turn([[0,-.487],[.469,-.487],[.506,-.36],[.515,.27],[.466,.47],[0,.47]],24),0xe1124b,0,0,0);
  glaze(a,.99,.48,2.19,0xff2761,MAPLE);
}

// Four intertwined strands. Rotate each cross-section around the stick
// instead of drawing stripes so the silhouette curls as it falls.
function twist(a) {
  const profile = [[0,-.5],[.181,-.5],[.224,-.489]];
  for (let i=1; i<32; i++) profile.push([.224,i/32-.5]);
  profile.push([.224,.489],[.181,.5],[0,.5]);
  a.state.pattern = CREAM;
  for (let i=0; i<4; i++) {
    const g=turn(profile,12), p=g.attributes.position;
    for (let j=0; j<p.count; j++) {
      const y=p.getY(j), u=i*H+y*6.9, x=p.getX(j), z=p.getZ(j)+.27;
      p.setXYZ(j,x*Math.cos(u)+z*Math.sin(u),y,z*Math.cos(u)-x*Math.sin(u));
    }
    g.computeVertexNormals();
    a.add(g,[0xff477a,MILK,0x25dded,0xffec88][i],0,0,0);
  }
  // Close the small hollow between the ropes at both cut ends.
  a.drum(MILK,0,0,0,.25,.997,.25);
}

function cupcake(a) {
  a.state.pattern = PAPER;
  a.add(turn([[0,-.497],[.331,-.497],[.371,-.46],[.434,-.051],[.43,.015],[0,.014]],
    64,(u,r,y)=>[r*(1+.056*Math.cos(16*u)),y]),WHITE,0,0,0);
  a.state.pattern = COOKIE;
  a.add(turn([[.376,-.039],[.461,-.008],[.486,.077],[.459,.135],[.39,.174],[0,.19]]),
    0xa4401f,0,0,0);
  // The flutes follow the piping tip as the ribbon narrows to a peak.
  const profile=[];
  for (let j=0; j<=72; j++) profile.push([.135*Math.min(1,j/4,(72-j)/9),j/72]);
  const g=turn(profile,12), p=g.attributes.position;
  for (let j=0; j<p.count; j++) {
    const t=p.getY(j), u=TAU*(2.64*t+.53), rib=j%2 ? .76 : 1.07;
    const r=.36*(1-t)+p.getX(j)*rib;
    p.setXYZ(j,r*Math.sin(u),.167+t*.331+.77*p.getZ(j)*rib,r*Math.cos(u));
  }
  g.computeVertexNormals();
  a.state.pattern = CREAM;
  a.add(g, (c,x,y,z)=>c.setHex(Math.sin(y*42+Math.atan2(x,z))>.55?0xff8eab:0xffe7d1),0,0,0);
  for (let i=0; i<18; i++) {
    const t=.06+i*.042, u=TAU*(2.64*t+.53), r=.36*(1-t)+.116;
    pearl(a,JIMMIES[i%6],r*Math.sin(u),.18+t*.331,r*Math.cos(u),.086,.039,.04,0,u,i*1.8);
  }
  a.state.pattern = FRUIT;
  a.oval(0xe90941,-.178,.374,.226,.188,.208,.186);
  a.add(new T.TubeGeometry(new T.QuadraticBezierCurve3(new T.Vector3(-.18,.454,.229),
    new T.Vector3(-.225,.553,.21),new T.Vector3(-.307,.56,.17)),8,.012,5),0x63332b,0,0,0);
  a.state.pattern = CREAM;
  pearl(a,0x94e52d,-.264,.471,.202,.154,.059,.112,0,.2,-.31);
}

function shortcake(a) {
  // Halved strawberries set into the chantilly, framed by sponge and jam.
  a.state.pattern=CREAM;
  a.add(turn([[0,-.446],[.47,-.446],[.49,-.316],[.49,.31],[.47,.406],[0,.406]],24),MILK,0,0,0);
  a.state.pattern=CRUMB;
  for (const s of [-1,1]) {
    a.add(turn([[0,-.094],[.473,-.094],[.5,-.067],[.5,.059],[.478,.092],[0,.092]],28),TOAST,0,.401*s,0);
  }
  a.state.pattern=FRUIT;
  for (let i=0; i<10; i++) {
    const u=i*TAU/10;
    const berry=turn([[0,-.277],[.112,-.236],[.128,-.083],[.091,.125],[.032,.249],[0,.26]],9);
    a.add(berry,0xf91343,.47*Math.sin(u),0,.47*Math.cos(u),1,1,.42,0,u);
    a.state.pattern=CREAM;
    pearl(a,0xffac91,.514*Math.sin(u),-.064,.514*Math.cos(u),.073,.292,.022,0,u);
    a.state.pattern=FRUIT;
  }
  a.state.pattern=MAPLE;
  a.add(turn([[.46,.306],[.502,.313],[.505,.393],[.476,.441],[.418,.514],[0,.518]],36,
    (u,r,y,j)=>[r,y-(j<2 ? .21*(.5+.5*Math.sin(6*u))**5 : 0)]),0xe90d3f,0,0,0);
}

function smore(a) {
  a.state.pattern=COOKIE;
  for (const side of [-1,1]) a.add(roundedBox(.104),0xffb053,0,side*.397,0,1,.2,1);
  a.state.pattern=CREAM;
  a.add(roundedBox(.25),MILK,0,-.086,0,.949,.48,.953);
  for (let i=0; i<4; i++) {
    const u=i*H;
    pearl(a,0xffefc2,.389*Math.sin(u),-.09,.389*Math.cos(u),.774,.454,.311,0,u);
  }
  a.state.pattern=FUDGE;
  a.add(roundedBox(.121),0x64201b,0,.22,0,.999,.207,.99,0,.059,0);
  for (let i=-2; i<=2; i++) {
    pearl(a,0x7b2818,.176*i,.094,.496-.01*i,.102,.216+.32*(i%2===0),.087);
  }
  a.state.pattern=COOKIE;
  for (let i=-1; i<=1; i++) for (let j=-1; j<=1; j++) {
    pearl(a,0x984114,i*.286,.492,j*.286,.054,.02,.054);
  }
}

function melon(a) {
  a.state.pattern=MELON;
  a.add(turn([[0,-.49],[.418,-.49],[.483,-.462],[.497,-.389],
    [.497,.11],[.489,.175],[.465,.204],[.454,.422],[.418,.49],[0,.49]],32),0xff244d,0,0,0);
  a.state.pattern=FUDGE;
  for (let i=0; i<11; i++) {
    const u=i*TAU/11, r=.284+.046*Math.sin(i*4);
    pearl(a,0x3e1727,r*Math.sin(u),.489,r*Math.cos(u),.041,.038,.092,0,u);
  }
}

export const recipes = {
  twist, cupcake, shortcake, smore, melon,
  macaron, sandwich, brownie, citrus, pudding, roll, sundae, jam,
  pancake: a => bake(a,false),
  mapleStack: a => bake(a,true),
  syrup(a) {
    a.state.pattern = MAPLE;
    a.add(turn([[0,-.5],[.413,-.5],[.484,-.462],[.5,.1],[.47,.5],[0,.5]]),0xb33806,0,0,0);
    glaze(a,.992,.5,3.25,0xe65f0b,MAPLE);
  },
  butter(a) {
    a.state.pattern = CREAM;
    a.add(roundedBox(.15),0xffea64,0,0,0);
    a.oval(0xffb62f,0,-.464,0,1.15,.142,1.12);
  },
  strawberry: a => berries(a,true),
  blueberry: a => berries(a,false),
  rockcandy(a) {
    a.state.pattern = CRYSTAL;
    const cut = roundedBox(.135).toNonIndexed();
    cut.computeVertexNormals();
    a.add(cut,WHITE,0,0,0);
  },
  soda: can, orange,
  candybar: candy,
  jello(a) {
    a.state.pattern = GEL;
    a.add(roundedBox(.204),WHITE,0,0,0);
    // Fruit suspended at the front of each jelly tile.
    a.state.pattern = SLICE;
    a.add(new T.CylinderGeometry(.191,.191,.057,24),0xffb42b,-.096,-.084,.487,1,1,.71,H,0,.38);
    a.state.pattern = CREAM;
    a.add(new T.TorusGeometry(.193,.018,5,24),MILK,-.096,-.084,.51,1,.71,1);
    for (let i=0;i<4;i++) {
      pearl(a,0xc2ffff,.146+.059*(i%2),.002+.082*i,.494,.048+i*.016,.039+i*.012,.031);
    }
  },
  waffle: a => waffle(a,false),
  wafer: a => waffle(a,true),
  donut, chili, cake, scoop,
};

export function pastry(name) {
  const a = paint();
  recipes[name](a);
  const g = a.geometry();
  g.setAttribute('finish', g.getAttribute('pattern'));
  return g;
}
