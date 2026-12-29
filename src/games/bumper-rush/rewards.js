// All driving rewards use the existing boost system. Nothing occupies the item slot.
export const NOTICE = 1.1;
export const CHAIN = 2.6;
export function resetRewards(s) {
  Object.assign(s,{
    notice:'', noticeTime:0, straight:0, perfects:0, rings:0, misses:0,
    combo:0, comboTime:0, lastBump:0, draft:0, entryTurn:0, leader:0, draftLock:0, passes:0,
  });
}

export function award(s,name,charge=0) {
  s.charge=Math.min(1,s.charge+charge);
  s.notice=name;
  s.noticeTime=NOTICE;
}

export function bump(s,rival) {
  // Leaning on one rival can't farm a chain. Each new link needs a different car.
  if (rival===s.lastBump) return;
  s.lastBump=rival;
  s.combo=Math.min(5,s.combo+1);
  s.comboTime=CHAIN;
  award(s,s.combo===1?'BUMP':'BUMP ×'+s.combo,.10+.065*(s.combo-1));
}

function stopDraft(s) {
  s.leader=s.draft=0;
}

export function interrupt(s) {
  s.comboTime=s.lastBump=s.combo=s.noticeTime=0;
  stopDraft(s);
}

export function driving(s,turn,dt) {
  const p=s.cars[0];
  s.noticeTime=Math.max(0,s.noticeTime-dt);
  s.comboTime=Math.max(0,s.comboTime-dt);
  if (!s.comboTime) s.lastBump=s.combo=0;
  s.straight=p.jump && Math.abs(turn)<.18 ? s.straight+dt : 0;
  s.draftLock=Math.max(0,s.draftLock-dt);
  if (s.spin || s.gum || p.jump || p.climb || p.bounce || s.draftLock || p.speed<.5) {
    stopDraft(s);
    return;
  }
  // Build in one car's wake. Only steering out of a full wake releases it.
  if (s.leader) {
    const car=s.cars[s.leader], gap=car.d-p.d, dx=p.x-car.x;
    if (gap<.145 || gap>.69 || car.stun || car.lift>.06) stopDraft(s);
    else if (Math.abs(dx)>.43) {
      if (s.draft===1 && (turn-s.entryTurn)*dx>.10) {
        p.boost=Math.max(.82,p.boost);
        s.passes++;
        s.draftLock=1.7;
        award(s,'SLINGSHOT',.08);
      }
      stopDraft(s);
    }
  }
  if (!s.leader && !s.draftLock) {
    let nearest=.62;
    for (let i=1;i<s.cars.length;i++) {
      const car=s.cars[i], gap=car.d-p.d;
      if (gap>.17 && gap<nearest && Math.abs(car.x-p.x)<.31 && !car.stun && car.lift<.06) {
        nearest=gap;
        s.leader=i;
        s.entryTurn=turn;
      }
    }
  }
  if (s.leader) s.draft=Math.min(1,s.draft+dt/.55);
}
