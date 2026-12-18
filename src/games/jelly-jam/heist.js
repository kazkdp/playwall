// One unit is about the width of Pip. Coordinates are relative to the
// counter top, with +Z pointing towards the baker.
export const clamp=(x,min=0,max=1)=>Math.max(min,Math.min(max,x));
export const mix=(a,b,t)=>a+(b-a)*t;
export const smooth=t=>clamp(t)**2*(3-2*clamp(t));
export const distance=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
export const point=(x,y,z)=>({x,y,z});
export const lerp=(a,b,t)=>point(mix(a.x,b.x,t),mix(a.y,b.y,t),mix(a.z,b.z,t));

export function counterLayout(w,h,eye=.24,glass=-.018) {
  const s=Math.min(.222,w/4.22,h/2.58,(w-.19)/3.48);
  const x=Math.min(0,w/2+.045-.227-1.32*s);
  const y=clamp(eye-.41,-h/2+.49*s,h/2-2.05*s);
  return {x,y,z:.074+.416*s,s,glass};
}
const start=side=>point(side*1.26,.41,0);
const miniCount=5;

export function heist(layout,sound=()=>{}) {
  const s={layout,phase:'',age:0,time:0,duration:0,round:0,matches:0,
    you:0,pip:0,started:false,triedSplit:false,side:-1,plate:.34,previousPlate:.34,
    body:start(-1),dough:point(.34,.27,.48),carrying:false,
    babies:Array.from({length:miniCount},()=>point(0,0,0)),carrier:0,
    popTimes:Array(miniCount).fill(-10),stretch:point(0,0,0),tension:0,
    event:'',stamp:-10,contact:null,outcome:'',lastWin:'',winner:'',
    saves:0,blocks:0,splits:0,steals:0,recoveries:0,decoys:0};
  let attack,away,plateGoal=s.plate,hold,release,lootStart,splitStart;
  let grabAge=0,lost=0,ignore=null,entrance;

  function enter(phase,duration) {
    s.phase=phase;s.age=0;s.duration=duration;
  }
  function event(kind) {
    s.event=kind;s.stamp=s.time;
    sound(kind);
  }
  function next(hands) {
    // Roll the next plate towards the less guarded end. Staying on top
    // of the last plate is a poor defence, even against a single thief.
    const preferred=s.round ? -s.side : -1;
    const guard=hands.flatMap(h=>h.points).filter(p=>
      Math.abs(p.y-.48)<1 && p.z>-.72 && p.z<1.04 && Math.abs(p.x)<2);
    const gap=side=>guard.reduce((best,p)=>Math.min(best,Math.abs(side-p.x)),2);
    s.side=gap(preferred)<gap(-preferred)?-preferred:preferred;
    s.previousPlate=s.plate;
    // Choose before the lunge. Once Pip commits, a hand placed in
    // his way always stops him. Leave the centre free for a long run.
    if(!s.round)plateGoal=.34;
    else if(guard.length) {
      const edge=Math.max(...guard.map(p=>p.x*s.side));
      plateGoal=s.side*clamp(edge+.79,-.39,.86);
    }
    else plateGoal=s.side*[.64,.49,-.43][s.round%3];
    attack=point(plateGoal+.10*s.side,.41,.016);
    away=start(s.side);
    entrance=s.body;
    s.carrying=false;
    s.outcome='';s.contact=null;s.winner='';
    s.tension=0;s.stretch=point(0,0,0);
    hold=release=ignore=null;
    enter('peek',s.started?1.07:1.61);
  }
  function reset(hands) {
    s.you=s.pip=0;s.started=false;s.round=0;s.triedSplit=false;
    next(hands);
  }
  function settle(outcome) {
    const win=outcome!=='stolen';
    s.outcome=outcome;
    release={body:s.body,dough:s.dough,small:s.phase==='scatter',pull:s.stretch};
    if(win) {
      s.you++;s.saves++;
      if(outcome==='blocked') s.blocks++; else s.recoveries++;
    } else if(s.started) {s.pip++;s.steals++;}
    s.round++;
    s.carrierHit=release.small;
    s.carrying=false;
    hold=null;
    enter('result',1.15);
    event(outcome);
  }
  function split() {
    s.splits++;
    s.triedSplit=true;
    splitStart={body:point(s.body.x+s.stretch.x*.5,s.body.y+s.stretch.y*.5,s.body.z+s.stretch.z*.5),dough:s.dough};
    s.tension=0;s.stretch=point(0,0,0);
    s.popTimes.fill(-10);
    s.carrier=[3,0,2,4,1][(s.splits-1)%miniCount];
    ignore=hold?.id;
    hold=null;
    s.carrying=true;
    for(let i=0;i<miniCount;i++)s.babies[i]=splitStart.body;
    enter('scatter',3.08);
    event('split');
  }
  function scatter(hands) {
    const t=s.age,fan=smooth(t/.62);
    const loose=hands.filter(h=>h.id!==ignore||!h.closed);
    if(!hands.some(h=>h.id===ignore&&h.closed))ignore=null;
    for(let j=0;j<miniCount;j++) {
      // One visible switch. The pastry always stays with its carrier.
      const buddy=s.carrier<2?s.carrier+1:s.carrier-1;
      const crossing=smooth((t-1.14)/.85);
      const dest=j===s.carrier?buddy:j===buddy?s.carrier:j;
      const stop=(mix(j,dest,crossing)-2)*.594;
      const step=t*5+j*1.57;
      const target=point(stop+.096*Math.sin(step),.182+.105*Math.abs(Math.cos(step)),.065+.115*(j%2));
      if(j===s.carrier)target.y+=.438*Math.sin(Math.PI*crossing);
      const baby=lerp(splitStart.body,target,fan);
      baby.y+=Math.sin(Math.PI*fan)*(.39+.074*(j%3));
      s.babies[j]=baby;
    }
    s.body=s.babies[s.carrier];
    const carried=point(s.body.x,s.body.y+.334,s.body.z+.052);
    s.dough=lerp(splitStart.dough,carried,fan);
    s.dough.y+=.54*Math.sin(fan*Math.PI);
    if(t>.49) {
      for(const hand of loose) {
        const hit=p=>hand.points.some(q=>distance(p,q)<.244+hand.pad);
        if(hit(s.body)||hit(s.dough)) {
          s.contact=hand.point;
          settle('caught');
          return;
        }
        for(let j=0;j<miniCount;j++) {
          if(t-s.popTimes[j]>.6 && hit(s.babies[j])) {
            s.popTimes[j]=t;s.decoys++;sound('pop');
          }
        }
      }
    }
    if(t>=s.duration)settle('stolen');
  }
  function touch(h) {
    const hit=h.points.find(q=>Math.hypot(q.x-s.body.x,(q.y-s.body.y)*1.03,(q.z-s.body.z)*1.11)<.437+h.pad);
    if(hit)return hit;
    if(s.carrying)return h.points.find(q=>distance(q,s.dough)<.3+h.pad);
  }
  function begin(h,p) {
    s.started=true;
    s.contact=p;
    hold={id:h.id,body:s.body,dough:s.dough,phase:s.phase,age:s.age,duration:s.duration};
    h.buzz?.(.22,28);
    enter('press',.27);
    event('press');
  }
  function handleContact(dt,hands) {
    const hand=hands.find(h=>h.id===hold.id);
    // At match point Pip tries the trick himself if the player has
    // only used open hands. Everyone gets to discover the hidden chase.
    const finish=()=>{
      if(s.you===2&&!s.triedSplit) split();
      else settle(s.carrying?'rescued':'blocked');
    };
    if(s.phase==='press') {
      if(hand?.closed) {
        hold.anchor=hand.point;
        lost=grabAge=0;
        enter('pull',2.6);
        event('grip');
      } else if(s.age>=s.duration)finish();
      return;
    }
    // Don't turn a missing wrist into a huge pull or a free point.
    if(!hand || distance(hand.point,hold.anchor)>1.85) {
      lost+=dt;
      if(lost<.13)return;
      Object.assign(s,{body:hold.body,dough:hold.dough,phase:hold.phase,age:hold.age,
        duration:hold.duration,stretch:point(0,0,0),tension:0,contact:null});
      hold=null;
      return;
    }
    lost=0;
    if(!hand.closed || s.age>s.duration) {finish();return;}
    const a=hold.anchor,b=hand.point;
    const limit=clamp(.123/layout.s,.51,.81);
    const pull=point(clamp(b.x-a.x,-1.62-s.body.x,1.62-s.body.x),
      clamp(b.y-a.y,-.27,.93),clamp(b.z-a.z,-.19,.81));
    s.stretch=lerp(s.stretch,pull,1-Math.exp(-dt*29));
    s.tension=clamp(Math.hypot(s.stretch.x,s.stretch.y,s.stretch.z)/limit);
    if(s.tension>.97)grabAge+=dt;else grabAge=0;
    if(grabAge>=.04)split();
  }
  function move(hands) {
    const t=s.age,u=clamp(t/s.duration);
    const feint=s.started && s.round%2===1;
    if(s.phase==='peek') {
      s.plate=mix(s.previousPlate,plateGoal,smooth(t/.51));
      const fake=feint ? .29*Math.sin(Math.PI*smooth((u-.14)/.61)):0;
      const across=smooth(t/.45);
      s.body=lerp(entrance,away,across);
      s.body.x-=s.side*fake;
      s.body.y+=(Math.abs(entrance.x-away.x)>1 ? .404:.105)*Math.sin(Math.PI*across);
      if(t>=s.duration) enter('dash',s.started?1.13:1.52);
    } else if(s.phase==='dash') {
      s.body=lerp(away,attack,smooth(u));
      const high=feint ? .376:.106;
      s.body.y+=high*Math.sin(Math.PI*u)+.079*Math.abs(Math.sin(3*Math.PI*u));
      if(t>=s.duration) {
        s.carrying=true;lootStart=s.dough;
        enter('loot',s.started?1.48:2.41);
        event('snatch');
      }
    } else if(s.phase==='loot') {
      s.body=lerp(attack,away,smooth((u-.16)/.84));
      s.body.y+=.092*Math.abs(Math.sin(u*4*Math.PI));
      const held=point(s.body.x-s.side*.153,s.body.y-.136,s.body.z+.409);
      s.dough=lerp(lootStart,held,smooth(t/.3));
      s.dough.y+=.19*Math.sin(Math.PI*clamp(t/.3));
    }
    if(!s.carrying) s.dough=point(s.plate,.282,.483);
    if(s.phase==='peek' && s.age<.43)return;
    if(s.phase==='loot' && s.age>.25 && s.you===2 && !s.triedSplit) {
      split();return;
    }
    // A closed hand has priority over a poke. A pinch can start
    // just after contact, so a grab isn't swallowed by the initial poke.
    let best=null;
    for(const h of hands) {
      const hit=touch(h);
      if(hit && (!best || h.closed))best={h,hit};
    }
    if(best)begin(best.h,best.hit);
    if(s.phase==='loot' && s.age>=s.duration)settle('stolen');
  }
  function result(hands) {
    const t=s.age,u=clamp(t/s.duration);
    const win=s.outcome!=='stolen';
    const recoil=smooth(t/.46);
    s.tension*=.83;
    s.stretch=lerp(release.pull,point(0,0,0),smooth(t/.24));
    if(win) {
      s.body=lerp(release.body,away,recoil);
      s.body.y+=.43*Math.sin(Math.PI*recoil);
      s.dough=lerp(release.dough,point(s.plate,.282,.483),recoil);
      s.dough.y+=(s.outcome==='blocked' ? .12:.49)*Math.sin(Math.PI*recoil);
    } else {
      s.body=lerp(release.body,away,recoil);
      s.dough=lerp(release.dough,point(s.body.x,s.body.y+.03,.382),smooth(t/.27));
    }
    if(u<1)return;
    if(s.you===3||s.pip===3) {
      s.matches++;
      s.winner=s.you===3?'you':'pip';s.lastWin=s.winner;
      enter('cheer',2.68);
      event(s.winner==='you'?'bell':'laugh');
    } else next(hands);
  }
  function step(dt,hands) {
    dt=clamp(dt,0,.05);
    s.age+=dt;s.time+=dt;
    if(s.phase==='cheer') {
      if(s.age>=s.duration)reset(hands);
    } else if(s.phase==='result')result(hands);
    else if(s.phase==='scatter')scatter(hands);
    else if(s.phase==='press'||s.phase==='pull')handleContact(dt,hands);
    else move(hands);

  }
  next([]);
  return {state:s,step};
}
