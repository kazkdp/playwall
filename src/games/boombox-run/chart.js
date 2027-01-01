// Zero-based beats. For a recorded master set the last beat, then add measured
// [beat, seconds] anchors (including the end) to override the constant tempo.
export const BPM=120, END=128;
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

// [appear, spoken warning, glass crossing, shoulder, exit, passing side, mesh].
export const fish=[
  [95.5,100,103,106,110.6,1,0],
  [108.5,111,114,117,121.6,-1,1],
].map(([start,warn,cross,arrival,end,side,model])=>({type:'fish',start,warn,cross,arrival,end,side,model}));

export const phrases=[
  [0,'meet','wave'],[4,'meet','raise'],[10,'meet','copy'],
  [23,'meet','turn'],[27,'meet','beckon'],[32,'swim','slow'],
  [40,'swim','crawl'],[48,'swim','breaststroke'],[56,'swim','crawl'],
  [64,'groove','pop'],[96,'pass','watch'],[121,'finish','turn'],[124,'finish','cheer'],
  ...fish.flatMap(f=>[[f.warn,'pass',f.side>0?'left':'right'],[f.arrival+1,'pass','relief']]),
].map(([start,section,pose])=>({type:'pose',start,section,pose})).sort((a,b)=>a.start-b.start);
export function phraseAt(b){
  let i=phrases.length-1;
  while(i>0&&phrases[i].start>b)i--;
  return phrases[i];
}

// Windows are [prepare, arrive, hold through, recover]. All motion is sampled
// from the audio playhead, including replay, so a dropped frame loses no cue.
export const moves={
  wave:[0,.7,2,4],raise:[4.4,6.8,8.6,10.4],copy:[10,10.8,22.2,23.4],
  beckon:[27,28.5,29.8,31.7],swim:[31,33,62,64],both:[47,48,55,56],
  peek:[62,63.7,65,66.8],groove:[63,65,93,95],watch:[96.15,97.32,98.92,100],
  relief:[107,108.45,109.45,110.85],laugh:[117.8,118.85,119.8,120.95],
  cheer:[122,124,126,128],copyLift:[8,11,21,24],dive:[27,32,120,124],
};
export const strength=(b,w)=>hold(b,w[0],w[1],w[2],w[3]);
export const turnOut=[23,27],turnHome=[120.5,124];
export const accents=[4,10,27,32,40,48,56,64,70,87,96,106,117,124];
export const scenery={channel:[27,62],deep:[62,96],sunrise:[117,126]};
export const reactions={splash:[36,42],pride:[87.32,87.94,88.22,88.95],shake:[93,93.52,94,94.93]};

// Reserve [first, last] vocal beats here when the owner supplies a sung take.
// Check the whole line, including ad-libs between scheduled dialogue slots.
export const vocals=[];
export function canSpeak(b,duration=1.78,ranges=vocals){
  const end=tempo.beat(tempo.seconds(b)+duration);
  for(const [a,z] of ranges)if(b<z&&end>a)return false;
  return true;
}
export const calls=[
  [2,'copy',1],[5,'up'],[10,'mirror'],[29,'swim'],[46,'both'],[64,'pop'],
  [83,'pair'],[96,'alert'],[107,'phew'],[118,'laugh'],[124,'done'],
  ...fish.map(f=>[f.warn,f.side>0?'left':'right']),
].map(([start,voice,duration=1.78])=>({type:'voice',start,voice,duration}))
  .filter(e=>canSpeak(e.start,e.duration)).sort((a,b)=>a.start-b.start);

// Lane and drop are in metres for the largest reach envelope. The palm to
// demonstrate can cross centre on a sweep. Either real hand can always play.
function pop(pattern,arrival,lane,drop,reach,hand=Math.sign(lane),travel=3,radius=.084){
  const fast=pattern==='stairs'||pattern==='rainbow';
  return {type:'bubble',pattern,arrival,lane,drop,reach,hand,radius,
    start:arrival-travel,end:arrival+3.2,side:Math.sign(lane),
    prepare:arrival-(fast?1.04:1.51),strike:arrival-(fast?.27:.46),
    release:arrival+(fast?.22:.32),recover:arrival+(fast?.93:1.17)};
}
export const PAIR=87;
function safe(pass,offset,lane,drop,reach,repeat){
  const e=pop('lean',pass.arrival+offset,-pass.side*lane,drop,reach,-pass.side,2.7,.089);
  e.pass=pass;e.repeat=repeat;
  return e;
}
export const bubbles=[
  pop('giant',70,0,.30,.405,0,5,.145),
  pop('alternate',74,-.325,.115,.366),pop('alternate',76,.313,.348,.37),
  pop('stairs',78,-.09,.391,.365),pop('stairs',79,-.19,.27,.355),pop('stairs',80,-.285,.105,.39),
  pop('rainbow',81.5,.028,.29,.39,1),pop('rainbow',82.75,.163,.092,.39),pop('rainbow',84,.311,.313,.357),
  // The butterfly opens from a shared stem into a two-hand chord.
  pop('butterfly',PAIR,-.336,.215,.371),pop('butterfly',PAIR,.336,.215,.371),
  pop('drum',90,-.238,.389,.38),pop('drum',92,.105,.388,.38),
  // First teach a solo lean. Subsequent runs also offer the reverse combo.
  safe(fish[0],-1.85,.245,.325,.31,true),safe(fish[0],0,.326,.135,.363,true),
  safe(fish[1],-1.85,.245,.325,.31,false),safe(fish[1],0,.326,.135,.363,false),
];
export const plays=(e,run)=>!e.repeat||run>1;
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
