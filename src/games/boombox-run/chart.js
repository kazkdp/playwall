// Zero-based musical beats. A final master can replace the buffer and supply
// measured [beat, seconds] pairs without retiming motion or contact windows.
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
  return {seconds:b=>map(b,0),beat:t=>map(t,1)};
}
export const tempo=beatMap();
export const phrases=[
  [0,'meet','wave'],[4,'meet','raise'],[12,'meet','copy'],[19,'meet','flop'],
  [21,'meet','turn'],[26,'meet','beckon'],[32,'swim','slow'],
  [40,'swim','crawl'],[48,'swim','breaststroke'],[56,'swim','crawl'],
  [64,'groove','pop'],[96,'pass','watch'],[100,'pass','left'],[107,'pass','relief'],
  [111,'pass','right'],[118,'pass','relief'],[121,'finish','turn'],[124,'finish','cheer'],
].map(([start,section,pose])=>({type:'pose',start,section,pose}));

export const calls=[
  [2,'copy'],[5,'up'],[11,'mirror'],[19,'oops'],[29,'swim'],[46,'both'],
  [64,'pop'],[83,'pair'],[96,'alert'],[100,'left'],[107,'phew'],[111,'right'],[118,'laugh'],[124,'done'],
].map(([start,voice])=>({type:'voice',start,voice}));
const pop=(arrival,side,height=0,radius=.092,travel=3)=>({
  type:'bubble',side,height,radius,start:arrival-travel,arrival,end:arrival+3.2,
});
export const PAIR=87;
export const bubbles=[
  pop(70,0,0,.12,5),pop(74,-1),pop(76,1),pop(78,-1),pop(80,1),
  pop(82,-1),pop(84,1),pop(PAIR,-1),pop(PAIR,1),
  pop(90,-1,.17),pop(92,1,-.14,.105),
];
const pass=(start,arrival,side,model)=>({
  type:'fish',start,arrival,side,model,warn:arrival-6,end:arrival+4.6,
});
export const fish=[pass(95.5,106,1,0),pass(108,117,-1,1)];
export const events=[...phrases,...calls,...bubbles,...fish].sort((a,b)=>a.start-b.start);
export const phraseAt=b=>phrases.findLast(e=>b>=e.start);
