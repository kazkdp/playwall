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
const refrain=[[0,'left'],[8,'right'],[16,'crawl'],[24,'left'],[32,'right'],[40,'crawl']];
export const sections=[
  [0,'intro',[[0,'turn'],[2,'left'],[6,'right'],[10,'left'],[16,'right']]],
  [24,'chorus1',refrain],
  [72,'swim',[[0,'crawl'],[8,'left'],[16,'crawl'],[24,'right'],[32,'breaststroke']]],
  [112,'bubbles',[[0,'left'],[8,'right'],[16,'drum'],[32,'free']]],
  [160,'fish',[[0,'left'],[6,'right'],[12,'left'],[18,'right'],[24,'left']]],
  [192,'chorus2',refrain],
  [240,'deep',[[0,'left'],[12,'right'],[24,'scatter'],[28,'fin']]],
  [272,'shark',[[0,'look'],[6,'turn'],[10,'sprint'],[30,'stuck'],[36,'escape']]],
  [312,'whale',[[0,'shadow'],[6,'sleep'],[8,'quiet'],[10,'freeze'],[12,'inspect'],[22,'slip'],[28,'sneeze']]],
  [344,'combination',[[0,'free'],[12,'right'],[20,'left'],[28,'right'],[36,'left'],[44,'release']]],
  [392,'finalchorus',refrain],
  [440,'finale',[[0,'free'],[12,'turn'],[16,'high-five']]],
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
export const finalOffer=456;
export const phrases=sections.flatMap(s=>s.turns.map(([k,pose])=>({type:'pose',start:s.beat+k,section:s.name,pose})));
export function phraseAt(b){
  let i=phrases.length-1;
  while(i>0&&phrases[i].start>b)i--;
  return phrases[i];
}

// All authoring times below are reference seconds. Store only beats at runtime.
// Model numbers identify bundled skins. Slot 5 is a second butterflyfish.
const beat=t=>t*2;
const passes=[
  [26.5,1,0],[30.5,-1,1],
  [82,1,0],[85,-1,2],[88,1,1],[88.75,1,5],[91,-1,3],[94,1,4],
  [98.5,1,2],[102.5,-1,0],[110.5,1,3],[114.5,-1,1],
  [180.5,-1,4],[184.5,1,2],[188.5,-1,3],[192.5,1,0],
  [198.5,1,1],[202.5,-1,4],[210.5,1,0],[214.5,-1,2],
];
export const fish=passes.map(([time,side,model],i)=>{
  const arrival=beat(time),rush=time>=82&&time<=94,follower=model===5;
  const warn=follower?beat(86):arrival-(rush?4:5);
  return {type:'fish',side,model,follower,arrival,warn,start:arrival-(rush?5.8:6.1),
    lean:warn+1.46,cross:arrival-3,recover:arrival+1.9,end:arrival+4.6,
    size:follower?.50:i<2?.81:model===4?.79:.9,channel:i%3};
});

export const bubbles=[],directions=[];
function pop(pattern,time,side,x,drop,reach=.36,radius=.08,lead=1.7){
  const arrival=beat(time);
  const e={type:'bubble',pattern,arrival,lane:side*x,drop,reach,hand:side,radius,side,
    start:arrival-beat(lead),end:arrival+3.6,prepare:arrival-1.42,
    strike:arrival-.45,release:arrival+.31,recover:arrival+1.03};
  bubbles.push(e);
  return e;
}
// One gesture spans a whole group, even when two fish share its lane.
function point(time,side,duration,pattern,pass){
  const start=beat(time),end=beat(time+duration);
  const cue={start,end,side,pattern,pass,fade:Math.min(end-.4,start+(pattern==='triple'?5.25:2.65))};
  directions.push(cue);
}
function triple(t,side){
  const pass=fish.find(f=>f.warn===beat(t));
  point(t===8?8.36:t,side,4,'triple',pass);
  for(let i=0;i<3;i++)pop('triple',t+1+i,side,[.292,.32,.27][i],.292-.10*i).pass=pass;
}
function chain(t,side,count,pattern){
  point(t-.96,side,count*.5+1.22,pattern);
  for(let i=0;i<count;i++){
    const u=i/(count-1);
    pop(pattern,t+.5*i,side,.153+.162*u+.067*Math.sin(Math.PI*u),.405-.319*u,
      .35+.035*Math.sin(Math.PI*u),.071,1.66);
  }
}
function cluster(t,key){
  // All eight are available together. Give each a nominal demonstration beat
  // so a test hand can traverse the wall, in either order.
  const spot=[[.16,.36,.325],[.305,.277,.38],[.304,.096,.37],[.144,.148,.39]];
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    const [x,y,z]=spot[i],e=pop(key,t+.25+1.24*i,side,x,y,z,.071+.004*i);
    e.free=true;e.start=beat(t-1.56)+i*.09;e.settle=beat(t);e.until=beat(t+(key==='wall'?6:5));
    e.end=e.until+3.6;e.prepare=e.start;e.recover=e.until;
  }
}
for(const side of [-1,1]){
  const t=side<0?2:4;
  point(t-.96,side,1.96,'big');pop('big',t,side,.249,.209,.372,.112,t===2?2:1.65);
}
triple(5,-1);triple(8,1);
for(const s of sections)if(s.chorus)for(const k of [0,12]){
  triple(s.beat/2+k,-1);triple(s.beat/2+k+4,1);
}
chain(41,-1,5,'stream');chain(49,1,5,'stream');
chain(57,-1,6,'chain');chain(61,1,6,'chain');
for(let i=0;i<8;i++)pop('drum',64.5+i,i%2?1:-1,.258,i%4<2?.322:.145);
cluster(72,'wall');
for(const f of fish)if(f.warn>=160&&f.warn<192&&!f.follower)
  point(f.warn/2,-f.side,f.arrival===176?3:2.95,'dodge',f);
chain(122,-1,5,'light');chain(128,1,5,'light');
cluster(172,'sneeze');
for(let i=0;i<4;i++)triple(178+4*i,i%2?-1:1);
cluster(220,'final');
directions.sort((a,b)=>a.start-b.start);
for(let i=1;i<directions.length;i++)directions[i-1].end=Math.min(directions[i-1].end,directions[i].start);
export function cueAt(b){
  for(const d of directions)if(b>=d.start&&b<d.end)return d;
}
bubbles.sort((a,b)=>a.start-b.start);
export const turnOut=[.95,2.71],turnHome=[452,454.9];
export const accents=[4,8,12,18,24,48,72,88,104,112,128,144,160,192,216,240,262,344,356,372,388,392,416,440,446,452];
export const scenery={channel:[68,111],deep:[238,258],sunrise:[340,354]};

// Sung phrases in the game edit. Reserve them for the singer when
// considering ad libs. Required movement directions still take priority.
export const vocals=[
  [12,28],[36,55.35],[56.4,59.5],[96,112],[128,144.5],
  [172,176],[196,223.6],[225.8,228],
].map(([a,z])=>[beat(a),beat(z)]);
export const missingVoices=[['catch',272,277]];
export function canSpeak(b,duration=1.78,ranges=vocals){
  const end=tempo.beat(tempo.seconds(b)+duration);
  for(const [a,z] of ranges)if(b<z&&end>a)return false;
  return true;
}
// Short direction fragments for the groups. Full "lean" lines in the rush.
export const calls=[
  [68.5,'swim',1.60],[105.85,'both',.78],[110.6,'pop',.58,.77],
  [144,'pop'],[278.35,'swim',.76,.75],
  [309,'laugh',.78],[322,'freeze',.88],[343,'laugh',.78],[387,'both',1.55],[448,'done',1.55],[456,'five',.64],
  ...directions.flatMap(d=>{
    const word=d.side<0?'left':'right';
    if(d.pattern==='dodge')return [[d.start,word]];
    if(d.pattern==='triple'&&d.start<24)return [0,2,4].map(k=>[d.start+k,word,.54,1]);
    // A single prompt per group leaves the sung refrain audible.
    // Anticipate the downbeat when the singer comes in on the arrow.
    // Keep the original reach and shoulder timings on the beat.
    const sung=chorusBeat(d.start)>=0&&!canSpeak(d.start,.54);
    const lead=sung?1.5:d.pattern==='stream'?1.35:0;
    return [[d.start-lead,word,.54,1]];
  }),
].map(([start,voice,duration=1.78,trim=0])=>({type:'voice',start,voice,duration,trim}))
  .sort((a,b)=>a.start-b.start);
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
