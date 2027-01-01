// Zero-based beats. For a recorded master set the last beat, then add measured
// [beat, seconds] anchors (including the end) to override the constant tempo.
export const BPM=120, END=464;
export const clamp=x=>Math.max(0,Math.min(1,x));
export const smooth=x=>{const u=clamp(x);return u*u*(3-2*u);};
export const ramp=(b,a,z)=>smooth((b-a)/(z-a));
export const hold=(b,a,inAt,outAt,z)=>ramp(b,a,inAt)*(1-ramp(b,outAt,z));

export function beatMap(anchors=[[0,0],[END,END*60/BPM]]){
  if(anchors.length<2||anchors.some(([b,t],i)=>!Number.isFinite(b+t)||
      (i&&(anchors[i-1][0]>=b||anchors[i-1][1]>=t))))throw Error('Non-monotone beat map');
  function map(value,i){
    let k=1;
    while(k<anchors.length-1&&anchors[k][i]<value)k++;
    const a=anchors[k-1],b=anchors[k];
    return a[1-i]+(value-a[i])*(b[1-i]-a[1-i])/(b[i]-a[i]);
  }
  return {seconds:b=>map(b,0),beat:t=>map(t,1),duration:anchors.at(-1)[1]};
}
export const tempo=beatMap();

// One global beat axis. All clips, including previews, use this map.
// Local action lists are offsets from the section downbeat.
const refrain=[[0,'sway'],[8,'crawl'],[16,'bounce'],[20,'fins'],
  [24,'sway'],[32,'crawl'],[40,'bounce'],[44,'fins']];
export const sections=[
  [0,'intro',[[0,'hello'],[3,'raise'],[5,'copy'],[11,'catch'],[17,'turn'],[20,'beckon']]],
  [24,'chorus1',refrain],
  [72,'swim',[[0,'slow'],[12,'crawl'],[24,'breaststroke'],[32,'crawl']]],
  [112,'bubbles',[[0,'giant'],[8,'alternate'],[16,'stairs'],[24,'rainbow'],[32,'butterfly'],[40,'drum']]],
  [160,'fish',[[0,'watch']]],
  [192,'chorus2',refrain],
  [240,'deep',[[0,'discover'],[6,'trace'],[21,'scatter'],[27,'fin']]],
  [272,'shark',[[0,'fin'],[4,'look'],[8,'sprint'],[28,'arch'],[36,'stuck'],[39,'escape']]],
  [312,'whale',[[0,'shadow'],[6,'sleep'],[9,'quiet'],[12,'freeze'],[15,'inspect'],[22,'slip'],[28,'sneeze']]],
  [344,'combination',[[0,'laugh'],[3,'flow'],[12,'watch'],[24,'watch'],[36,'breaststroke'],[42,'release']]],
  [392,'finalchorus',refrain],
  [440,'finale',[[0,'fins'],[5,'bump'],[9,'turn'],[12,'cheer'],[16,'high-five']]],
].map(([beat,name,turns],i,rows)=>{
  const until=rows[i+1]?.[0]??END;
  return {beat,until,name,turns,start:tempo.seconds(beat),end:tempo.seconds(until),chorus:turns===refrain};
});
export function sectionAt(b){
  for(const s of sections)if(b>=s.beat&&b<s.until)return s;
}
export function chorusBeat(b){
  const s=sectionAt(b);
  return s?.chorus?(b-s.beat)%24:-1;
}
export const finalOffer=sections.at(-1).beat+16;
export const strength=(b,w)=>hold(b,w[0],w[1],w[2],w[3]);

// Approach, double take, spoken instruction, planted lean, glass, shoulder,
// release and exit. The shorter reprises retain a three-beat room crossing.
export const fish=[
  [160,161,164,165.65,168,171,173.3,175.6,1,0],
  [176,177,180,181.65,184,187,189.3,191.6,-1,1],
  [356,356.4,358,359.5,360,363,365.3,367.9,1,1],
  [368,368.4,370,371.5,372,375,377.3,379.9,-1,0],
].map(([start,notice,warn,lean,cross,arrival,recover,end,side,model])=>
  ({type:'fish',start,notice,warn,lean,cross,arrival,recover,end,side,model}));
export const phrases=[
  ...sections.flatMap(s=>s.turns.map(([k,pose])=>[s.beat+k,s.name,pose])),
  ...fish.flatMap(f=>[[f.warn,sectionAt(f.warn).name,f.side>0?'left':'right'],
    [f.arrival+1,sectionAt(f.arrival).name,'relief']]),
].map(([start,section,pose])=>({type:'pose',start,section,pose})).sort((a,b)=>a.start-b.start);
export function phraseAt(b){
  let i=phrases.length-1;
  while(i>0&&phrases[i].start>b)i--;
  return phrases[i];
}

export const moves={
  wave:[.5,1.4,2,3.5],raise:[2.5,3.6,4.4,5.7],copy:[4.8,5.6,10.6,11.45],
  beckon:[19.7,20.75,22.44,24],swim:[71.8,73,110,112],both:[95,96,103,104],
  peek:[110,111.8,112.3,113.6],groove:[113,115,157,159],
  cheer:[450,452,454.5,456],trace:[242,245,258,261],
  rush:[379.9,381,387,390],release:[385,388,390,392],
};
export const turnOut=[17,20],turnHome=[449,452];
export const accents=[3,5,16,20,24,48,72,84,96,104,112,125,147,160,192,216,240,262,344,356,368,380,392,416,440,446,452];
export const scenery={channel:[68,111],deep:[238,258],sunrise:[340,354]};
export const reactions={splash:[77,83],pride:[148.32,148.94,149.22,150.35],shake:[157.6,158,158.4,159.3]};

// [first, last) reserved for the owner's sung vocals. Adjust at master handover.
export const vocals=[];
export const missingVoices=[['shark-warning',276,280],['freeze',320,324]];
export function canSpeak(b,duration=1.78,ranges=vocals){
  const end=tempo.beat(tempo.seconds(b)+duration);
  for(const [a,z] of ranges)if(b<z&&end>a)return false;
  return true;
}
export const calls=[
  [2,'copy',1],[5,'mirror'],[69,'swim'],[93,'both'],[112,'pop'],
  [144,'pair'],[160,'alert'],[172,'phew'],[188,'laugh'],[280,'swim'],
  [341,'laugh'],[378,'both'],[452,'done'],[456,'five'],
  ...fish.map(f=>[f.warn,f.side>0?'left':'right']),
].map(([start,voice,duration=1.78])=>({type:'voice',start,voice,duration}))
  .filter(e=>canSpeak(e.start,e.duration)).sort((a,b)=>a.start-b.start);

// Metres at full reach. Hand selects Bop's demonstration only.
function pop(pattern,arrival,lane,drop,reach,hand=Math.sign(lane),travel=3.4,radius=.084){
  const fast=pattern==='drum';
  return {type:'bubble',pattern,arrival,lane,drop,reach,hand,radius,
    start:arrival-travel,end:arrival+3.6,side:Math.sign(lane),
    prepare:arrival-(fast?1.21:1.84),strike:arrival-.52,
    release:arrival+.34,recover:arrival+(fast?1.02:1.35)};
}
export const PAIR=148;
function safe(pass,offset,lane,drop,reach){
  const e=pop('lean',pass.arrival+offset,-pass.side*lane,drop,reach,-pass.side,2.7,.089);
  e.pass=pass;e.repeat=pass===fish[0];
  return e;
}
function pair(b,pattern='sweep'){
  return [-1,1].map(s=>pop(pattern,b,s*.35,.205,.357,s,3.5));
}
export const bubbles=[
  pop('giant',117,0,.16,.405,0,5,.145),
  pop('alternate',122,-.33,.145,.36),pop('alternate',125,.325,.336,.36),
  pop('stairs',130,-.073,.402,.365),pop('stairs',132,-.19,.244,.355),pop('stairs',134,-.322,.103,.369),
  pop('rainbow',138,.025,.34,.36),pop('rainbow',140,.175,.10,.36),pop('rainbow',142,.338,.34,.36),
  ...pair(PAIR,'butterfly'),
  pop('drum',153,-.295,.39,.37),pop('drum',154.55,.284,.39,.37),
  pop('drum',156.1,-.21,.235,.367),pop('drum',157.65,.195,.235,.367),
  ...fish.flatMap(f=>[safe(f,-1.86,.29,.235,.314),safe(f,0,.354,.105,.358)]),
  ...pair(214),...pair(238),
  pop('flow',349,-.31,.32,.35),pop('flow',351.3,-.16,.123,.345),
  pop('flow',353.75,.26,.227,.361),
].sort((a,b)=>a.start-b.start);
export const plays=(e,run)=>!e.repeat||run>1;
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
