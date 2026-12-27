// Page-one folded forms. Coordinates in cm. The whale uses the hero's
// +Z heading. Single-hit animals face -Z like the original paper flyers.
const INK = -1;

function whale({ fold, pair, eye, part }) {
  // A kite fold runs from the flukes to the forehead. The shallow belly
  // tucks up beneath the jaw, leaving a long folded lip on each cheek.
  fold([[-79,8,0],[-58,10,8,3,-2],[-29,13,14,2,-6],
    [10,18,21,1,-12],[52,17,22,-1,-14],[80,12,18,-2,-11],
    [97,5,10,-2,-6],[102,-2,0]],1.1,.82);
  const lip = [22.5,-1,51], corner = [18.4,-2,80], nose = [0,-2,102.5];
  const chin = [0,-12,79], throat = [0,-15,42];
  pair(1.54,lip,[18.45,-.72,80],corner);
  pair(1.54,corner,[18.45,-.72,80],nose);
  pair(.84,lip,corner,chin,throat);
  pair(.93,corner,nose,chin);
  eye(20.15,1.25,55,2.32,-.14);
  // Short dorsal fold and a bifurcated tail with upturned corners.
  pair(1.38,[0,10,-52],[0,21,-46],[3,11,-30],[0,15,-18]);
  const base = [0,6,-66,.65], tip = [47,15,-101], notch = [0,8,-88];
  const ridge = [25,13,-86], edge = [29,8,-104];
  pair(1.15,base,[24,8,-76],ridge);
  pair(.83,[24,8,-76],tip,ridge);
  pair(1.42,ridge,tip,edge);
  pair(.94,base,ridge,edge,notch);
  // Tapered pectoral flippers attached along the shoulder crease.
  part(1);
  const root = [19,-.8,26,.66], hinge = [15,-3,8,.72];
  const wrist = [48,-13,1], fin = [62,-21,-32], trailing = [46,-19,-20];
  pair(.94,root,wrist,hinge);
  pair(1.28,hinge,wrist,trailing);
  pair(.43,wrist,fin,trailing);
  pair(.87,hinge,trailing,[35,-15,-12]);
}

function hatchling({ fold, part, eye, pair, panel }) {
  // Shallow pleated shell, with a second star fold visible from below.
  const ring = (r,y) => Array.from({length:10},(_,i) => {
    const a = Math.PI*i/5;
    return [Math.cos(a)*r, y, Math.sin(a)*r*1.18];
  });
  const inner=ring(5.1,2.64), rim=ring(11,.25), edge=ring(10.7,-.35);
  for (let i=0;i<10;i++) {
    const j=(i+1)%10;
    const a=inner[i], b=inner[j], c=rim[j], d=rim[i];
    const ridge=[(a[0]+c[0])*.54,2.35,(a[2]+c[2])*.54];
    const inset = v => v.map((x,k)=>x*.91+ridge[k]*.09);
    const corners=[a,b,c,d];
    for (let k=0;k<4;k++) {
      const v=corners[k], w=corners[(k+1)%4];
      panel(.17,v,w,inset(w),inset(v));
      panel([1.48,.93,1.19,.62][k],inset(v),inset(w),ridge);
    }
    panel(i%2 ? 1.42 : .76,[0,3.4,0],a,b);
    panel(1.5,d,c,edge[j],edge[i]);
    const pleat = [(a[0]+b[0])*.53,-1.72,(a[2]+b[2])*.53,.81];
    panel(.82,edge[i],edge[j],pleat);
    panel(1.22,edge[i],pleat,[0,-1.22,0]);
    panel(.98,edge[j],pleat,[0,-1.22,0]);
  }
  fold([[-19,.45,0],[-16,2.36,2.9,.42,-.94],[-11,1.43,2.5,0,-1.2],[-6,0,0]],1,.83);
  eye(2.8,.63,-15.9,.49,.17);
  pair(.82,[4,0,6],[10,0,8],[13,-1,15],[7,-.4,13]);
  pair(1.35,[0,0,8],[2,0,10],[0,-.6,15]);
  part(1);
  const hinge=[7,0,-7,.66], elbow=[16,.9,-10], wrist=[19,-.5,-4], tip=[23,-2,6];
  pair(.87,hinge,elbow,wrist);
  pair(1.16,hinge,wrist,[10,-1,-1]);
  pair(.63,elbow,tip,wrist);
  pair(1.33,wrist,tip,[10,-1,-1]);
}

function toucan({ fold, pair, eye, part, fan }) {
  fold([[-10,2,0],[-6,4.1,3.1,1,-3.8],[0,3.1,3.6,0,-4.6],[12,-2,0]],1.26,.9);
  fold([[-13,6,0],[-9,9.8,2.94,6,-.1],[-5,10,3.6,5.2,-1.4],[1,1,0]],1.26,.82);
  // Long hooked bill, defined by one folded seam.
  fold([[-24,2,0],[-22,7.8,1.2,5,3.6],[-16,9.6,2.2,5.7,3.21],
    [-11,9.2,2.4,5.65,2.3],[-8,6,0]],.94,1.3);
  eye(3.18,5.85,-7.45,.62,.16);
  pair(INK,[2.47,5.65,-11],[2.29,5.5,-16],[1.3,5,-22],[2.29,5.81,-16]);
  pair(1.32,[0,0,5],[3.6,0,8],[4.6,-3.6,21],[0,-2,24]);
  pair(.65,[3.6,0,8],[6,-3.6,18],[4.6,-3.6,21]);
  part(1);
  fan([3,2.4,-2,.6],[[4,2,-5],[10,3.5,-6],[17,3,-3],[22,1,3],[19,2.6,5],
    [18,1,8],[15,2.5,8],[12,1,11],[8,2,9],[3,1,6]], [1.12,.86,.74,1.2,1,1.32,.94,1.16,.8], .18);
}

function squid({ fold, pair, eye, panel, part }) {
  // Broad kite fold. The narrow collar holds two tiny brush marks.
  fold([[-19,0,0],[-5,2.4,5.24,0,-2.2],[2,1.2,4.42,.1,-1.4],[4,0,0]],1.14,.87);
  fold([[0,0,0],[2,2.25,5.18,0,-2.1],[6,0,0]],.83,.97);
  eye(5.2,.05,2,.8,0);
  part(1);
  pair(.96,[0,0,-18],[9,1,-9],[11,-1,-2],[3,0,-4]);
  pair(1.32,[0,0,-18],[6,-1,-6],[9,1,-9]);
  // Eight folded ribbons, two longer feelers with diamond tips.
  for(let i=0;i<8;i++){
    part(2+i);
    const a=i*Math.PI/4+.39;
    const at=(r,d,z)=>[r*Math.cos(a)-d*Math.sin(a),.42*(r*Math.sin(a)+d*Math.cos(a)),z];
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
      float tail = smoothstep(-.1,1.04,-position.z);
      float beat = uPhase - tail*1.48;
      transformed.y += .217*tail*sin(beat);
      transformed.z += tail*.048*sin(beat)*sin(beat);
      transformed.x += .044*tail*sin(beat*.5);
      transformed.y += .026*sin(uPhase-.6)*position.z;
      if (joint == 1.) {
        float lever = max(abs(position.x)-.22,0.);
        transformed.y += lever*.48*sin(uPhase-.86);
        transformed.z += lever*.14*cos(uPhase-.86);
      }`,
    detail: `
      // Tinted pinstripes follow the folds under the chin.
      float throat = smoothstep(.08,.27,p.z)*(1.-smoothstep(-.1,-.035,p.y));
      float rib = abs(fract((abs(p.x)+p.z*.078)*19.)-.5);
      dye = mix(dye,.75+.46*smoothstep(.36,.49,rib),throat);
      vec2 cheek = vec2(p.z,p.y);
      float dots = min(length(cheek-vec2(.56,.075))-.026,
                   min(length(cheek-vec2(.644,.089))-.019,length(cheek-vec2(.711,.079))-.014));
      dye = mix(dye,.035,1.-smoothstep(-.003,.004,dots));
      float sweep = abs(p.y - .08 - p.z*.08);
      float flank = smoothstep(-.68,-.19,p.z)*(1.-smoothstep(-.12,.42,p.z));
      dye = mix(dye,.1,flank*(1.-smoothstep(.006,.022,sweep)));
      dye = mix(dye,.12,1.-smoothstep(-1.005,-.975,p.z));`,
  },
  hatchling: {
    build:hatchling, flight:'goldfish', radius:.19, span:.46, frequency:3.15, washSeconds:.56,
    pose:`if (joint == 1.) {
      float stroke = sin(uPhase-1.9*abs(position.x));
      float reach = max(0.,abs(position.x)-.082);
      transformed.y += reach*(.65*stroke-.13*cos(2.*uPhase));
      transformed.z += reach*.48*cos(uPhase);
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
      transformed.xy *= 1.+.093*pulse;
      transformed.z -= .011*sin(uPhase)*smoothstep(.02,.18,position.z);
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
