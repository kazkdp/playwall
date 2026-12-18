import test from 'node:test';
import assert from 'node:assert/strict';
import { placement, contacts, phraseBook, gestureAt, spring, tops } from '../src/games/jelly-jam/play.js';
import { ensemble } from '../src/games/jelly-jam/ensemble.js';
import { crank, instrument } from '../src/games/jelly-jam/hands.js';
import { styles, memories } from '../src/games/jelly-jam/styles.js';
import { arrange } from '../src/games/jelly-jam/encore.js';

const layout = placement(1.1,.66);
const at = (i,h,d=0) => ({
  x:layout.x + (i-1)*layout.s, y:layout.y + h*layout.s, z:layout.z + d*layout.s,
});
const tip = (i,h,d,id='right') => {
  const p = at(i,h,d);
  return { id, x:p.x, y:p.y, d:p.z };
};

test('singers stay in front of the glass and their centres stay clear of the exit ring', () => {
  for (const w of [.6,.78,1.1,2.8]) for (const h of [.4,.66,1.8]) for (const eye of [-.4,.24,.6]) {
    const {x,y,z,s} = placement(w,h,eye);
    assert.ok(z-.4*s > 0);
    assert.ok(w*.5+.045-(x+s) > .22);
    assert.ok(y-.19*s >= -h*.5 && y+1.32*s < h*.5);
  }
});

test('a continuous press bends deeper and then releases even if tracking vanishes', () => {
  const read = contacts(layout);
  const tap = read(.016,[tip(2,.84,0)],[])[2];
  assert.ok(tap && tap.depth<.1);
  const pressed = read(.016,[tip(2,.44,.1)],[])[2];
  assert.ok(pressed.depth>.85 && pressed.down);
  assert.ok(read(.016,[],[])[2]);
  assert.equal(read(.032,[],[])[2],null);
  assert.equal(read(.016,[tip(2,.5,2)],[])[2],null);
});

test('front poke uses travel into the jelly instead of press speed', () => {
  const read=contacts(layout);
  const first=read(.016,[tip(0,.47,.345)],[])[0];
  assert.equal(first.down,false);
  assert.ok(first.depth<.08);
  assert.ok(read(.016,[tip(0,.47,.08)],[])[0].depth>.6);
});

test('palms can play a chord, each hand gets one singer and a held note buzzes once', () => {
  const read=contacts(layout);
  let buzzes=0;
  const hands=['left','right'].map((id,i)=>({
    id, hand:true, shape:{ palm:at(i*2,.69) }, buzz:()=>{buzzes++;},
  }));
  for (let f=0;f<20;f++) {
    const hits=read(.016,[tip(1,.8,.1,'left')],hands);
    assert.deepEqual(hits.map(Boolean),[true,false,true]);
  }
  assert.equal(buzzes,2);
});

test('the hat and curl respond to light taps above the main bodies', () => {
  for (const i of [0,1]) {
    assert.equal(contacts(layout)(.02,[tip(i,tops[i]+.12,0)],[])[i].depth,0);
  }
});

test('controller ray requires an active trigger and cannot aim backwards', () => {
  const read=contacts(layout);
  const h={id:'left',hand:false,...at(1,.6,2),dir:{x:0,y:0,z:-1}};
  assert.equal(read(.05,[],[h])[1],null);
  h.active=true;
  assert.ok(read(.05,[],[h])[1].remote);
  h.dir.z=1;
  assert.equal(read(.05,[],[h])[1],null);
});

test('one reply preserves a two-hand chord, peak depth, duration and relative timing', () => {
  const book=phraseBook(), played=[];
  const tick=t=>book.step(t,n=>played.push(n));
  book.begin(0,0,.06); book.begin(2,0,.1);
  book.hold(0,.85,.1); book.end(2,.13); book.end(0,.25);
  book.begin(1,.5,0);
  tick(1.1);
  assert.equal(played.length,0);
  book.end(1,1.25);
  tick(1.98); assert.equal(played.length,0);
  tick(2); assert.deepEqual(played.map(p=>p.i),[0,2]);
  assert.equal(played[0].depth,.85);
  assert.equal(played[0].duration,.25);
  tick(2.48); assert.equal(played.length,2);
  tick(2.5); tick(4); tick(7);
  assert.deepEqual(played.map(p=>p.i),[0,2,1]);
  assert.equal(book.answering,false);
});

test('new playing interrupts a reply and a single tap does not loop', () => {
  const book=phraseBook(), log=[];
  const tick=t=>book.step(t,n=>log.push(n.i));
  book.begin(1,0,0); book.end(1,.1);
  book.begin(0,.5,0); book.end(0,.55);
  tick(1.5); assert.deepEqual(log,[1]);
  book.begin(2,1.6,0); book.end(2,1.8);
  tick(2); tick(4);
  assert.deepEqual(log,[1]);
  assert.equal(book.answering,false);
});

test('sustained rapid play only echoes the last twelve notes', () => {
  const book=phraseBook(), log=[];
  for (let k=0;k<100;k++) {
    book.begin(k%3,k*.15,0); book.end(k%3,k*.15+.1);
  }
  book.step(16,n=>log.push(n));
  book.step(19,n=>log.push(n));
  assert.equal(log.length,12);
  assert.equal(log.at(-1).i,0);
});

test('a full press springs back to rest at both short and long frame times', () => {
  for(const dt of [1/90,.05]) {
    const p={squish:0,speed:0};
    for(let t=0;t<.6;t+=dt) spring(p,1,dt);
    assert.ok(p.squish>.99);
    let min=0;
    for(let t=0;t<1.2;t+=dt) { spring(p,0,dt); min=Math.min(min,p.squish); }
    assert.ok(min<-.1 && min>=-.36);
    assert.ok(Math.abs(p.squish)<.001);
  }
});

test('a palm can slide between singers on a small wall without chatter at the midpoint', () => {
  const small = placement(.6,.4), read = contacts(small);
  const ids = [.4,.49,.52,.492,.509,.495,.54,.62].map(x => {
    const palm = { x:small.x+x*small.s, y:small.y+.5*small.s, z:small.z };
    return read(1/90,[],[{id:'left',hand:true,shape:{palm}}]).find(Boolean)?.i;
  });
  assert.deepEqual(ids,[1,1,1,1,1,1,1,2]);
});

test('lowering a controller ray can bend a note all the way down', () => {
  const read = contacts(layout);
  const play = height => read(.016,[],[
    {id:'left',hand:false,...at(2,height,2),active:true,dir:{x:0,y:0,z:-1}},
  ])[2];
  assert.ok(play(.815).depth < .1);
  assert.equal(play(.29).depth,1);
});

test('a reply remembers the downstroke, easing off and side-to-side motion', () => {
  const book=phraseBook();
  book.begin(1,0,.02,-.2);
  book.hold(1,.98,.4,.2);
  book.hold(1,.1,.8,-.2);
  book.end(1,.9);
  book.begin(0,1,.04); book.end(0,1.2);
  let first;
  book.step(2,n=>{first=n;});
  assert.equal(first.duration,.9);
  assert.equal(gestureAt(first,0).depth,.02);
  assert.ok(Math.abs(gestureAt(first,.2).depth-.5)<.001);
  assert.ok(Math.abs(gestureAt(first,.6).dx)<.001);
  assert.equal(gestureAt(first,.4).depth,.98);
  assert.equal(gestureAt(first,.85).depth,.1);
});

test('the recording stays bounded through a long hold', () => {
  const book=phraseBook();
  book.begin(0,0,.7); book.end(0,.2);
  book.begin(1,.3,.02);
  for(let k=1;k<=3500;k++) book.hold(1,.45,.3+k*.001,.1);
  book.end(1,3.82);
  const notes=[];
  book.step(4.58,n=>notes.push(n));
  book.step(4.9,n=>notes.push(n));
  assert.equal(notes.length,2);
  assert.ok(notes[1].path.length<=53);
  assert.equal(notes[1].duration,1.6);
});

// Pure gameplay clock. No WebXR session or audio device needed.
function playBand() {
  const band = ensemble(layout,{pop(){}});
  const step = (frames, ...notes) => {
    for (let f=0;f<frames;f++) band.update(.01,notes,[]);
    return band.state;
  };
  return {step, state:band.state};
}
const hit = (depth,dx=0) => ({depth,dx});

test('every held pair invites exactly the missing voice and lifting ends the harmony', () => {
  for (let guest=0; guest<3; guest++) {
    const {step,state} = playBand();
    const pair=[hit(.09),hit(.45),hit(.91)];
    pair[guest]=null;
    step(42,...pair);
    assert.equal(state.guest,-1);
    step(15,...pair);
    assert.equal(state.guest,guest);
    assert.equal(state.players[guest].mode,'harmony');
    for (const [i,p] of state.players.entries()) {
      assert.ok([0,4,7].includes(([0,7,4][i]-p.pitch*12+12)%12));
    }
    assert.equal(state.hits,2);
    pair[(guest+1)%3]=null;
    step(1,...pair);
    assert.equal(state.guest,-1);
    assert.equal(state.players[guest].mode,'rest');
    assert.ok(state.players.every(p=>p.step===null));
    step(300);
    assert.equal(state.replies,2);
    assert.ok(state.players.every(p=>p.mode==='rest'));
  }
});

test('touching the guest singer takes over immediately, even during a chorus reply', () => {
  const {step,state} = playBand();
  step(90,hit(.2),null,hit(.3));
  step(135);
  assert.equal(state.guest,1);
  assert.ok(state.answering);
  step(1,null,hit(.19));
  assert.equal(state.guest,-1);
  assert.equal(state.answering,false);
  assert.deepEqual(state.players.map(p=>p.mode),['rest','live','rest']);
  assert.equal(state.players[1].pitch,.19);
  step(300);
  assert.equal(state.replies,2);
});

test('a deliberate back-and-forth stroke triggers a trill, jitter and a single swipe do not', () => {
  const {step,state} = playBand();
  for(let i=0;i<60;i++) step(1,null,null,hit(.3,.022*Math.sin(i)));
  const orange=state.players[2];
  assert.equal(orange.tickle,0);
  for(let i=0;i<40;i++) step(1,null,null,hit(.3,i*.006));
  assert.equal(orange.tickle,0);
  for(let i=40;i>0;i--) step(1,null,null,hit(.3,i*.006));
  assert.ok(orange.tickle>.6);
  assert.equal(state.hits,1);
  step(20);
  assert.equal(orange.trill,0);
});

test('a chord of fingertips dents one singer, two hands can share it and tracking loss releases it', () => {
  const read = contacts(layout);
  const joint = (i,dx,id='right') => {
    const point = at(i,.48,.2);
    return { ...point, id, x:point.x+dx*layout.s };
  };
  const fingers = [joint(1,.1),joint(1,.18),joint(1,-.08),joint(0,.1)];
  const hits=read(.01,[tip(1,.48,.2),tip(1,.49,.18,'left')],[],fingers);
  assert.deepEqual(hits.map(Boolean),[false,true,false]);
  assert.equal(hits[1].points.length,5);
  assert.ok(hits[1].points.every(p=>!p.down && p.i===1 && Number.isFinite(p.z)));
  assert.deepEqual(read(.05,[],[]),[null,null,null]);
  assert.equal(read(.01,[],[],[joint(0,.1)])[0].points.length,1);
});

test('Encore counts distinct onsets, keeps uneven timing and resolves its variations in C major', () => {
  const notes=[0,.023,.21,.46,.74].map((t,k)=>({i:k%3,t,duration:.16,depth:.23}));
  assert.equal(arrange(notes.slice(0,3)),null);
  const first=arrange(notes), next=arrange(notes,1);
  const melody=take=>take.events.filter(e=>e.accent);
  assert.deepEqual(melody(first).map(e=>e.at),[0,.21,.46,.74]);
  assert.notDeepEqual(melody(first).map(e=>e.midi),melody(next).map(e=>e.midi));
  assert.equal(first.fast,true);
  assert.equal(arrange(notes.map(n=>({...n,t:2*n.t}))).fast,false);
  assert.deepEqual(first.events.slice(-3).map(e=>e.midi),[48,55,64]);
  for (const e of first.events) assert.ok(e.at>=0 && e.duration>0 && e.at+e.duration<=first.length);
});

function rhythm(step) {
  for (const i of [0,2,0,1]) {
    const pressed=[];
    pressed[i]=hit(.12);
    step(10,...pressed);
    step(14);
  }
}

test('a fresh touch cuts the backing voices as well as the lead, with no old answer left queued', () => {
  const {step,state}=playBand();
  rhythm(step);
  step(53);
  assert.equal(state.encore,null);
  step(14);
  assert.ok(state.encore.fast && state.answering);
  assert.ok(state.players.filter(p=>p.midi!==null).length>=2);
  assert.ok(state.players.every(p=>p.dance>0));
  const count=state.replies;
  step(1,null,null,hit(.7));
  assert.equal(state.encore,null);
  assert.equal(state.answering,false);
  assert.deepEqual(state.players.map(p=>p.mode),['rest','rest','live']);
  assert.ok(state.players.every(p=>p.midi===null && p.step===null));
  step(400);
  assert.equal(state.hits,5);
  assert.equal(state.replies,count);
});

test('three completed Encores earn a single operatic finish, then release all voices', () => {
  const {step,state}=playBand();
  for(let i=1;i<=3;i++) {
    rhythm(step);
    step(260);
    assert.equal(state.takes,i);
    assert.equal(state.replies,4*i);
    assert.equal(state.act,['','visitor','opera'][i-1]);
    assert.equal(state.encore,null);
  }
  step(163);
  assert.ok(state.players.every(p=>p.melt>.95));
  step(180);
  assert.equal(state.act,'');
  assert.ok(state.players.every(p=>p.mode==='rest' && !p.melt));
  assert.equal(state.hits,12);
});

test('a light hat pat spins the beanie, and a new touch interrupts Pip’s tickle roll', () => {
  const {step,state}=playBand();
  step(12,{...hit(0),tuft:true});
  step(34);
  assert.ok(Math.abs(state.players[0].spin-.5)<.02);
  step(80);
  for (const dx of [-.2,.2,-.2]) step(8,null,null,hit(.3,dx));
  step(34);
  assert.equal(state.act,'roll');
  assert.ok(state.players[2].roll>0 && state.players[2].mode==='skit');
  step(1,hit(.15));
  assert.equal(state.act,'');
  assert.equal(state.players[2].mode,'rest');
  assert.equal(state.players[0].mode,'live');
  step(150);
  assert.equal(state.players[0].spin,1);
});

test('idle requests leave room for each skit, never add taps and hand back control on the first frame', () => {
  const {step,state}=playBand(), seen=new Set();
  step(5,hit(.1));
  let stolen=false;
  for(let i=0;i<850;i++) {
    step(10);
    if(state.act) seen.add(state.act);
    if(state.hat>.96) stolen=true;
  }
  assert.deepEqual(seen,new Set(['wake','hat','sneeze','opera','wave','visitor']));
  assert.ok(stolen);
  assert.equal(state.hits,1);
  assert.equal(state.replies,0);
  step(1,null,hit(.6));
  assert.equal(state.act,'');
  assert.equal(state.players[1].mode,'live');
  step(90);
  assert.equal(state.hat,0);
});

const keyPress=(step,i,frames=10)=>{
  const notes=[];
  notes[i]=hit(.16);
  step(frames,...notes);
  step(10);
};

test('an invitation demonstrates the sequence, accepts a slow answer and lengthens the next call',()=>{
  const {step,state}=playBand();
  step(366);
  assert.equal(state.challenge.phase,'call');
  assert.equal(state.players[0].mode,'call');
  step(152);
  assert.equal(state.challenge.phase,'listen');
  assert.equal(state.hits,0);
  assert.equal(state.replies,0);
  const ask=state.challenge.pattern;
  assert.deepEqual(ask,[0,0,2]);
  keyPress(step,ask[0]);
  step(120);
  assert.equal(state.hint,0);
  assert.equal(state.challenge.matched,1);
  keyPress(step,ask[1]);
  step(195);
  assert.equal(state.hint,2);
  keyPress(step,ask[2]);
  assert.equal(state.wins,1);
  assert.equal(state.challenge.phase,'cheer');
  step(147);
  assert.equal(state.challenge.pattern.length,4);
  assert.equal(state.takes,0);
  assert.equal(state.replies,0);
  step(1,null,hit(.1));
  assert.equal(state.challenge,null);
  assert.deepEqual(state.players.map(p=>p.mode),['rest','live','rest']);
});

test('improvising keeps an entire partial answer, an ignored invitation leaves the stage free',()=>{
  const {step,state}=playBand();
  step(515);
  keyPress(step,0);
  keyPress(step,1);
  assert.equal(state.challenge,null);
  step(150);
  assert.equal(state.wins,0);
  assert.equal(state.replies,2);
  assert.equal(state.takes,0);
  step(1700);
  assert.equal(state.challenge,null);
  assert.equal(state.hits,2);
  assert.equal(state.wins,0);
});

test('the music box handles taps, continuous cranking and rays with no accidental notes',()=>{
  const read=instrument(layout);
  const key=(a,offset=0)=>({id:'left',hand:false,...at(1+crank.x+crank.r*Math.cos(a),
    crank.y+crank.r*Math.sin(a),crank.z+offset)});
  let n=0;
  for(let frame=0;frame<35;frame++){
    const action=read(.02,[],[key(0)]);
    n+=action.turn;
    assert.ok(action.pressed.every(p=>!p));
  }
  assert.equal(n,1);
  for(let f=1;f<=20;f++) n+=read(.02,[],[key(-f*Math.PI/10)]).turn;
  assert.equal(n,2);
  read(.15,[],[]);
  const ray={...key(0,1.4),dir:{x:0,y:0,z:-1}};
  assert.equal(read(.016,[],[ray]).turn,0);
  assert.equal(read(.016,[],[{...ray,active:true}]).turn,1);
  const combo=read(.016,[tip(0,.59,0)], [key(0)]);
  assert.deepEqual(combo.pressed.map(Boolean),[true,false,false]);
});

test('pinches follow the hat and curl past the poke volume, losing tracking releases the grip',()=>{
  for(const [i,y,prop] of [[0,.96,'hat'],[1,1.24,'curl']]){
    const read=instrument(layout);
    const sample=h=>read(.016,[tip(i,h,0)],[{id:'right',hand:true,active:true,
      shape:{tip:at(i,h),pinch:.91}}]).pressed[i];
    assert.equal(sample(y).prop,prop);
    assert.ok(sample(y+.38).pull>.36);
    assert.ok(sample(y-.26).pull<-.24);
    assert.ok(!read(.05,[],[]).pressed.some(Boolean));
  }
});

test('the controller tip can reach the crank ahead of its grip across wall sizes',()=>{
  for (const [w,h] of [[.6,.4],[1.1,.66],[2.8,1.8]]) {
    const wall=placement(w,h);
    const {x,y,z,s}=wall;
    const target={id:'left',x:x+s*(crank.x+crank.r),y:y+s*crank.y,d:z+s*crank.z};
    const grip={id:'left',hand:false,x:target.x,y:target.y-.018,z:target.d+.064};
    assert.ok(target.y-.16*s>=-h*.5);
    assert.ok(w*.5+.045-target.x>.22);
    const action=instrument(wall)(.016,[target],[grip]);
    assert.equal(action.turn,1);
    assert.ok(action.pressed.every(p=>!p));
  }
});

test('two arm holds stay independent, cheek contacts share one voice, high fives only fire on entry',()=>{
  const read=instrument(layout);
  const pair=(i,w,h,active)=>[-1,1].map((sign,k)=>({
    id:['left','right'][k],hand:false,active,...at(i+sign*w,h,.035),
  }));
  let hit=read(.016,[],pair(1,.415,.61,true)).pressed;
  assert.equal(hit[1].grips.length,2);
  const raised=pair(1,.415,.61,true);
  raised[0].y+=.19*layout.s;
  raised[1].y-=.18*layout.s;
  hit=read(.016,[],raised).pressed;
  assert.ok(hit[1].grips[0].pull>.16 && hit[1].grips[1].pull<-.14);
  read(.05,[],[]);
  hit=read(.016,[],pair(2,.214,.43,false)).pressed;
  assert.equal(hit[2].cheeks,true);
  assert.equal(hit.filter(Boolean).length,1);
  read(.05,[],[]);
  const five=pair(1,.433,.6,false).slice(0,1);
  assert.equal(read(.016,[],five).pressed[1].prop,'five');
  assert.ok(!read(.016,[],five).turn);
});

test('five styles change the arrangement while keeping every accent on the same player beat',()=>{
  const notes=[0,.38,.86,1.22].map((t,i)=>({t,i:i%3,duration:.19,depth:.21}));
  const scores=styles.map((_,i)=>arrange(notes,0,i));
  const leads=scores.map(plan=>plan.events.filter(e=>e.accent));
  for(const melody of leads) assert.deepEqual(melody.map(e=>e.at),notes.map(n=>n.t));
  assert.equal(new Set(leads.map(line=>line.map(n=>n.syllable).join())).size,5);
  const jazz=scores[1].events.find(e=>e.part==='band' && e.off);
  assert.ok(Math.abs(jazz.at-.38*.66)<.001);
  const band=ensemble(layout,{pop(){}});
  for(let i=1;i<=5;i++){
    band.update(.016,[],[],null,{turn:1});
    assert.equal(band.state.style,i%5);
  }
  assert.equal(band.state.hits,0);
});

function buildShow(step) {
  for(let i=0;i<35;i++){
    keyPress(step,i%3);
    step(30);
  }
  step(15);
}

test('a long jam reprises the player’s rhythm, ends in one finale, and resets',()=>{
  const {step,state}=playBand();
  buildShow(step);
  assert.ok(state.encore?.grand);
  assert.equal(state.concerts,1);
  assert.ok(state.buildup>.95);
  const length=state.encore.length;
  step(Math.ceil(100*length));
  assert.equal(state.act,'finale');
  step(60);
  assert.ok(state.inhale>.96);
  assert.ok(state.players.every(p=>p.mode==='skit'));
  step(150);
  assert.ok(state.players.every(p=>p.melt>.9));
  step(177);
  assert.equal(state.act,'');
  assert.equal(state.hits,35);
  assert.equal(state.concerts,1);
  assert.ok(state.players.every(p=>p.mode==='rest'));
  assert.ok(state.found.includes('audience') && state.found.includes('rainbow'));
});

test('interrupting a concert cancels its reprise and ending, a long single hold never starts a concert',()=>{
  const {step,state}=playBand();
  step(2000,hit(.3));
  assert.equal(state.concerts,0);
  step(350);
  buildShow(step);
  assert.ok(state.encore?.grand);
  step(1,hit(.23));
  assert.equal(state.encore,null);
  assert.equal(state.answering,false);
  assert.deepEqual(state.players.map(p=>p.mode),['live','rest','rest']);
  step(330);
  assert.equal(state.act,'');
  assert.equal(state.concerts,1);
});

test('rocking Bumbo to sleep starts a snore that stops as soon as the player returns',()=>{
  const {step,state}=playBand();
  for(const x of [-.2,.2,-.2,.2,-.2]) step(27,hit(.2,x));
  step(51);
  assert.equal(state.act,'sleep');
  assert.equal(state.players[0].syllable,'snore');
  step(1,null,hit(.1));
  assert.equal(state.act,'');
  assert.equal(state.players[0].mode,'rest');
});

test('memory stores bounded preferences and discoveries only, tolerating damaged or unavailable storage',()=>{
  let raw='{';
  const store={getItem:()=>raw,setItem:(_,s)=>{raw=s;}};
  const m=memories(store);
  assert.equal(m.favourite,0);
  for(let i=0;i<200;i++) m.play(3);
  m.find('baby'); m.find('baby'); m.find('unknown');
  m.save();
  assert.deepEqual(Object.keys(JSON.parse(raw)).sort(),['found','votes']);
  assert.ok(Math.max(...JSON.parse(raw).votes)<=64);
  const again=memories(store);
  assert.equal(again.favourite,3);
  assert.deepEqual(again.known,['baby']);
  const denied=memories({getItem(){throw Error()},setItem(){throw Error()}});
  denied.play(2); denied.save();
  assert.equal(denied.favourite,0);
});

test('idle discoveries cycle without recording music and swapped voices reset on touch',()=>{
  const {step,state}=playBand();
  let swapped=false;
  for(let i=0;i<2600;i++) {
    step(10);
    if (state.act==='swap' && state.players[0].mode==='skit') {
      assert.equal(state.players[0].voice,2);
      swapped=true;
    }
  }
  assert.ok(swapped);
  for (const act of ['visitor','baby','imitation','hide','swap','hiccup','birthday','rainbow']) {
    assert.ok(state.found.includes(act),act);
  }
  assert.equal(state.hits+state.replies+state.takes,0);
  step(1,hit(.1));
  assert.equal(state.players[0].voice,0);
  assert.equal(state.players[0].midi,null);
  assert.equal(state.act,'');
});
