import { routes, stride } from './circuit.js';
import { breakoutSeconds, rushSeconds, tunnelCount } from './rush.js';

const modes=['grand','sprint','adventure','free'];
const lengths=[4,1,2,0];
const saveKey='playwall.sky-noodle.circuit.v1';
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

// Links can still start a specific run. Every ordinary wall launch uses
// the same opening, even if an older build saved an accidental choice.
export function flightOptions(search){
  const params=new URLSearchParams(search);
  const mode=modes.indexOf(params.get('skyMode'));
  const number=Number(params.get('skyRoute'));
  return {mode:mode<0?0:mode,seed:Number.isInteger(number) && number>=1 && number<=routes?number-1:0};
}

// Save just route numbers, difficulty buckets and split times. Other
// versions' records are deliberately untouched, even on a quota error.
function records(storage){
  let data={};
  try { data=JSON.parse(storage?.getItem(saveKey)) || {}; } catch {}
  const times=new Map();
  if(Array.isArray(data.records))for(const item of data.records.slice(-48)){
    if(typeof item?.key!=='string' || !Array.isArray(item.splits) ||
      !item.splits.length || item.splits.length>12 || !item.splits.every(t=>Number.isFinite(t) && t>0))continue;
    times.set(item.key,item);
  }
  function save(){
    try {
      storage?.setItem(saveKey,JSON.stringify({records:[...times.values()]}));
    } catch {}
  }
  return {
    get:key=>times.get(key),
    set(r,key){
      times.delete(key);
      times.set(key,{key,splits:r.splits.slice()});
      if(times.size>48)times.delete(times.keys().next().value);
      save();
    },
  };
}

export function competition(route,space,mode,storage){
  const book=records(storage);
  const r={
    seed:route.seed,mode,legs:lengths[mode],
    get ended(){return this.phase==='win' || this.phase==='out';},
    get timed(){return this.phase==='race';},
  };
  let key,record,budgets;
  function reset(){
    Object.assign(r,{phase:'ready',age:0,left:0,raw:0,best:0,
      stars:0,newBest:false,changed:false,chain:0,splits:[],delta:null,splitAge:10,leg:0,
      reward:0,rewardAge:10,perfect:false,bonus:0,cut:false});
  }
  reset();

  function launch(){
    space.wings.lock(r.legs || 4);
    if(!r.legs){r.phase='free';return;}
    const layout=space.measure(r.legs);
    key=r.seed+'/'+r.legs+'/'+layout.key;
    record=book.get(key);
    if(record?.splits.length!==r.legs*3)record=null;
    r.best=record?.splits.at(-1)??0;
    const forced=(r.legs-1)*(rushSeconds+breakoutSeconds);
    const pace=layout.sectors.reduce((a,b)=>a+b,0);
    r.three=+(pace*.94+forced).toFixed(1);
    r.two=+(pace*1.33+forced).toFixed(1);
    budgets=layout.sectors.map(t=>Math.round(clamp(t+1.5,16,24)));
    r.phase='race';r.left=budgets[0];
  }
  function advance(s,dt){
    r.rewardAge+=dt;r.splitAge+=dt;
    if(r.ended){r.age+=dt;return;}
    if(!r.timed)return;
    r.raw+=dt;
    if(s.rush.active || s.rush.breaking)return;
    const before=r.left;
    r.left=Math.max(0,r.left-dt);
    if(r.left<=0){
      r.phase='out';
      s.events.push('timeout');
    }else if(r.left<5 && Math.ceil(before)!==Math.ceil(r.left))s.events.push('tick');
  }
  function reward(amount){
    r.left=Math.round((r.left+amount)*1e6)/1e6;
    r.reward=amount;r.rewardAge=0;
  }
  function hit(s,q){
    if(r.phase==='ready'){
      launch();
      return;
    }
    if(!r.timed)return;
    if(q.tunnel){
      r.bonus+=.2;
      reward(.2);
      if(s.rush.hits===tunnelCount){
        r.perfect=true;
        s.events.push('perfect');
      }
      return;
    }
    // Save the sky, shoulder return and checkpoint independently. A
    // Sprint has meaningful comparisons even without a tunnel.
    const slot=q.index%stride;
    if(slot===5 || slot===10 || q.entry){
      const previous=record?.splits[r.splits.length];
      r.splits.push(r.raw);
      r.delta=previous!=null && !r.changed?r.raw-previous:null;
      r.splitAge=0;
    }
    if(!q.entry){
      const clean=q.precision>=.75;
      r.chain=clean?r.chain+1:0;
      r.cut=!!q.ruby;
      reward(1+(clean?.3:0)+(r.cut?.5:0));
      if(r.chain && r.chain%3===0)s.events.push('chain');
      return;
    }
    const i=Math.floor(q.index/stride);
    if(i+1<r.legs){
      r.leg=i+1;r.chain=0;r.bonus=0;r.checkpoint=budgets[i+1]-9;r.perfect=false;r.cut=false;
      reward(r.checkpoint);
      s.events.push('checkpoint');
      return;
    }
    r.phase='win';
    r.stars=r.raw<=r.three?3:r.raw<=r.two?2:1;
    r.newBest=!r.changed && (!r.best || r.raw<r.best);
    if(r.newBest){r.best=r.raw;book.set(r,key);}
    s.events.push('finish');
  }
  return {state:r,advance,reset,hit};
}
