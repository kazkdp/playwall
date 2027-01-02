// Zero-based beats. For a recorded master set the last beat, then add measured
// [beat, seconds] anchors (including the end) to override the constant tempo.
export const BPM=120, END=528;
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
const refrain=[[0,'pull'],[4,'glide'],[16,'pull'],[20,'glide']];
export const sections=[
  [0,'intro',[[0,'watch'],[8,'pull'],[16,'glide']]],
  [24,'chorus1',refrain],
  [56,'swim',[[0,'flap'],[16,'wiggle'],[32,'grow']]],
  [104,'bubbles',[[0,'show'],[8,'rescue'],[16,'pop'],[30,'ready']]],
  [136,'current',refrain],
  [168,'stream',[[0,'sweep']]],
  [184,'fish',[[0,'warn'],[8,'lean'],[16,'lean'],[24,'hold'],[32,'lean']]],
  [224,'chorus2',[...refrain,[32,'circles'],[40,'tiny']]],
  [272,'crossing',[[0,'showDuck'],[7,'duck']]],
  [288,'deep',[[0,'tiny'],[12,'look'],[28,'fin']]],
  [320,'shark',[[0,'sprint'],[24,'glide'],[31,'stuck'],[36,'escape']]],
  [360,'crab',[[0,'showBlock'],[7,'block']]],
  [392,'whale',[[0,'shadow'],[6,'tiny'],[10,'freeze'],[12,'inspect'],[22,'slip'],[28,'sneeze']]],
  [424,'combination',[[0,'sneezePops'],[16,'help'],[24,'rescue']]],
  [456,'finalchorus',[...refrain,[32,'wave'],[48,'lastPull'],[56,'glide']]],
  [520,'finale',[[0,'high-five']]],
].map(([beat,name,turns],i,rows)=>{
  const until=rows[i+1]?.[0]??END;
  return {beat,until,name,turns,start:tempo.seconds(beat),end:tempo.seconds(until)};
});
export function sectionAt(b){
  for(const s of sections)if(b>=s.beat&&b<s.until)return s;
}
export function chorusBeat(b){
  for(const start of [24,136,224,456])if(b>=start&&b<start+32)return (b-start)%16;
  // The last two strokes are spaced two seconds apart in the recording.
  return b>=504&&b<520?(b-504)/2:-1;
}
export const finalOffer=520;
export const phrases=sections.flatMap(s=>s.turns.map(([k,pose])=>({type:'pose',start:s.beat+k,section:s.name,pose})));
export function phraseAt(b){
  let i=phrases.length-1;
  while(i>0&&phrases[i].start>b)i--;
  return phrases[i];
}

// Four gestures. The second yellow fish shares the third warning.
const passes=[[98,1,0],[102,-1,2],[106,1,1],[107,1,5],[110,-1,4]];
export const fish=passes.map(([time,side,model],i)=>{
  const arrival=time*2,follower=model===5;
  const warn=follower?208:arrival-4;
  return {type:'fish',side,model,follower,arrival,warn,start:arrival-(follower?6.15:5.8),
    lean:warn+1.46,cross:arrival-3,recover:arrival+1.9,end:arrival+4.6,
    size:follower?.50:model===4?.79:.9,channel:i%3};
});
export const directions=fish.filter(f=>!f.follower).map(pass=>({
  start:pass.warn,end:pass.arrival+(pass.warn===208?3.5:1.85),side:-pass.side,pass,
}));
export function cueAt(b){
  return directions.find(d=>b>=d.start&&b<d.end);
}

// Time is a broad opportunity. Arrival is only a rehearsal point for tests.
export const bubbles=[];
function rescue(start,settle,end,pattern,side){
  bubbles.push({type:'bubble',rescue:true,free:true,pattern,side,hand:side,
    start:start*2,settle:settle*2,arrival:(settle+1.5)*2,until:end*2,end:end*2,
    lane:side*.128,drop:.218,reach:.39,radius:.135});
}
// Alternate lanes, with a new arrival every two beats. An individual
// target lingers for a late touch, then peels off before the next phrase.
function stream(t,pattern){
  const spots=pattern==='stream'?
    [[.125,.36,.33],[.185,.278,.36],[.247,.195,.385],[.311,.111,.37]]:
    [[.16,.36,.325],[.305,.277,.38],[.304,.096,.37],[.144,.148,.39]];
  for(let i=0;i<8;i++){
    const j=i>>1,side=(i%2?1:-1)*(pattern==='sneeze'?-1:1);
    const [x,drop,reach]=spots[j];
    const settle=t*2+i*2,until=settle+1.55;
    bubbles.push({type:'bubble',pattern,arrival:settle+.22,lane:side*x,drop,reach,
      hand:side,radius:.071+.004*j,side,free:true,start:settle-2,settle,until,end:settle+2});
  }
}
rescue(44,56,60,'friend',1);
stream(60,'wall');
stream(84,'stream');
rescue(210,224,228,'bop',-1);
stream(212.5,'sneeze');

// Bop swims in the same direction as the player. Brief returns for
// the rescue and the closing glove use the same planted stepping turn.
export const turns=[[19,23],[421,424],[453,456],[516,519.8]];
export const accents=[8,12,16,24,26,28,40,42,44,56,60,64,72,88,104,120,136,138,140,152,154,156,168,192,224,240,256,272,310,392,404,424,456,472,504,508,512];
export const scenery={channel:[8,100],deep:[264,314],sunrise:[420,434]};
export const vocals=[[3.8,51.9],[67.7,84],[111.7,136],[144,176.05],[211.85,220],[227.7,260.05]].map(([a,z])=>[a*2,z*2]);
export function canSpeak(b,duration,ranges=vocals){
  const end=tempo.beat(tempo.seconds(b)+duration);
  return !ranges.some(([a,z])=>b<z&&end>a);
}
// Dry three-second slots. Slot zero invites the player off the clock.
// The singer goes straight from "fin" to "paddle", so Bop just reacts.
export const calls=[
  [.25,'watch',2.84],[52.25,'friend',1.94],[92.15,'fish',2.15],
  [176.35,'phew',1.59],[196.15,'whisper',2.76],[201,'freeze',.98],
  [220.3,'help',2.53],[260.3,'five',2.26],
].map(([t,voice,duration],i)=>({type:'voice',start:t*2,voice,duration,from:3*(i+1)}));
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
