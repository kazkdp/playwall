// Page-one folded forms. Coordinates in cm. The whale uses the hero's
// +Z heading. Single-hit animals face -Z like the original paper flyers.
const IVORY = 0, INK = -1;

function whale({ loft, pair, eye, part, panel }) {
  // Broad, blunt head, high shoulders, tapering caudal peduncle.
  loft([[-82,9,0,0],[-72,6,6,6],[-53,2,10,11],[-32,1,17,16],
    [-5,1,25,23],[19,1,29,26],[45,0,29,25],[69,0,24,21],
    [87,-1,18,15],[98,-2,10,9],[102,-2,0,0]], [1.17,1,.78,.19]);
  // Long folded lower lip, throat pleats and pointed smile.
  const lip = [29.6,-3.2,38], chin = [0,-17,89], nose = [0,-3,102.4];
  const corner = [23.6,-6.5,71], jaw = [18.9,-12,68];
  pair(IVORY,lip,corner,jaw,[20,-18,43]);
  pair(.23,corner,nose,chin,jaw);
  pair(.08,jaw,chin,[0,-26,35],[20,-18,43]);
  pair(1.78,lip,[23.6,-4.9,71],corner);
  pair(1.78,corner,[23.6,-4.9,71],nose);
  eye(29.7,1.5,48,2.75,-.14);
  // Short dorsal fold and a bifurcated tail with upturned corners.
  pair(1.38,[0,12,-49],[0,26,-45],[5,16,-28],[0,22,-15]);
  panel(1.56,[0,12,-49],[0,26,-45],[0,22,-15]);
  const base = [0,7,-67,.65], tip = [43,17,-102], notch = [0,8,-91];
  const ridge = [21,13,-89], edge = [25,9,-104];
  pair(1.15,base,[23,9,-78],tip,ridge);
  pair(.85,ridge,tip,edge);
  pair(1.48,base,ridge,edge,notch);
  pair(.52,[0,5,-70],notch,edge,tip);
  pair(.8,[0,5,-70],tip,[23,9,-78],base);
  // Tapered pectoral flippers attached along the shoulder crease.
  part(1);
  const root = [24,-4,26,.66], hinge = [23,-10,8,.72];
  const wrist = [48,-13,1], fin = [62,-21,-32], trailing = [46,-19,-20];
  pair(.94,root,wrist,hinge);
  pair(1.28,hinge,wrist,trailing);
  pair(.43,wrist,fin,trailing);
  pair(IVORY,hinge,trailing,[35,-15,-12]);
}

function hatchling({ loft, part, eye, pair, panel }) {
  // Domed shell. Each individual scute has a lifted fold and a narrow
  // ivory border, including the central sunburst.
  const ring = (r,y) => Array.from({length:10},(_,i) => {
    const a = Math.PI*i/5;
    return [Math.cos(a)*r, y, Math.sin(a)*r*1.18];
  });
  const inner=ring(5.1,5.8), rim=ring(11,.25), edge=ring(10.7,-.9);
  for (let i=0;i<10;i++) {
    const j=(i+1)%10;
    const a=inner[i], b=inner[j], c=rim[j], d=rim[i];
    const ridge=[(a[0]+c[0])*.54,4.6,(a[2]+c[2])*.54];
    const inset = v => v.map((x,k)=>x*.91+ridge[k]*.09);
    const corners=[a,b,c,d];
    for (let k=0;k<4;k++) {
      const v=corners[k], w=corners[(k+1)%4];
      panel(.17,v,w,inset(w),inset(v));
      panel([1.48,.93,1.19,.62][k],inset(v),inset(w),ridge);
    }
    panel(i%2 ? 1.42 : .76,[0,7.15,0],a,b);
    panel(1.5,d,c,edge[j],edge[i]);
    panel(.32,edge[i],edge[j],[0,-3,0]);
  }
  loft([[-19,.45,0,0],[-17,1,2.9,2.4],[-14,1,3.7,3.25],[-10,0,2.5,2],[-6,0,0,0]], [1,.83,.45,IVORY]);
  eye(3.45,1.6,-16,.78,.23);
  pair(INK,[3.53,1.8,-16],[2.8,3.15,-16.5],[2.7,3.19,-15.45],[3.61,1.8,-15.5]);
  pair(.82,[4,0,6],[10,0,8],[13,-1,15],[7,-.4,13]);
  pair(1.35,[0,0,8],[2,0,10],[0,-.6,15]);
  part(1);
  const hinge=[7,0,-7,.66], elbow=[16,.9,-10], wrist=[19,-.5,-4], tip=[23,-2,6];
  pair(.87,hinge,elbow,wrist);
  pair(1.16,hinge,wrist,[10,-1,-1]);
  pair(.63,elbow,tip,wrist);
  pair(1.33,wrist,tip,[10,-1,-1]);
}

function toucan({ loft, pair, eye, part, fan }) {
  loft([[-10,1,0,0],[-7,1,4.2,5],[-1,0,5,5.9],[6,-1,3.8,4],[12,-2,0,0]], [1.31,1.17,.88,.46]);
  loft([[-13,6,0,0],[-10,6.1,3.9,4.3],[-6,6,4.9,5],[-2,4,3.9,4],[1,2,0,0]], [1.3,.42,IVORY,IVORY]);
  // Two-part hooked beak, black tip, ivory cheek and long stepped tail.
  loft([[-24,2,0,0],[-22,5.3,1.7,3],[-19,6.3,2.8,3.35],[-15,6.5,3.5,3.85],
    [-11,6,3.6,3.4],[-8,6,0,0]], [.8,1,1.24,1.65]);
  eye(4.76,6.7,-7.8,1.06,.24);
  pair(INK,[3.6,5.7,-11],[3.42,5.3,-14],[2.91,5.4,-19],[3.49,5.9,-14]);
  pair(1.32,[0,0,5],[3.6,0,8],[4.6,-3.6,21],[0,-2,24]);
  pair(.65,[3.6,0,8],[6,-3.6,18],[4.6,-3.6,21]);
  part(1);
  fan([3,2.4,-2,.6],[[4,2,-5],[10,3.5,-6],[17,3,-3],[22,1,3],[19,2.6,5],
    [18,1,8],[15,2.5,8],[12,1,11],[8,2,9],[3,1,6]], [1.12,.86,.74,1.2,1,1.32,.94,1.16,.8], .18);
}

function squid({ loft, pair, eye, panel, part }) {
  // Kite-shaped mantle with a pair of origami fins and a band of eyes.
  loft([[-19,0,0,0],[-13,0,3.9,4.3],[-6,0,5.2,5.6],[1,0,4.3,4.65],[2,0,0,0]], [1.06,.98,.79,.46]);
  loft([[-1,0,0,0],[2,0,5.15,4.4],[5,0,4,3.1],[7,0,0,0]], [.74,.33,IVORY,.18]);
  eye(5.34,.68,2.25,1.64,-.09);
  part(1);
  pair(.96,[0,0,-18],[9,1,-9],[11,-1,-2],[3,0,-4]);
  pair(1.32,[0,0,-18],[6,-1,-6],[9,1,-9]);
  // Eight folded ribbons, two longer feelers with diamond tips.
  for(let i=0;i<8;i++){
    part(2+i);
    const a=i*Math.PI/4+.39;
    const at=(r,d,z)=>[r*Math.cos(a)-d*Math.sin(a),r*Math.sin(a)+d*Math.cos(a),z];
    const end=i%2?15:17;
    const l=at(2.4,-.8,4), r=at(2.4,.8,4), p=at(3.85,0,10);
    panel(.82,l,r,p);
    panel(1.24,l,p,at(4.4,-.61,11),at(6.2,-.8,end));
    panel(.53,r,p,at(6.2,-.8,end));
  }
  part(10);
  pair(.89,[1,-.7,5],[3,.7,5],[6,.1,16],[10,-1,23]);
  pair(1.38,[8,-.4,20],[9.5,-2.4,22],[11,-1,25],[10,1,22]);
}

export const seaVisitors = {
  whale: {
    build: whale, span: 2.06, zones: true,
    pose: `
      float tail = smoothstep(.05,.96,-position.z);
      transformed.y += .185*tail*sin(uPhase-position.z*1.75);
      transformed.y += .026*sin(uPhase-.6)*position.z;
      if (joint == 1.) {
        float lever = max(abs(position.x)-.245,0.);
        transformed.y += lever*.48*sin(uPhase-.86);
        transformed.z += lever*.14*cos(uPhase-.86);
      }`,
    detail: `
      // Pinstripes follow the pleated throat. The bow has a spray of
      // ivory diamonds, while the tail retains its white trailing rim.
      float throat = smoothstep(.08,.27,p.z)*(1.-smoothstep(-.145,-.055,p.y));
      float rib = abs(fract((abs(p.x)+p.z*.078)*19.)-.5);
      dye = mix(dye,.16+.23*smoothstep(.36,.49,rib),throat);
      vec2 cheek = vec2(p.z,p.y);
      float dots = min(length(cheek-vec2(.56,.075))-.026,
                   min(length(cheek-vec2(.644,.089))-.019,length(cheek-vec2(.711,.079))-.014));
      dye = mix(dye,.035,1.-smoothstep(-.003,.004,dots));
      float sweep = abs(p.y - .11 - p.z*.10);
      float flank = smoothstep(-.68,-.19,p.z)*(1.-smoothstep(-.12,.42,p.z));
      dye = mix(dye,.1,flank*(1.-smoothstep(.006,.022,sweep)));
      dye = mix(dye,.12,1.-smoothstep(-1.005,-.975,p.z));`,
  },
  hatchling: {
    build:hatchling, flight:'goldfish', radius:.19, span:.46, frequency:3.15, washSeconds:.56,
    pose:`if (joint == 1.) {
      float stroke = sin(uPhase-.7*abs(position.x));
      float reach = max(0.,abs(position.x)-.082);
      transformed.y += reach*.64*stroke;
      transformed.z += reach*.37*cos(uPhase);
    }`,
    detail:`delay = .18*smoothstep(.045,.22,abs(p.x));`,
  },
  toucan: {
    build:toucan, flight:'crane', radius:.195, span:.48, frequency:7.4, washSeconds:.56,
    detail:`
      if (p.z < -.207) dye = 2.38;
      if (p.z > .18) dye = .15;
      if (vFold.z == 1.) {
        float stripe = abs(length(p.xz-vec2(sign(p.x)*.03,-.02))-.123);
        dye = mix(dye,.08,1.-smoothstep(.007,.012,stripe));
      }
      delay = .12*smoothstep(.04,.22,abs(p.x));`,
  },
  squid: {
    build:squid, flight:'jellyfish', radius:.166, span:.44, frequency:4.2, washSeconds:.62,
    pose:`
      float pulse = sin(uPhase-10.*position.z);
      transformed.xy *= 1.+.072*pulse;
      if (joint == 1.) transformed.y += .035*smoothstep(.04,.11,abs(position.x))*pulse;
      if (joint >= 2.) {
        float wave = uPhase-14.*position.z+joint*.53;
        transformed.xy += vec2(sin(wave),.72*cos(wave))*.035*smoothstep(.054,.235,position.z);
      }`,
    detail:`
      float band = abs(p.z+.039-.48*abs(p.x));
      dye = mix(dye,.09,1.-smoothstep(.005,.009,band));
      delay = .17*smoothstep(.035,.23,p.z);`,
  },
};
