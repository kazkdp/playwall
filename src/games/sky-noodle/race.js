import { routes, stride } from './circuit.js';
import { breakoutSeconds, rushSeconds, tunnelCount } from './rush.js';

export const modes=['Grand Circuit','Sprint','Adventure','Free Flight'];
export const lengths=[4,1,2,0];
const saveKey='playwall.sky-noodle.circuit.v1';
const clamp=(x,min,max)=>Math.min(max,Math.max(min,x));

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
  function save(r){
    try {
      storage?.setItem(saveKey,JSON.stringify({mode:r.mode,seed:r.seed,records:[...times.values()]}));
    } catch {}
  }
  return {
    seed:Number.isInteger(data.seed)?clamp(data.seed,0,routes-1):0,
    mode:Number.isInteger(data.mode)?clamp(data.mode,0,3):0,
    get:key=>times.get(key),save,
    set(r,key){
      times.delete(key);
      times.set(key,{key,splits:r.splits.slice()});
      if(times.size>48)times.delete(times.keys().next().value);
      save(r);
    },
  };
}

export function competition(route,space,width,storage){
  const book=records(storage);
  route.build(book.seed);
  const r={
    seed:book.seed,mode:book.mode,legs:lengths[book.mode],phase:'ready',
    tab:0,fill:0,offset:Math.min(.34,width*.33),age:0,
    get ended(){return this.phase==='win' || this.phase==='out';},
    get timed(){return this.phase==='race';},
  };
  let key,record,budgets,latched=0;
  function reset(){
    Object.assign(r,{phase:'ready',tab:0,fill:0,age:0,left:0,raw:0,best:0,
      stars:0,newBest:false,changed:false,chain:0,splits:[],delta:null,splitAge:10,leg:0,
      reward:0,rewardAge:10,perfect:false,bonus:0,cut:false});
    latched=0;
  }
  reset();

  // Both tabs are flown to with Pip using ordinary steering. No extra
  // pinch, ray, gaze, headset gesture or controller mapping.
  function select(s,dt){
    if(r.phase!=='ready')return false;
    const p=s.pilot;
    const side=Math.sign(p.x);
    const valid=s.hand && !s.recalling && !s.adjusting && !s.press &&
      Math.abs(p.z)<.21 && Math.abs(p.y)<.115*space.scale &&
      Math.abs(Math.abs(p.x)-r.offset)<.098*space.scale;
    const tab=valid?side:0;
    if(!tab || tab!==r.tab)r.fill=0;
    if(Math.abs(p.x)<r.offset*.48 || side!==latched)latched=0;
    r.tab=tab;
    if(!tab)return false;
    if(latched){r.fill=1;return false;}
    r.fill=Math.min(1,r.fill+dt/.52);
    if(r.fill<1)return false;
    latched=tab;
    if(tab<0){
      r.mode=(r.mode+1)%modes.length;
      r.legs=lengths[r.mode];
    }else{
      r.seed=(r.seed+1)%routes;
      route.build(r.seed);
    }
    book.save(r);
    s.events.push('choose');
    return true;
  }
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
  return {state:r,advance,reset,hit,select};
}
