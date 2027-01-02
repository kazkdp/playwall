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
const refrain=[[0,'pull'],[4,'glide'],[16,'pull'],[20,'glide']];
export const sections=[
  [0,'intro',[[0,'watch'],[8,'pull'],[16,'glide']]],
  [24,'chorus1',refrain],
  [56,'swim',[[0,'flap'],[16,'wiggle'],[32,'grow']]],
  [104,'bubbles',[[0,'show'],[8,'rescue'],[16,'pop'],[32,'sweep']]],
  [152,'fish',[[0,'warn'],[8,'lean'],[16,'lean'],[24,'hold'],[32,'lean']]],
  [192,'chorus2',[...refrain,[32,'circles'],[40,'tiny']]],
  [240,'deep',[[0,'tiny'],[12,'look'],[28,'fin']]],
  [272,'shark',[[0,'sprint'],[24,'glide'],[31,'stuck'],[36,'escape']]],
  [312,'whale',[[0,'shadow'],[6,'tiny'],[10,'freeze'],[12,'inspect'],[22,'slip'],[28,'sneeze']]],
  [344,'combination',[[0,'trapped'],[16,'help'],[24,'rescue'],[32,'pop']]],
  [392,'finalchorus',[...refrain,[32,'wave'],[48,'lastPull'],[56,'glide']]],
  [456,'finale',[[0,'high-five']]],
].map(([beat,name,turns],i,rows)=>{
  const until=rows[i+1]?.[0]??END;
  return {beat,until,name,turns,start:tempo.seconds(beat),end:tempo.seconds(until)};
});
export function sectionAt(b){
  for(const s of sections)if(b>=s.beat&&b<s.until)return s;
}
export function chorusBeat(b){
  for(const start of [24,192,392])if(b>=start&&b<start+32)return (b-start)%16;
  // The last two strokes are spaced two seconds apart in the recording.
  return b>=440&&b<456?(b-440)/2:-1;
}
export const finalOffer=456;
export const phrases=sections.flatMap(s=>s.turns.map(([k,pose])=>({type:'pose',start:s.beat+k,section:s.name,pose})));
export function phraseAt(b){
  let i=phrases.length-1;
  while(i>0&&phrases[i].start>b)i--;
  return phrases[i];
}

// Four gestures. The second yellow fish shares the third warning.
const passes=[[82,1,0],[86,-1,2],[90,1,1],[91,1,5],[94,-1,4]];
export const fish=passes.map(([time,side,model],i)=>{
  const arrival=time*2,follower=model===5;
  const warn=follower?176:arrival-4;
  return {type:'fish',side,model,follower,arrival,warn,start:arrival-(follower?6.15:5.8),
    lean:warn+1.46,cross:arrival-3,recover:arrival+1.9,end:arrival+4.6,
    size:follower?.50:model===4?.79:.9,channel:i%3};
});
export const directions=fish.filter(f=>!f.follower).map(pass=>({
  start:pass.warn,end:pass.arrival+(pass.warn===176?3.5:1.85),side:-pass.side,pass,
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
function cluster(t,pattern){
  const spot=pattern==='stream'?
    [[.125,.36,.33],[.185,.278,.36],[.247,.195,.385],[.311,.111,.37]]:
    [[.16,.36,.325],[.305,.277,.38],[.304,.096,.37],[.144,.148,.39]];
  for(let i=0;i<4;i++)for(const side of [-1,1]){
    const [x,drop,reach]=spot[i],until=(t+5.75)*2;
    bubbles.push({type:'bubble',pattern,arrival:2*t+.5+2.48*i,lane:side*x,drop,reach,
      hand:side,radius:.071+.004*i,side,free:true,start:2*t-1.95+i*.09,settle:t*2,until,end:until+2.5});
  }
}
rescue(44,56,60,'friend',1);
cluster(60,'wall');
cluster(68,'stream');
rescue(170,184,188,'bop',-1);
cluster(188,'sneeze');

export const turnOut=[154,157],turnHome=[190,192];
export const accents=[8,12,16,24,26,28,40,42,44,56,60,64,72,88,104,120,136,160,192,208,224,240,262,344,356,376,392,408,440,444,448];
export const scenery={channel:[8,100],deep:[232,266],sunrise:[340,354]};
export const vocals=[[3.8,51.9],[95.7,152.05],[171.85,180],[195.7,228.05]].map(([a,z])=>[a*2,z*2]);
export function canSpeak(b,duration,ranges=vocals){
  const end=tempo.beat(tempo.seconds(b)+duration);
  return !ranges.some(([a,z])=>b<z&&end>a);
}
// Dry three-second slots. Slot zero invites the player off the clock.
// The singer goes straight from "fin" to "paddle", so Bop just reacts.
export const calls=[
  [.25,'watch',2.84],[52.25,'friend',1.94],[76.15,'fish',2.15],
  [152.35,'phew',1.59],[156.15,'whisper',2.76],[161,'freeze',.98],
  [180.3,'help',2.53],[228.3,'five',2.26],
].map(([t,voice,duration],i)=>({type:'voice',start:t*2,voice,duration,from:3*(i+1)}));
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
