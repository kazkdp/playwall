import { clamp } from './play.js';
import { capacity, total, nearestOpen, wheel, compress, flightTime, seat, pads, carX } from './rides.js';

export const names=['Bumbo','Wiggle','Pip'];
export function stageLayout(w,h,eyeY=.24,glass=-.018) {
  // Leave space for the pull ring to the right and the roof of the
  // highest gondola above. One unit is still one jelly spacing.
  const s=Math.min(.31,w/5.18,(w-.19)/3.85,h/3.56);
  const x=Math.min(0,w/2+.045-.228-s*1.16);
  const y=clamp(eyeY-.478,-h*.5+.48*s,h*.5-3.035*s);
  return {x,y,z:.066+.4*s,s,glass};
}
const key='playwall.jelly-park.v1';
const rows=()=>capacity.map(n=>Array(n).fill(0));
function load(storage) {
  const fresh={rows:rows(),score:0,best:0,tours:0,stars:0};
  try {
    const data=JSON.parse((storage??globalThis.localStorage)?.getItem(key));
    if (![data.best,data.tours,data.score,data.stars].every(n=>Number.isSafeInteger(n)&&n>=0&&n<1e8)) return fresh;
    if (!Array.isArray(data.rows) || data.rows.length!==3 || !data.rows.every((r,i)=>
      Array.isArray(r)&&r.length===capacity[i]&&r.every(n=>Number.isInteger(n)&&n>=0&&n<=6))) return fresh;
    return {rows:data.rows,best:data.best,tours:data.tours,score:data.score,stars:data.stars};
  } catch {return fresh;}
}
const firstTap=mask=>mask&1 ? 0 : mask&2 ? 1 : mask&4 ? 2 : -1;
const readyRide=(s,i)=>s.rows[i].includes(0);
const visits=(s,i)=>s.rows[i].filter(Boolean).length;
const destination=(s,i,aim)=>nearestOpen(i,s.rows[i],s.clock+(flightTime[i]+compress[i])*s.rate,aim);

// The gold region pays a jackpot. The blue shoulders bank off a bumper.
// A miss returns the passenger, widens the safe region and finally holds it.
export function stageDive(storage) {
  const saved=load(storage);
  const s={...saved,screen:'play',phase:'',time:0,clock:0,age:0,duration:0,
    filled:saved.rows.flat().filter(Boolean).length,target:0,last:-1,next:-1,
    chain:0,longest:0,hint:0,bounces:0,retries:0,bumps:0,record:false,
    feedback:'',stamp:0,impact:null,fire:0};
  let previous=0, queued=false, misses=0, direction=s.tours%2 ? -1 : 1, startX=0, path=[], leg=0;
  function save(){
    const {rows,best,tours,score,stars}=s;
    try {(storage??globalThis.localStorage)?.setItem(key,JSON.stringify({rows,best,tours,score,stars}));}catch{}
  }
  function enter(phase,duration=0) {
    s.phase=phase;s.age=0;s.duration=duration;
  }
  function recommend() {
    for(let n=0;n<3;n++) {
      const i=(s.last+1+n)%3;
      if(readyRide(s,i)) return i;
    }
  }
  function prepare(i) {
    s.target=i;
    if(i===1) s.slot=destination(s,i,0);
    s.held=false;
    s.hint=0;
    s.practice=visits(s,i)===0;
    s.giant=i===0 && visits(s,0)===4;
    s.color=(s.filled+s.tours*3)%6+1;
    s.next=-1;
    s.assist=false;
    s.boost=false;
    s.bank=false;
    s.retry=false;
    misses=0;
    queued=false;
    meter();
  }
  function drop(i) {
    prepare(i);
    enter('drop',s.filled===0 ? 1.07 : .68);
  }
  function meter() {
    const i=s.target;
    s.assist=misses>=2;
    const help=misses*.14;
    s.width=.31+help;
    s.safe=.73+help;
    let a;
    if (i===1) {
      // Lead the carriage, so the mark reaches centre when a tap *now*
      // would arrive at the middle of the bridge. Stick with a vacant car.
      const car=seat(1,s.slot,s.clock+(compress[1]+flightTime[1])*s.rate);
      a=car.x/(.96+Math.sign(car.x)*carX(s.slot));
    } else {
      const sweep=i===0 ? 1.55 : 1.12;
      a=-Math.cos(Math.PI*s.age*s.rate/(sweep*(1+.18*misses)))*direction;
      if (s.practice || s.assist) a=0;
      s.slot=destination(s,i,i===0 ? wheel.x+a*.9 : 1.69+a*.78);
    }
    s.cursor=s.practice||s.assist ? 0 : a;
    s.gold=Math.abs(s.cursor)<=s.width;
    s.valid=Math.abs(s.cursor)<=s.safe;
  }
  function pass(i,audio) {
    s.last=s.target;
    s.next=i;
    s.feedback='Over to '+names[i]+'!';
    s.hint=0;
    queued=false;
    enter('pass',.54+.13*Math.abs(i-s.last));
    audio?.chime?.('pass');
  }
  function launch(hit,audio) {
    const i=s.target;
    startX=hit?.dx??0;
    s.last=i;
    s.retry=!s.valid;
    s.perfect=s.gold&&!s.assist;
    s.bank=!s.gold && s.valid;
    s.boost=false;
    s.bounces++;
    leg=0;
    queued=false;
    const side=s.cursor<0 ? 0 : 2;
    path=[];
    if (s.retry) {
      s.retries++; s.chain=0; misses++;
      s.feedback='Boing! Try again';
    } else if (i===2) {
      // Spring into the castle. The second tap on Pip can add a bank
      // without withholding the seat earned on the original launch.
      path=s.perfect ? [1,side,2-side] : [side];
      s.feedback='Tap Pip again!';
    } else {
      s.feedback=s.perfect ? 'Perfect!' : s.bank ? 'Bank shot!' : 'Here we go!';
    }
    enter('squash',compress[i]);
    audio?.bounce?.(i,s.perfect,s.giant);
  }
  function boost(audio) {
    if (s.boost || s.last!==2 || s.retry || leg!==0) return;
    path.push(1);
    s.boost=true;
    s.feedback='Super bounce!';
    audio?.chime?.('boost');
  }
  function segment(duration) {
    const i=s.last;
    // The ride's clock runs continuously. Lock the actual intercept at
    // takeoff. Incoming passengers share the ride's pose after touchdown.
    s.pad=path[leg]??-1;
    s.end=s.pad>=0 ? pads[s.pad] : seat(i,s.slot,s.clock+duration*s.rate);
    enter('flight',duration);
  }
  function arrive(audio) {
    if (s.retry) {
      s.retry=false;
      enter('ready');
      meter();
      audio?.say?.(s.assist?'tap':'middle',s.last);
      return;
    }
    if (s.pad>=0) {
      s.impact=s.pad;
      s.stamp=s.time;
      s.bumps++;
      s.from=s.end;
      leg++;
      s.feedback='Bumper × '+leg;
      audio?.chime?.('pad',s.pad);
      segment(leg===path.length ? .54 : .425);
      return;
    }
    const i=s.last;
    s.rows[i][s.slot]=s.color;
    s.filled++;
    s.chain=s.perfect ? s.chain+1 : 0;
    s.longest=Math.max(s.longest,s.chain);
    s.stars+=Number(s.perfect);
    s.earned=100+leg*35+(s.perfect ? 75+25*s.chain : 0)+(s.boost?60:0)+(s.giant?50:0);
    s.score+=s.earned;
    s.completed=!readyRide(s,i);
    s.feedback=s.completed ? 'Ride full!' : s.chain>1 ? s.chain+' in a row!' : 'All aboard!';
    if(s.completed) s.fire=1.5;
    if(s.filled===total) {
      s.record=s.score>s.best;
      s.best=Math.max(s.best,s.score);
      s.tours++;
    }
    save();
    audio?.chime?.(s.completed?'win':'seat',i);
    enter('seat',s.completed ? 1.16 : .73);
  }
  function tour(i) {
    Object.assign(s,{screen:'play',rows:rows(),filled:0,score:0,stars:0,chain:0,longest:0,
      time:0,impact:null,fire:0,record:false,last:-1,bounces:0,bumps:0,retries:0,rate:1+.065*(s.tours%4)});
    direction=s.tours%2 ? -1 : 1;
    save();
    drop(i);
  }
  function step(dt,pressed,audio) {
    s.age+=dt;
    s.time+=dt;
    s.clock+=dt*s.rate;
    s.hint=Math.max(0,s.hint-dt);
    s.fire=Math.max(0,s.fire-dt);
    let held=0;
    for(let i=0;i<3;i++) if(pressed[i])held|=1<<i;
    const fresh=held&~previous;
    previous=held;
    if(s.screen==='celebrate') {
      if(s.time>=s.duration) {
        s.screen='results';
        enter('open');
      }
      return;
    }
    if(s.screen==='results') {
      if(fresh) tour(firstTap(fresh));
      return;
    }
    const bit=1<<s.target;
    if(s.phase==='drop' && !s.filled && s.age>=.29 && s.age-dt<.29) audio?.chime?.('sneeze');
    if(s.phase==='ready') {
      s.held=!!(held&bit);
      const {valid,gold,cursor,slot}=s;
      meter();
      if(queued || fresh&bit) {
        // Honour the better of the two frames bracketing a real touch.
        if ((gold&&!s.gold)||(valid&&!s.valid)) Object.assign(s,{valid,gold,cursor});
        // Use the seat highlighted on the last rendered frame. The next
        // gondola can become nearer during the frame that reads a tap.
        s.slot=slot;
        // A child can catch the incoming baby before seeing the rail.
        // Honour that tap as a bank, without awarding a timing star.
        if(queued && !s.valid) s.valid=true;
        launch(pressed[s.target],audio);
      } else if(fresh) {
        const i=firstTap(fresh);
        if(s.filled && readyRide(s,i)) pass(i,audio);
        else {
          if(!s.hint) audio?.say?.('tap',s.target);
          s.hint=1.4;
        }
      }
      return;
    }
    if((s.phase==='flight'||s.phase==='squash') && (fresh&4)) boost(audio);
    if(s.phase==='squash'&&s.last===1&&pressed[1]&&!s.retry) {
      const dx=pressed[1].dx-startX;
      if(Math.abs(dx)>.15) {
        const slot=nearestOpen(1,s.rows[1],s.clock+(s.duration-s.age+flightTime[1])*s.rate,Math.sign(dx)*1.8);
        s.slot=slot;
        s.feedback='Curve shot!';
      }
    }
    if(s.phase==='drop' && (fresh&bit)) queued=true;
    if(s.phase==='pass' && (fresh&(1<<s.next)) && s.age>s.duration-.18) queued=true;
    if(s.age<s.duration) return;
    if(s.phase==='drop' || s.phase==='pass') {
      if(s.phase==='pass') {
        const buffered=queued;
        prepare(s.next);
        queued=buffered;
      }
      enter('ready');
      meter();
      if (!queued && s.practice) audio?.say?.(s.filled?'tap':'bounce',s.target);
    } else if(s.phase==='squash') {
      s.from=null;
      segment(s.retry ? .78 : flightTime[s.last]);
    } else if(s.phase==='flight') arrive(audio);
    else if(s.phase==='seat') {
      if(s.filled<total) drop(recommend());
      else {
        s.screen='celebrate';
        s.target=-1;
        s.time=0;
        s.impact=null;
        s.fire=4.3;
        enter('wave',4.3);
        audio?.say?.('win',1);
      }
    }
  }
  s.rate=1+.065*((s.tours-Number(s.filled===total)+4)%4);
  if(s.filled===total) {s.screen='results';s.target=-1;enter('open');}
  else drop(recommend());
  return {state:s,step};
}
