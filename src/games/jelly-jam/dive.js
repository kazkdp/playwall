import { clamp, placement } from './play.js';

// Leave room for the signs, a flight over Wiggle's curl and the front row.
// This also keeps the two buttons and the three faces inside the ring guard.
export function stageLayout(w,h,eyeY=.24) {
  const {s,x,z}=placement(w,h*.84,eyeY);
  const y=clamp(eyeY-.43,-h*.5+.39*s,h*.5-2.18*s);
  return {x,y,z,s};
}

export const names=['Bumbo','Wiggle','Pip'];
export const seats=[-1.24,-.745,-.25,.25,.745,1.24];
export const acts=[
  {title:'First flight', routes:['0','2','1','02','21','110'], sweep:1.72, width:.46},
  {title:'Double trouble', routes:['12','20','010','221','102','0120'], sweep:1.4, width:.4},
  {title:'Star parade', routes:['201','120','0212','0021','1020','21012'], sweep:1.18, width:.35},
];
const key='playwall.jelly-jam.dive.v1';
export const order=[0,5,2,4,1,3];
const hopTime=[.85,.74,.61];
const empty=()=>({best:0,chain:0});
function records(storage) {
  try {
    const a=JSON.parse((storage ?? globalThis.localStorage)?.getItem(key));
    if (Array.isArray(a) && a.length===acts.length && a.every(r=>
      [r.best,r.chain].every(x=>Number.isInteger(x)&&x>=0&&x<100000))) return a;
  } catch { /* Private browsing may deny storage. */ }
  return acts.map(empty);
}

// The target is always the singer under the baby. Only the little gold star
// is timed in the first act. A subsequent gold gate gives two retries, then
// stays open. There is no unattended timer that can lose a baby.
export function stageDive(storage) {
  const s={screen:'menu', phase:'', act:0, time:0, age:0, filled:0, best:records(storage),
    target:-1, score:0, chain:0, longest:0, stars:0, last:-1, beat:0, motif:[],
    feedback:'', hint:0, locked:false, held:false, practice:false, round:0};
  let route, leg, previous=0, pending=false, mistakes=0, tick=-1, pulse=0;
  const enter=(phase,duration=0)=>{s.phase=phase;s.age=0;s.duration=duration;};
  function screen(name) {
    s.screen=name;
    s.time=0;
    s.target=-1;
    s.hint=0;
    s.beat=0;
    pending=false;
    enter('');
  }
  function nextLeg() {
    s.target=+route[leg];
    s.practice=s.act===0 && s.filled<2;
    s.locked=s.act>0 && leg===route.length-1 && (s.act===2 || s.filled>=2);
    s.assist=false;
    s.held=false;
    s.cursor=s.practice ? 0 : -1;
    s.gold=s.practice;
    s.hint=0;
    s.width=acts[s.act].width;
    mistakes=0;
  }
  function drop() {
    route=acts[s.act].routes[s.filled];
    // Later shows get mirrored routes on the rematch, with the same difficulty.
    if (s.round%2 && s.act>0) route=Array.from(route,i=>2-i).join('');
    leg=0;
    s.giant=route[0]===route[1];
    s.seat=order[s.filled];
    nextLeg();
    enter('drop',s.filled===0 ? 1.04 : .68);
  }
  function start(act) {
    screen('play');
    Object.assign(s,{act,score:0,stars:0,chain:0,longest:0,filled:0,last:-1,
      motif:[],record:false, bounces:0, perfect:false, retries:0});
    tick=-1;
    pulse=0;
    drop();
  }
  function launch(audio) {
    pending=false;
    s.last=s.target;
    s.perfect=s.gold && !s.assist;
    s.retry=s.locked && !s.gold;
    s.next=s.retry ? s.target : leg+1<route.length ? +route[leg+1] : -1;
    enter('squash',s.giant ? .21 : .125);
    if (s.retry) {
      s.chain=0;
      s.retries++;
      mistakes++;
      s.feedback='Try the gold!';
      audio?.chime?.('oops');
      return;
    }
    s.chain=s.perfect ? s.chain+1 : 0;
    s.longest=Math.max(s.longest,s.chain);
    s.stars+=Number(s.perfect);
    s.bounces++;
    s.score+=100+(s.perfect ? 50+10*Math.min(10,s.chain) : 0);
    s.motif.push(s.last);
    if (s.motif.length>6) s.motif.shift();
    s.feedback=s.next===s.last ? 'One more!' :
      s.perfect ? (s.chain>=2 ? s.chain+' in a row!' : 'Perfect!') : 'Boing!';
    audio?.bounce?.(s.last,s.perfect,s.giant);
  }
  function land(audio) {
    if (s.next<0) {
      s.filled++;
      enter('seat',.58);
      audio?.chime?.(s.filled===6 ? 'win' : 'seat');
      return;
    }
    if (!s.retry) {
      if (s.next===s.last) audio?.say?.('more',s.last);
      leg++;
      nextLeg();
    }
    else {
      s.cursor=-1;
      s.width=Math.min(.8,s.width+.17);
      s.assist=mistakes>=2;
      if (s.assist) {s.cursor=0;s.gold=true;}
      audio?.say?.(s.assist ? 'tap' : 'middle',s.target);
    }
    enter('ready');
  }
  function finale() {
    const old=s.best[s.act];
    s.record=s.score>old.best;
    s.best[s.act]={best:Math.max(old.best,s.score),chain:Math.max(old.chain,s.longest)};
    try { (storage ?? globalThis.localStorage)?.setItem(key,JSON.stringify(s.best)); } catch {}
    screen('concert');
  }
  function groove(dt,audio) {
    const eighth=[.276,.25,.214][s.act];
    pulse+=dt;
    if (tick<0 || pulse>=eighth) {
      pulse=tick<0 ? 0 : pulse-eighth;
      tick++;
      if (s.bounces) audio?.groove?.(tick,s.filled,s.act);
    }
    s.beat=clamp(1-pulse/eighth)*Number(tick%2===0);
  }
  function step(dt,pressed,command,audio) {
    s.age+=dt;
    s.time+=dt;
    s.hint=Math.max(0,s.hint-dt);
    let taps=0;
    for(let i=0;i<3;i++) if (pressed[i]) taps|=1<<i;
    const fresh=taps&~previous;
    previous=taps;
    if (command) {
      audio?.hush?.();
      if (command==='play') { s.round=0; start(0); }
      else if (command==='next') {
        if (s.act===acts.length-1) s.round++;
        start((s.act+1)%acts.length);
      }
      else if (command==='again') {s.round++; start(s.act);}
      else screen(command);
      audio?.chime?.(command==='menu' ? 'five' : 'turn');
      return;
    }
    if (s.screen==='concert' && s.time>=5.4) {
      screen('results');
      audio?.say?.('win',1);
    }
    if (s.screen==='menu' && fresh) s.hint=3;
    if (s.screen!=='play') return;
    groove(dt,audio);
    const bit=1<<s.target;
    if (s.phase==='drop' && !s.filled && s.age>=.29 && s.age-dt<.29) audio?.voices?.[0].sneeze?.();
    // Catch the first excited poke, or one just before a relay lands.
    const arriving=s.phase==='drop' ? s.target : s.phase==='flight' ? s.next : -1;
    if (arriving>=0 && (fresh&(1<<arriving)) &&
        (s.phase==='drop' || s.duration-s.age<.18)) pending=true;
    if (s.phase==='ready') {
      const act=acts[s.act];
      s.held=!!(taps&bit);
      // The marker moves smoothly through the centre once per half period.
      const speed=act.sweep*(1+mistakes*.36);
      s.cursor=s.practice || s.assist ? 0 : -Math.cos(Math.PI*s.age/speed);
      const wasGold=s.gold;
      s.gold=Math.abs(s.cursor)<=s.width;
      if (pending || (fresh&bit)) {
        // A tap at the edge counts if the last displayed frame was gold.
        s.gold ||= wasGold;
        launch(audio);
      }
      else if (fresh) {
        if (!s.hint) audio?.say?.(s.locked && !s.gold ? 'middle' : 'tap',s.target);
        s.hint=1.6;
        s.chain=0;
      }
    } else if (s.age>=s.duration) {
      if (s.phase==='drop') {
        enter('ready');
        if (!pending && s.practice) audio?.say?.(s.filled ? 'tap' : 'bounce',s.target);
      }
      else if (s.phase==='squash') {
        enter('flight',s.next===s.last ? .52 :
          hopTime[s.last]*(1-s.act*.085)+(s.giant ? .13 : 0)+(s.next<0 ? .19 : 0));
      }
      else if (s.phase==='flight') land(audio);
      else if (s.phase==='seat') {
        if (s.filled===seats.length) finale();
        else drop();
      }
    }
  }
  return {state:s, step};
}
