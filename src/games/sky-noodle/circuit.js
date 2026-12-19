// Entry and exit zones constrain the joins. The deck stores control
// points only, never a growing collection of meshes or past laps.
// x/y are fractions of the playable window. Negative z is pilot depth,
// positive z is a fraction of the space in front of the viewer guard.
const launch={
  from:'vr-center', to:'vr-left', points:[
    [0,0,-.255,.154],[-.06,.03,-.46,.119],[-.34,.04,-.657,.135],[-.56,.04,-.715,.123],
  ],
};
const spiral={
  from:'vr-left', to:'vr-right', points:[
    [-.46,.44,-.83,.12],[.06,.49,-.9,.123],[.55,.16,-.76,.121],
  ],
};
const breakout={
  from:'vr-right', to:'ar-right', points:[
    [.57,-.30,-.405,.128],[.57,-.17,.38,.135],[.72,.44,.68,.131],[.08,.62,.76,.122],
  ],
};
const halo={
  from:'ar-right', to:'ar-left', points:[
    [-.62,.05,.56,.131],[-.19,-.28,.32,.122],[.34,.20,.54,.128],[-.34,.49,.48,.131],
  ],
};
const dive={
  from:'ar-left', to:'vr-right', points:[
    [-.55,.12,-.32,.125],[-.16,-.39,-.69,.122],[.51,-.23,-.62,.125],
  ],
};
const weave={
  from:'vr-right', to:'vr-left', points:[
    [.42,.22,.28,.129],[.06,.44,-.185,.119],[-.44,.11,.33,.132],[-.54,-.32,-.29,.125],
  ],
};
const climb={
  from:'vr-left', to:'vr-right', points:[
    [-.51,.31,-.64,.117],[.01,.49,-.84,.119],[.56,.02,-.59,.124],
  ],
};
const scoop={
  from:'vr-right', to:'vr-left', points:[
    [.54,-.29,.38,.133],[.11,.18,.71,.13],[-.63,.43,.47,.134],[-.57,-.13,-.285,.121],
  ],
};
const bank={
  from:'vr-left', to:'vr-right', points:[
    [-.27,-.44,-.59,.117],[.31,-.12,-.78,.12],[.62,.35,-.49,.123],
  ],
};
const returnHome={
  from:'vr-right', to:'vr-center', points:[
    [.58,.35,.37,.129],[.08,-.12,.73,.134],[-.55,.11,.53,.136],[-.12,.08,.24,.119],
  ],
};

// Alternate two arrangements of the banks and crossovers, with a
// familiar launch to come back to. No roll of the dice at a junction.
const sequence=[];
let zone=launch.from;
for(const phrase of [
  launch,spiral,breakout,halo,dive,weave,climb,scoop,bank,returnHome,
  launch,spiral,breakout,halo,dive,scoop,bank,weave,climb,returnHome,
]){
  if(phrase.from!==zone)throw Error('Disconnected flight phrase');
  zone=phrase.to;
  for(const [x,y,z,radius] of phrase.points)sequence.push({x,y,z,radius});
}
export const rowAt=i=>sequence[i%sequence.length];
export const milestone=12;
export const relayTime=.24, hitStop=.028, passageTime=.43;

// PlayWall splices a dive between each set of twelve regular openings.
// The first leg keeps the original launch. Give every later leg a
// lateral room target outside the automatic breakout's landing line.
const inlet={x:0,y:0,z:-.63,radius:.15,entry:true};
const left={x:-.45,y:-.16,z:.56,radius:.136};
const right={x:.44,y:.13,z:.55,radius:.136};
export function streamRow(i){
  const leg=Math.floor(i/(milestone+1)), slot=i%(milestone+1);
  if(slot===milestone)return inlet;
  if(leg && slot===0)return leg%3===0?right:left;
  return rowAt(leg*milestone+slot);
}

// Catmull-Rom segment with virtual neighbours at B - 2*mA and
// A + 2*mB. Share a tangent across each join, including portal turns.
// Its direction is also the scoring plane's normal.
export function arc(a,b,u,out){
  const v=1-u;
  return out.lerpVectors(a.center,b.center,u*u*(3-2*u))
    .addScaledVector(a.normal,u*v*v*a.arm)
    .addScaledVector(b.normal,-v*u*u*b.arm);
}
