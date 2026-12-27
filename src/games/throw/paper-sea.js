// Page-one folded forms. Coordinates in cm. The whale uses the hero's
// +Z heading. Single-hit animals face -Z like the original paper flyers.
const INK = -1;

function whale({ loft, pair, eye, part }) {
  // Tucked cheeks and a broad folded crown taper into the tail stock.
  loft([[-84,8,0,0],[-69,9,9,6],[-53,7,10,9],[-26,4,16,15],
    [9,3,25,23],[42,2,29,26],[72,1,27,21],[91,0,19,14],
    [99,-1,11,9],[102,-3,0,0]], [1.16,1,.84,.7]);
  // A second layer wraps under the chin. Its top edge makes a smile.
  const cheek = [28,1,31], lip = [30,-4,50], jaw = [27.7,-6,73];
  const front = [19,-5,93], nose = [0,-3,103];
  const chin = [0,-19,83], keel = [0,-26,43], throat = [0,-18,7];
  pair(.86,cheek,lip,keel,throat);
  pair(.64,lip,jaw,chin,keel);
  pair(.83,jaw,front,nose,chin);
  pair(1.46,cheek,[30,-2.8,50],lip);
  pair(1.46,lip,[30,-2.8,50],[27.7,-4.9,73],jaw);
  pair(1.46,jaw,[27.7,-4.9,73],[19,-3.9,93],front);
  pair(1.46,front,[19,-3.9,93],nose);
  eye(28.95,3.8,49,2.75,-.08);
  pair(1.38,[0,15,-39],[0,30,-37],[4,16,-22],[0,22,0]);
  // Each half of the fluke has a leading fold, a lifting tip and a notch.
  const base = [0,9,-62,.65], tip = [52,17,-106], notch = [0,8,-89];
  const ridge = [28,15,-86], edge = [32,8,-102], leading = [31,10,-75];
  pair(1.15,base,leading,ridge);
  pair(.83,leading,tip,ridge);
  pair(1.42,ridge,tip,edge);
  pair(.94,base,ridge,edge,notch);
  part(1);
  const root = [25,0,41,.66], hinge = [17,-10,5,.72];
  const wrist = [55,-19,9], fin = [67,-29,-33], trailing = [45,-24,-20];
  const fold = [42,-9,14];
  pair(.94,root,fold,hinge);
  pair(.67,root,wrist,fold);
  pair(1.24,fold,wrist,hinge);
  pair(1.28,hinge,wrist,trailing);
  pair(.43,wrist,fin,trailing);
  pair(.87,hinge,trailing,[35,-15,-12]);
}

const SHELL_ASPECT = 1.18;

// Map the contact back onto the ten sectors of the unstretched ring.
function shellPlate({ x, z }) {
  const angle = Math.atan2(z/SHELL_ASPECT,x);
  return (Math.floor(angle*5/Math.PI)+10)%10;
}

function hatchling({ loft, part, eye, pair, panel }) {
  // Individual folded shell plates meet along recessed seams. The
  // overhanging rim leaves a narrow shadow above the folded belly.
  const ring = (r,y) => Array.from({length:10},(_,i) => {
    const a = Math.PI*i/5;
    return [Math.cos(a)*r, y, Math.sin(a)*r*SHELL_ASPECT];
  });
  const inner=ring(5.6,6.3), rim=ring(10.6,1.2), edge=ring(11.6,.25);
  const base=ring(9.3,-1.5), belly=[0,-3.4,0];
  for (let i=0;i<10;i++) {
    // IDs 0–2 belong to the body, flippers and head. Give each plate
    // the same ID on the crown, rim and belly so it stays lit in the roll.
    part(3+i);
    const j=(i+1)%10;
    const a=inner[i], b=inner[j], c=rim[j], d=rim[i];
    const ridge=[(a[0]+c[0])*.54,5.4,(a[2]+c[2])*.54];
    const inset = v => v.map((x,k)=>x*.91+ridge[k]*.09);
    const corners=[a,b,c,d];
    for (let k=0;k<4;k++) {
      const v=corners[k], w=corners[(k+1)%4];
      panel(1.68,v,w,inset(w),inset(v));
      panel([1.48,.93,1.19,.62][k],inset(v),inset(w),ridge);
    }
    panel(i%2 ? 1.42 : .76,[0,8.1,0],a,b);
    panel(.65,d,c,edge[j],edge[i]);
    panel(1.5,edge[i],edge[j],base[j],base[i]);
    panel(i%2 ? 1.14 : .84,base[i],base[j],belly);
  }
  part(2);
  loft([[-20,1.7,0,0],[-18.4,2,2.9,1.8],[-15.5,2.4,3.7,3.2],
    [-12,1.5,2.7,2.1],[-6,0,1.9,1.6],[-4,0,0,0]], [1.18,.94,.81,.65]);
  eye(3.49,2.84,-16.72,.71,.28);
  part(0);
  pair(.82,[4,0,6],[10,0,8],[13,-1,15],[7,-.4,13]);
  pair(1.35,[0,0,8],[2,0,10],[0,-.6,15]);
  part(1);
  const hinge=[7,0,-7,.66], elbow=[16,1.5,-11], wrist=[19,-.5,-4], tip=[23,-2,6];
  pair(.87,hinge,elbow,wrist);
  pair(1.32,hinge,[14,-1.5,-10],elbow);
  pair(.76,hinge,wrist,[14,-1.5,-10]);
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
    build: whale, span: 2.09, zones: true,
    pose: `
      float tail = smoothstep(-.1,1.04,-position.z);
      float beat = uPhase - tail*1.48;
      transformed.y += (.26+.13*uReaction)*tail*sin(beat);
      transformed.z += tail*.048*sin(beat)*sin(beat);
      transformed.x += .044*tail*sin(beat*.5);
      transformed.y += .026*sin(uPhase-.6)*position.z;
      if (joint == 1.) {
        float lever = max(abs(position.x)-.25,0.);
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
    build:hatchling, flight:'goldfish', radius:.19, span:.46, frequency:2.8, washSeconds:.56,
    pose:`if (joint == 1.) {
      float stroke = sin(uPhase-1.9*abs(position.x));
      float reach = max(0.,abs(position.x)-.082);
      transformed.y += reach*(.65*stroke-.13*cos(2.*uPhase));
      transformed.z += reach*.48*cos(uPhase);
    } else if (joint == 2.) {
      float peek = smoothstep(.1,.95,sin(uPhase*.42)) * smoothstep(.055,.14,-position.z);
      transformed.z -= .021*peek;
      transformed.y += .014*peek;
      transformed.x += .024*peek*sin(uPhase*.68);
    }`,
    detail:`delay = .18*smoothstep(.045,.22,abs(p.x));`,
    shellPlate,
    shellLight: `
      if (vFold.z > 2.5) {
        // Two fronts travel around the folded ring from the struck plate.
        float gap = abs(vFold.z - 3. - uShell.y);
        float age = uShell.x - .09 - .118*min(gap,10.-gap);
        vec2 shell = p.xz / vec2(.106,.125);
        float radius = length(shell);
        float lit = smoothstep(0.,.085,age);
        float pulse = lit*(1.-smoothstep(.09,.32,age));
        float seam = step(1.6,vFold.x);
        // A light tint precedes the wave. Leave darker ink in the recesses.
        float tint = mix(.18*wet,1.,lit);
        stock = mix(paper,stain,tint);
        fluorescent = hue*depth*tint*(.37+.09*light);
        fluorescent += mix(hue,paper,.24)*pulse*(.51+.32*light);
        fluorescent += mix(hue,paper,.55)*seam*pulse;

        // Echo the book's four-point star in the folded centre. It catches
        // the light once, then settles into a small, pale print in the dye.
        float finish = smoothstep(.72,.91,uShell.x);
        float glint = finish*(1.-smoothstep(.92,1.23,uShell.x));
        vec2 q = abs(shell);
        float star = max(q.x,q.y) + 2.3*min(q.x,q.y);
        float foil = 1.-smoothstep(.27,.32,star-.09*glint);
        float facet = 1.-smoothstep(.86,1.14,vFold.x);
        float printLight = foil*(.51+.31*facet)+.13*facet;
        // The last glint travels back out over the seams to the rim.
        float echo = 1.-smoothstep(0.,.22,abs(radius-3.8*(uShell.x-.91)));
        fluorescent += mix(hue,paper,.63)*(finish*printLight+.72*glint*foil);
        fluorescent += mix(hue,paper,.39)*echo*(.18+.64*seam);
      }`,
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
