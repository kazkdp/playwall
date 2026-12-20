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
  // The metal tilts to show its face. Keep the flight line straight.
  if(a.line && b.quick)return out.lerpVectors(a.center,b.center,u);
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

// Sky coordinates describe the line seen through the window. Each row
// visits both sides of it and changes altitude before the shoulder turn.
// The first gate is shared only on launch. Entries from a tunnel keep
// flying into the new sky, including when Free Flight wraps the deck.
export const worlds=['Kite Orchard','Rainbell Gorge','Sunset Kilns','Aurora Sound'];
export const routes=16;
export const flightPace=.75;
export const lineSeconds=.2;
export const exitDistance=1.38;
const opening={x:0,y:0,z:-.30,radius:.136};
// A single bank has a low entry, two climbing gates, a crest and a
// descending exit. Sample it in steering space first. The last two
// gates already carry the hand out towards the chosen shoulder.
const orchard=[[-.724,-.59],[-.61,.43],[.02,.66],[.66,.43],[.64,-.585]];
const gorge=[[-.69,-.64],[-.59,.49],[.035,.66],[.69,.41],[.57,-.64]];
const kilns=[[-.70,-.59],[-.67,.44],[-.05,.66],[.59,.43],[.68,-.62]];
const sound=[[-.68,-.66],[-.58,.48],[.04,.65],[.68,.43],[.61,-.64]];
const sweeps=[orchard,gorge,kilns,sound];
// The first push dives away from the pane. Out of a stream the second
// gate carries on into the distance, then the bank rolls back towards us.
const diveDepth=[-.57,-.88,-.97,-.87,-.61];
const returnDepth=[-.97,-.86,-.94,-.70,-.51];
// A closed shoulder gets a continuous return around the other half
// of the sky, keeping the same entry and homeward direction.
const skyBank=[[.57,.48,-.29],[-.11,.62,-.42],[-.71,.01,-.65],
  [-.18,-.64,-.84],[.52,-.45,-.91]];
// Unused slots after a short shoulder turn, from the pane to the home dive.
export const shortReturns={
  2:[[.60,.64,-.295],[-.08,.65,-.48],[-.77,.29,-.56],[-.57,-.68,-.59]],
  3:[[.28,.64,-.31],[-.77,.29,-.55],[-.57,-.68,-.59]],
};
// The deck contains landmarks and turns. A straight is sampled to fit
// the available projected span. Its gates share depth, so a single
// sideways stroke (or lift) crosses every plane without steering in Z.
export function course(seed=0){
  const deck=[],legs=[];
  let first;
  function route(i){return i===0?opening:i===1?first:deck[i%deck.length];}
  route.seed=seed;
  route.legs=legs;
  route.world=lap=>(seed+lap)%4;
  for(let leg=0;leg<4;leg++){
    const sky=route.world(leg),variation=seed?(seed*5+leg*3)%16:0;
    const side=(sky%2?-1:1)*(variation&8?-1:1);
    const lift=(sky===1 || sky===2?-1:1)*(variation&1?-1:1);
    const figure=(lift<0?1:0)+(variation&4?2:0);
    legs.push({sky,variation,side,lift,figure});
  }
  function build(leg,line,room){
    const info=legs[leg],{sky,variation,side,lift,figure}=info;
    info.first=deck.length;
    info.line=line;
    info.room=room;
    const depths=leg?returnDepth:diveDepth;
    deck.push({x:.13*side,y:-.69*lift,z:-.84,radius:.127,bank:leg,side});
    const across=sky%2===0;
    const from=across?1:0,to=across?3:1;
    for(let j=0;j<sweeps[sky].length;j++){
      if(line && j===from){
        for(let k=0;k<line;k++){
          const u=2*k/(line-1)-1;
          deck.push({x:(across?.77*u:-.58)*side,y:(across?.44:.68*u)*lift,
            z:across && leg?-.91:-.97,radius:.104,
            bank:leg,side,line:true,quick:k>0,landmark:across && k===Math.floor(line/2)});
        }
        if(!leg && !j)first=deck[1];
        j=to;
        continue;
      }
      const [x,y]=sweeps[sky][j];
      const offset=(variation&2) && j>0 && j<4 && depths[j]>-.97 ? .052 : 0;
      const row={x:x*side,y:y*lift,z:depths[j]+offset,radius:.116,
        bank:leg,side,cut:j===2,landmark:j===2};
      if(!j){
        if(!leg)first={...row,z:line?(line===3?-.82:-.69):row.z};
        row.x=(line?-.64:-.55)*side;
        row.z=returnDepth[0];
      }
      deck.push(row);
    }
    deck.at(-1).split=true;
    // No empty slots to fill when only a pair fits. Keep a complete
    // second sky curve when the scan rules out both shoulders.
    const n=room || skyBank.length;
    for(let wing=0;wing<n;wing++){
      const [x,y,z]=skyBank[wing];
      deck.push({x:x*side,y:y*lift,z,radius:.116,wing,side,leg,figure,split:wing===n-1});
    }
    deck.push({x:.66*side,y:.61*lift,z:-.49,radius:.124,bank:leg,side,home:true,figure});
    info.count=deck.length-info.first;
    deck.push({...inlet,leg});
  }
  // Fit once per change of layout before the first crossing. Once the
  // clock starts, a late scan can move a lane but cannot renumber it.
  route.fit=(horizontal,vertical,wings)=>{
    let changed=false;
    for(let i=0;i<legs.length;i++){
      const info=legs[i],n=info.sky%2?vertical:horizontal;
      const line=n>=3?n:0,room=wings?.count(i)??0;
      if(!changed && info.line===line && info.room===room)continue;
      if(!changed)deck.length=info.first??0;
      changed=true;
      build(i,line,room);
    }
    route.total=deck.length;
  };
  route.fit(0,0);
  return route;
}
