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

// Six sky openings, five around one shoulder, then dive back through
// the window. Each leg has its own skyline, with the original first push.
const inlet={x:0,y:0,z:-.63,radius:.15,entry:true};
const skylines=[
  [...launch.points,spiral.points[1],breakout.points[0]],
  [[0,0,-.255,.154],[.33,.31,-.5,.13],[.49,.08,-.77,.126],
    [.06,-.40,-.87,.125],[-.39,-.28,-.66,.13],[-.5,.11,-.37,.13]],
  [[0,0,-.255,.154],[-.35,-.34,-.48,.13],[-.48,.08,-.76,.123],
    [-.12,.46,-.89,.126],[.39,.31,-.72,.13],[.51,-.19,-.41,.132]],
  [[0,0,-.255,.154],[.41,-.09,-.46,.132],[.29,.37,-.71,.129],
    [-.18,.43,-.83,.125],[-.5,.03,-.72,.13],[-.42,-.31,-.39,.13]],
];
// If neither side fits, keep whole openings on a second sky bank.
const reserve=[[.05,-.35,-.235],[-.47,-.24,-.51],[-.43,.32,-.78],
  [.19,.44,-.62],[.55,.21,-.28]];
const legs=skylines.map((points,i)=>{
  const side=i%2?-1:1;
  const rows=points.map(([x,y,z,radius])=>({x,y,z,radius}));
  reserve.forEach(([x,y,z],wing)=>rows.push({x:x*side,y,z,radius:.126,side,wing}));
  rows.push({x:.12*side,y:.04,z:-.235,radius:.142},inlet);
  return rows;
});
export function streamRow(i){
  const leg=Math.floor(i/(milestone+1)), slot=i%(milestone+1);
  return legs[leg%legs.length][slot];
}

// Catmull-Rom segment with virtual neighbours at B - 2*mA and
// A + 2*mB. Share a tangent across each join, including portal turns.
// Its direction is also the scoring plane's normal.
export function arc(a,b,u,out){
  // A direct diagonal to the shoulder can cut through the wall.
  // Both halves meet at the same point and tangent inside the pane.
  if(a.room!==b.room && (a.room || b.room)){
    const lip=a.room?a.lip:b.lip;
    return u<.5?segment(a,lip,u*2,out):segment(lip,b,u*2-1,out);
  }
  return segment(a,b,u,out);
}
function segment(a,b,u,out){
  const v=1-u;
  return out.lerpVectors(a.center,b.center,u*u*(3-2*u))
    .addScaledVector(a.normal,u*v*v*a.arm)
    .addScaledVector(b.normal,-v*u*u*b.arm);
}

// Named flights keep their signature bend. A route number chooses an
// approach, a crest, an exit and a shoulder figure for each world.
// Every combination joins at the same window sockets.
export const worlds=['Kite Orchard','Rainbell Gorge','Sunset Kilns','Aurora Sound'];
export const stride=milestone+1;
export const routes=16;
export function course(seed=0){
  const deck=[];
  function route(i){return deck[i%deck.length];}
  route.world=lap=>(route.seed+lap)%4;
  route.build=id=>{
    route.seed=id;
    deck.length=0;
    for(let leg=0;leg<4;leg++){
      const sky=route.world(leg), variation=id?(id*5+leg*3)%16:0;
      const mirror=variation&8?-1:1;
      const side=(sky%2?-1:1)*mirror;
      const points=skylines[sky];
      for(let j=0;j<6;j++){
        let [x,y,z,radius]=points[j];
        // Either a straight double or a rising / falling third ring.
        if(j===1 && (variation&1)){x=.02;y=.02;z=-.45;}
        if(j===2 && (variation&2)){
          x*=.65;y=(points[1][1]+points[3][1])*.5;z=-.63;
        }
        if(j===3 && (variation&4)){y*=.68;x*=.85;z=-.79;}
        if(j===4 && (variation&1)){x*=.82;y*=.72;z+=.06;}
        deck.push({x:x*mirror,y,z,radius,cut:j===3});
      }
      const figure=(sky+Math.floor(id/4))%4;
      reserve.forEach(([x,y,z],wing)=>deck.push({
        x:x*side,y:figure%2?-y:y,z,radius:.126,wing,side,leg,figure,
      }));
      deck.push({x:.12*side,y:.04,z:-.235,radius:.142},inlet);
    }
  };
  route.build(seed);
  return route;
}
