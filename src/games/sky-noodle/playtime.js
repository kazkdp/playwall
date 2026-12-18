import { Vector3 } from '@iwsdk/core';

// Optional activities live alongside the hoop course. They can bend a
// resting hover into a demonstration, but never take control of a moving
// guide, commit a pass, advance a route or keep a lost hand alive.
const native = ['catch','stars','blossoms','paint'];
const prizes = ['flower','bell','lantern','star','feather'];
const secrets = ['sibling','rainbow','tail','dreamer','duet'];
const stars = [[-.61,.09],[-.11,.68],[.44,.13],[.12,-.62]];
const wave = x=>Math.sin(Math.PI*Math.max(0,Math.min(1,x)));
const smooth = x=>{x=Math.max(0,Math.min(1,x));return x*x*(3-2*x);};
const circle=Math.PI*2;

export function playtime(s,random,width) {
  const target=new Vector3(), start=new Vector3(), sample=new Vector3(), pose=new Vector3();
  const points=Array.from({length:4},()=>new Vector3());
  const event=name=>s.events.push(name);
  const p=s.play={
    kind:'', age:0, target, points, index:0, hit:0, amount:0, requested:'', answer:0,
    gift:'', deposit:0, handover:0, fetch:0, carrying:0,
    weather:-1, celebration:0, secret:'', secretTime:0, discovery:0,
    farewell:'', goodbye:0, mood:'sleepy', quiet:0, ink:0, delight:0, attention:0,
  };
  let wait=5.8, turn=0, art=0, affection=0, free=0, cooldown=0;
  let lastPrize=-1, lastSecret=-1, activeSeconds=0, lastSky=s.sky;
  let gone=0, met=false, correcting=false, last='', lastCopy='';
  let revealed=false, dropAt=-1, okAt=-1, counter=0;
  const safeRight=(width*.5-.195)*1.25;
  let giftsFirst=true;
  function finish(delay=4.8) {
    wait=delay;
    p.kind=p.gift=p.requested='';
    p.age=p.index=p.hit=p.amount=p.fetch=p.carrying=p.deposit=p.handover=p.answer=0;
    dropAt=okAt=-1; correcting=false;
  }
  function place(i,x,y) {
    const q=points[i];
    // Test the entire drift envelope against the course and wall pull
    // ring, including the smallest wall. Pick the closest safe petal.
    const ring=s.hoop, r=s.scale;
    const margin=(p.kind==='catch' ? .069:p.kind==='stars'?0:.067)*r;
    const right=safeRight-margin;
    const room=ring.radius*1.13+margin+.016*r;
    let best=-Infinity;
    for(let j=-1;j<16;j++) {
      const dx=j<0?x*.302:(j%4-1.5)*.148;
      const dy=j<0?y*.21:(Math.floor(j/4)-1.5)*.108;
      const px=Math.min(right,dx*r), py=dy*r;
      let gap=Math.hypot(px-ring.x,py-ring.y)-room;
      if(ring.alt)gap=Math.min(gap,Math.hypot(px-ring.alt.x,py-ring.alt.y)-room);
      for(let k=0;k<i;k++) gap=Math.min(gap,Math.hypot(px-points[k].x,py-points[k].y)-.138*r);
      const score=Math.min(gap,0)*10-.16*Math.hypot(px-x*.302*r,py-y*.21*r);
      if(score>best) {best=score;q.set(px,py,.075);}
      if(best>=0)break;
    }
  }
  function invite(kind) {
    finish();
    last=p.kind=kind;
    start.copy(s.pos); sample.copy(s.guide);
    counter=0;
    if(kind==='gift') {
      const k=(lastPrize+1+Math.floor(random()*(lastPrize<0?5:4)))%5;
      lastPrize=k; p.gift=prizes[k];
    } else if(kind==='copy') {
      p.requested=lastCopy==='loop'?'wave':'loop';
      lastCopy=p.requested;
      correcting=random()<.33;
    } else {
      for(let i=0;i<4;i++) {
        const [x,y]=stars[(i+(kind==='stars'?0:turn))%4];
        place(i,x,y);
      }
      target.copy(points[0]);
    }
    event('invite');
  }
  function choose() {
    // A full rotation always contains the four main invitations. Add a
    // favourite between rotations, based solely on this visit.
    const index=turn++%6;
    const local=native[s.sky];
    let proposal;
    if(index===0) {
      proposal=local;
      giftsFirst=random()>.48 || affection>art;
    }
    else if(index===1) proposal='copy';
    else if(index===2) proposal=giftsFirst?'gift':'bubbles';
    else if(index===3) proposal=giftsFirst?'bubbles':'gift';
    else if(index===4) proposal=art>=2 && art>=affection?'paint':affection>=2?'gift':native[(s.sky+1)%4];
    else proposal=art>affection?'copy':'paint';
    return proposal===last?'bubbles':proposal;
  }
  function celebrate() {
    event('won'); p.delight=1;
    if(p.kind===native[s.sky]) {
      p.weather=s.sky; p.celebration=5.8;
      event('wonder');
    }
    if(p.kind==='bubbles') event('pop');
    if(p.kind==='blossoms') s.flower=true;
    finish();
  }
  function demonstrate(aim,still) {
    const u=p.age, loop=p.requested==='loop';
    const answer=okAt>=0;
    if(!answer && u>.48 && s.events.includes(p.requested)){
      p.delight=1; okAt=u; event('reply');
    }
    const t=answer?u-okAt-1.56:u;
    // If he tries the wrong direction first, a tiny double take and
    // a corrective turn follow the player's own completed trick.
    const stumble=answer && correcting;
    const a=circle*Math.max(0,t-(stumble ? .62:0))/1.64;
    const slip=stumble && t<.62 ? -wave(t/.62)*.78:0;
    const x=loop?Math.sin(a):Math.sin(a*2);
    const y=loop?1-Math.cos(a):.24*Math.sin(a*4);
    const length=1.64+(stumble ? .62:0);
    if(t>=0 && t<=length) {
      if(stumble && t<.62 && t>=.39 && !revealed) {event('oops');revealed=true;}
      pose.copy(start);
      pose.x=Math.max(-.115,Math.min(.115,pose.x))+(x+slip)*.129*s.scale;
      pose.y=Math.max(-.114,Math.min(.014,pose.y))+y*.089*s.scale;
      pose.z=Math.min(s.ceiling,.081);
      target.copy(pose); p.answer=wave(t/length)**.45;
      if(s.mode==='follow') aim.lerp(pose,p.answer*smooth(still*5));
    } else p.answer=0;
    if(answer && t>length) celebrate();
    else if(!answer && u>9) finish();
  }
  function deliver(aim) {
    const t=p.age;
    p.fetch=wave(t/2.24);
    if(t<2.24 && s.mode==='follow') {
      pose.set(-.26*s.scale,.074*s.scale,-.67);
      aim.lerp(pose,p.fetch*p.fetch*s.still);
    }
    p.carrying=smooth((t-1.09)/.44);
    if(t>2.22 && dropAt<0 && s.mode==='perch' && s.phase>.25) {
      dropAt=t;
      event('offer');
    }
    if(dropAt>=0){
      if(s.mode!=='perch') {finish();return;}
      const age=t-dropAt;
      p.handover=smooth(age/.67);
      p.deposit=age;
      aim.y+=.076*p.handover*s.scale;
      aim.z-=.074*p.handover*s.scale;
      if(age>.67 && !revealed) {
        revealed=true; p.delight=1; event('gift');
      }
      if(age>2.94) finish(6);
    } else if(t>10.3) finish();
    else if(t>2.26) p.carrying*=smooth((10.3-t)/.68);
  }
  function collect(dt) {
    const u=p.age, kind=p.kind;
    if(kind==='paint') {
      const step=sample.distanceTo(s.guide);
      sample.copy(s.guide);
      // Reward distance, cap the contribution of tracking jumps.
      if(step>.0008 && step<.11) counter+=Math.min(dt*.49,step);
      p.amount=Math.min(1,counter/1.37);
      if(p.amount>=1) celebrate();
    } else {
      const i=p.index;
      target.copy(points[i]);
      const angle=u*1.73+i*2.23;
      if(kind==='catch') {
        target.x+=.055*s.scale*Math.sin(angle);
        target.y+=.038*s.scale*Math.sin(angle*1.67);
      }
      if(kind==='blossoms') {
        target.x+=.027*s.scale*Math.cos(angle);
        target.y+=.058*s.scale*Math.sin(angle*.64);
      }
      if(kind==='bubbles') target.y+=.033*s.scale*Math.sin(angle*1.27);
      target.z=Math.min(s.ceiling-.034,Math.max(-.04,s.guide.z-.18));
      const distance=Math.hypot(s.pos.x-target.x,s.pos.y-target.y);
      const near=distance<.087*s.scale;
      p.amount=1-smooth(distance/(.178*s.scale));
      if(u>.48 && near && p.hit<=0 && s.mode==='follow') {
        p.index++; p.hit=.4; p.delight=.7; event('find');
        if(p.index===(kind==='stars'?4:3)) celebrate();
      }
    }
    if(p.age>15) finish();
  }

  function discover(dt,aim) {
    if(p.secret) {
      p.secretTime+=dt;
      const t=p.secretTime;
      p.discovery=smooth(t/.67)*smooth((6.4-t)/1.1);
      if(p.secret==='tail' && s.mode==='follow' && s.still>.7 && t<3.1) {
        const a=t*4.46;
        aim.x+=.102*s.scale*Math.cos(a)*p.discovery;
        aim.z-=.085*s.scale*(1+Math.sin(a))*p.discovery;
        aim.y+=.042*s.scale*Math.sin(2*a);
      }
      if(t>6.4)p.secret='';
    } else if(activeSeconds>21 && !p.kind && s.mode==='follow' && !s.flash) {
      activeSeconds=-random()*19;
      lastSecret=(lastSecret+1+Math.floor(random()*(lastSecret<0?5:4)))%5;
      p.secret=secrets[lastSecret]; p.secretTime=0;
      event(p.secret==='duet'?'duet':'secret');
    }
  }
  function waveGoodbye(dt,aim) {
    if(s.hand) {met=true;gone=0;p.goodbye=0;p.farewell='';return;}
    if(!met || s.mode!=='idle')return;
    gone+=dt;
    if(gone>1.72 && !p.farewell) {
      p.farewell=['wave','heart','nest'][Math.floor(random()*3)];
      event('bye');
    }
    p.goodbye=smooth((gone-1.72)/.52)*smooth((5.69-gone)/.97);
    if(p.farewell==='nest')aim.lerp(s.nest,p.goodbye);
    if(gone>5.69)met=false;
  }
  return (dt,aim,still)=>{
    p.hit=Math.max(0,p.hit-dt); p.delight=Math.max(0,p.delight-dt*1.33);
    p.celebration=Math.max(0,p.celebration-dt);
    cooldown=Math.max(0,cooldown-dt);
    if(s.events.includes('purr')) {affection++;cooldown=1.14;}
    if(s.events.includes('dance') || s.events.includes('heart') || s.events.includes('loop')) art++;
    if(s.sky!==lastSky) {lastSky=s.sky; turn=0; last='';}
    const big=!s.hoop || s.mode==='thread';
    if(!s.hand || big) {
      if(p.kind) finish();
      p.secret=''; p.discovery=0;
      if(big) {wait=5.8;free=0;gone=0;met=false;}
      if(!s.hoop) {p.celebration=p.ink=0;}
    }
    if(!big) waveGoodbye(dt,aim);
    const flying=s.mode==='follow';
    const expressive=['wave','loop','heart','dance','wiggle'].includes(s.mode);
    if(s.hand && !big) {
      activeSeconds+=dt;
      if(flying || expressive) free+=dt;
      discover(dt,aim);
      if(!p.kind && !p.secret && (flying || s.mode==='perch')) {
        wait-=dt;
        if(wait<=0 && !s.flash && cooldown===0 && (flying || (affection>1 && s.phase<4))) {
          revealed=false;
          invite(flying?choose():'gift');
        }
      }
      if(p.kind) {
        p.age+=dt;
        if(s.mode==='weave' || (s.mode==='perch' && p.kind!=='gift')) finish();
        else if(p.kind==='gift') deliver(aim);
        else if(p.kind==='copy') demonstrate(aim,still);
        else if(p.kind) collect(dt);
      }
    }
    const creative=p.kind==='paint' || expressive || p.kind==='copy' || (s.sky===3 && flying);
    p.ink+=((creative && s.hand?1:0)-p.ink)*(1-Math.exp(-6*dt));
    p.quiet+=((Math.max(smooth((free-4)/5),p.kind?1:0)*(1-s.assist)-p.quiet))*(1-Math.exp(-5*dt));
    p.attention=p.kind && !p.gift && p.kind!=='paint' && !p.fetch && !p.deposit && !expressive && !p.answer ?
      smooth(p.age*3)*(.33+.25*Math.sin(p.age*3)):0;
    p.mood=s.sleepy>.55?'sleepy':s.nuzzle>.1 || s.cuddle>.25 || p.deposit?'affectionate':
      p.delight>.2 || s.flash>.2?'excited':p.fetch || p.kind==='catch'?'adventurous':
      s.mode==='chase' || p.kind==='bubbles' || p.secret==='tail' || s.shy>.1?'mischievous':'playful';
  };
}
