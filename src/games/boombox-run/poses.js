import { Vector3, Quaternion } from 'three';
import { bubbles, fish, hold, ramp, clamp, smooth, END, plays, moves, strength, turnOut, turnHome, reactions, accents } from './chart.js';

const pi=Math.PI;
const {sin,cos}=Math;

// Poses are evaluated at transport time, including the anticipation and recovery
// on either side of a note. Seeking never has to replay earlier keyframes.
export function pose(bop,b,t,input){
  const {base,body,head,face,sides}=bop;
  const act=input.act;
  const waiting=b<0,finished=b>=END;
  const {bass=0,reply=0,miss=0,talk=0,yaw=0,pitch=.25}=input;
  const five=input.five,impact=five?.recoil??0,joy=five?.joy??0;
  const greeting=waiting||finished;
  const beckon=strength(b,moves.beckon);
  // Leave a beat for the player to see the warning face BEFORE the lean.
  const watch=strength(b,moves.watch);
  const freeze=act?act.stop:hold(b,95.0,95.65,96.38,97.22);
  const relief=strength(b,moves.relief);
  const laugh=strength(b,moves.laugh);
  const peek=strength(b,moves.peek);
  const popped=b-(input.popAt??-10),duet=b-(input.duetAt??-10);
  const bounce=hold(popped,0,.19,.26,1.13);
  // A hit never pulls the showing hand down or turns Bop away mid-note.
  const delight=duet>=0?strength(b,reactions.pride):0;
  const variant=(input.run??1)%3;
  const shake=variant===2?strength(b,reactions.shake):0;
  const phones=variant===1?relief:laugh;
  const stumble=variant===0?relief*sin((b-107)*3.6):0;
  const check=copyGaze(input,b);
  let nod=0;
  for(let i=0;i<accents.length;i++)nod+=hold(b-accents[i],-.2,.07,.12,.62);
  const doubleTake=hold(b,109.94,110.35,110.56,111.27);
  const glance=act?act.look+act.turn:beckon+watch+peek+relief-laugh+delight-doubleTake;
  const giggle=relief+laugh+delight;
  const chuckle=giggle*sin(t*19);
  const turn=ramp(b,turnOut[0],turnOut[1])-ramp(b,turnHome[0],turnHome[1]);
  const social=1-turn;
  const wave=waiting?1-smooth((t-1.6)/1.1):strength(b,moves.wave);
  const cheer=act?act.joy:strength(b,moves.cheer);
  const up=strength(b,moves.raise);
  const copy=strength(b,moves.copy);
  const swim=act?act.swim:strength(b,moves.swim),both=strength(b,moves.both);
  const cycleTime=(Math.min(8,Math.max(0,b-32))/8+Math.max(0,b-40)/4)*2*pi;
  // Linger at extension and accelerate through the catch.
  const stroke=act?act.stroke:cycleTime-.22*sin(cycleTime);
  const rock=swim*(1-both)*sin(stroke-.37);
  const breathe=sin(t*3.35)*Number(greeting);
  const prompt=waiting?hold((t+1)%5,2,2.6,3.2,4):0;
  const wink=waiting?hold(t,1.3,1.42,1.63,1.76):hold(b,2,2.18,2.52,2.8)+hold(b,125,125.2,125.6,126);
  const groove=strength(b,moves.groove);
  const dance=hold(b,1,3,19,21)+groove+cheer;
  let lean=0,tip=0,aim=0;
  for(const f of fish){
    // With the back to the player, local +X maps to the player's left.
    lean+=f.side*hold(b,f.warn,f.warn+1.65,f.arrival+.35,f.arrival+2.3);
    tip+=f.side*hold(b,f.warn-.9,f.warn-.35,f.warn,f.warn+.5);
    aim-=f.side*hold(b,f.start,f.start+.57,f.arrival-1,f.arrival+.6);
  }
  aim*=1-Math.max(watch,doubleTake,relief,laugh); // Finish the glance before tracking the next fish.
  const brace=hold(b,99,99.74,100.12,101.5)+hold(b,110.26,110.84,111.1,112.5);
  const roll=sin(b*pi/2)*dance*.082+.15*stumble;
  const shift=sin(b*pi/2-.42)*dance;
  const dip=up*.07+reply*.07+miss*.10+.11*bounce+.055*chuckle;
  const shoulder=copy*((input.hands?.[1]?.lift??0)-(input.hands?.[0]?.lift??0));
  const stride=turn*pi;
  base.rotation.y=stride;
  body.position.set(50*lean-9*tip+roll*75+12*rock+13*shift,
    137-19*brace-7*nod-12*Math.abs(lean)-dip*80-7*swim+4*breathe+9*freeze-5*swim*cos(stroke*2),5*swim*sin(stroke));
  body.rotation.set(.12*turn+.42*swim+dip-.06*cheer+.085*both*cos(stroke)-.105*freeze,
    -1.09*glance+.33*rock+.12*aim+.05*chuckle,
    -.64*lean+.13*tip+roll+.098*rock+.10*shoulder+.12*bounce*(input.popSide??0)*(1-Math.abs(lean)),'ZXY');
  head.rotation.set(-social*pitch-.46*Math.abs(glance)-.17*turn-.27*swim+dip+.082*nod-.15*freeze+.057*breathe,
    yaw*social+.35*check-1.56*glance+.64*aim-.14*shoulder+.09*groove*sin(b*pi/2)-.25*relief+.25*laugh,
    -.11*wave-.14*lean+.15*glance+.21*prompt+.095*chuckle+.18*miss*sin(12*t)-.5*roll+.12*shake*sin(26*t),'YXZ');
  const slip=act?.slip??0;
  if(bop.ears){
    const ear=bop.ears[1];
    ear.position.y=-3-slip*51-(act?.jolt??0)*17;
    ear.position.z=-6-32*slip;
    ear.position.x=110+54*slip;ear.rotation.z=-.66*slip;
    ear.rotation.x=-.32*slip;
  }
  if(act){
    body.position.y-=27*act.reaction;
    body.rotation.z+=.22*act.stop-.14*act.catchEar+.19*act.reaction;
    head.rotation.z-=.43*act.stop-.29*slip+.18*act.jolt;
    head.rotation.x-=.17*act.listen+.28*act.reaction+.11*act.stop;
    head.rotation.y+=.47*slip+.54*act.peek-.38*act.listen;
  }
  const dart=input.dart;
  if(dart?.weight){
    head.rotation.y+=dart.weight*dart.look;
    head.rotation.x+=dart.weight*(.45*pitch-.25*dart.high);
  }
  const focus=five?.attention??0;
  body.rotation.x+=.14*impact;
  head.rotation.x+=.19*impact-.09*joy;
  head.rotation.y+=(input.offer??1)*(.13*focus+.23*prompt);
  const scan=prompt*.085*sin(4*t);
  face.gaze.value.set(.15*(yaw*social+aim-glance)-.18*shoulder+.20*check+scan+.16*focus*(input.offer??1),.075*pitch*social+.045*freeze);
  if(dart?.weight)face.gaze.value.x+=.29*dart.look*dart.weight;
  const blink=.1+.9*clamp(Math.abs((t+1.1)%3.37-1.65)*13);
  face.lid.value=Math.max(watch,freeze,blink*(1-.93*hold(popped,0,.09,.16,.39)));
  face.wink.value=wink;
  const surprise=Math.max(act?.reaction??0,watch,freeze,miss*(1-giggle));
  face.mood.value.set(Math.max(dart?.grin??0,cheer,joy,reply,up*.8,giggle,peek*.66)*(1-surprise),surprise);
  face.talk.value=talk;

  let cue=lean;
  for(const {s,foot,hand,arm,fingers,thumb} of sides){
    // Counter-rotate the loaded boot. Only the pivoting boot steps.
    const phase=b<turnHome[0]?clamp((b-turnOut[0])/(turnOut[1]-turnOut[0])):clamp((b-turnHome[0])/(turnHome[1]-turnHome[0]));
    const first=s<0?0:1;
    const step=phase*4-first;
    const part=smooth(step)+smooth(step-2);
    const lift=sin(pi*smooth(step))+sin(pi*smooth(step-2));
    const footAngle=(b<turnHome[0]?part:2-part)*pi/2-stride;
    foot.position.set(s*46*cos(footAngle),lift*19,-s*46*sin(footAngle));
    foot.rotation.x=0;
    foot.rotation.y=footAngle+s*.13;

    // Wrist paths in waist space. The flexible elbow divides each arc.
    const side=s===1?1:0,guide=clamp(s*lean),other=clamp(-s*lean);
    const mirror=input.hands?.[side];
    const follow=copy*(mirror?.confidence??0);
    const mimic=follow*(mirror?.lift??0);
    const offered=s===(input.offer??1)?1:0;
    const invite=offered*(greeting?1:Math.max(1-ramp(b,2,4),ramp(b,126.35,128)));
    const wag=offered*wave;
    const high=Math.max(up,cheer,mimic,invite);
    const reach=beckon*(1-side);
    const cycle=stroke+(s<0?pi:0);
    const paddle=swim*(1-both);
    const catchWater=sin(cycle-.52)*paddle;
    const shrug=swim*(1+cos(cycle))*.5*(1-both)+.5*both*(1+cos(stroke));
    const flinch=freeze+watch*.6+brace*.72;
    const spread=.5-.5*cos(stroke);
    // Back toward the player. Local +X is their left. Blend consecutive
    // positions of the same wrist into a sweep, without dropping in between.
    let weight=0,px=0,py=0,pz=0,drum=0,windup=0,openWide=0;
    for(let i=0;i<bubbles.length;i++){
      const e=bubbles[i];
      if(b<e.prepare||b>e.recover||!plays(e,input.run)||e.hand&&e.hand!==-s)continue;
      const k=hold(b,e.prepare,e.strike,e.release,e.recover);
      const ready=hold(b,e.prepare-.01,e.prepare+.32,e.prepare+.36,e.strike);
      const beatDown=e.pattern==='drum';
      const wings=e.pattern==='butterfly';
      const giant=e.pattern==='giant';
      // Both wrists must clear the silhouette from the centred sightline.
      const span=Math.abs(e.lane);
      const width=222+193*span;
      const forward=54;
      px+=k*(giant?261:e.pass?298:width);
      py+=k*(giant?47:e.pass?306-e.drop*235:260-479*e.drop);
      pz+=k*(giant?136:e.pass?46:forward+e.reach*64);
      if(beatDown)drum+=k;
      windup+=ready*(beatDown?189:30);
      if(wings)openWide+=ready;
      weight+=k;
    }
    const pop=clamp(weight);
    if(guide>.05||reach>.05||high>.1)cue+=s*(guide*.36+reach+.48*high);
    cue+=s*(pop*.96+.4*paddle*Math.max(0,cos(cycle)));
    let x=124+high*66+guide*157+other*30+reach*42+roll*50*s;
    let y=-9+high*(181+cheer*20)+guide*186+other*20+reach*121;
    let z=46+invite*43+reach*99+other*39;
    x+=paddle*(46+33*cos(cycle)) +both*(-69+161*spread)+flinch*30;
    y+=paddle*(83+91*cos(cycle))+both*(55+36*cos(stroke)) +74*flinch+22*giggle+11*chuckle;
    z+=paddle*105*sin(cycle)+both*(42+100*cos(stroke))+19*flinch;
    y+=10*dance*sin(b*pi+s)+10*wag*sin(6*t);
    x-=openWide*68;
    z+=openWide*96;
    y+=windup;
    if(weight>0){
      x+=(px/weight-x)*pop;
      y+=(py/weight-y)*pop;
      z+=(pz/weight-z)*pop;
    }
    // Touch the outside of the ear cup after a pass, or jiggle a stuck wrist.
    const tap=phones*(s===(variant===1?1:-1)?1:0);
    const fix=s===1?shake:0;
    x+=tap*(177-x)+fix*(34+18*sin(t*30));
    y+=tap*(166-y)+fix*127;
    z+=tap*(-4-z)+fix*31;
    // Mirror side-to-side sweeps and reaches. Move the wrist forward when
    // crossing the visor so a low or crossed hand never enters the shell.
    if(follow>0){
      const sideX=s*mirror.across;
      const over=1-ramp(sideX,.11,.31);
      x+=follow*(Math.max(-100,Math.min(255,sideX*450+53))-x);
      y+=follow*(200*mirror.lift-18-y);
      z+=follow*(81+135*mirror.forward+76*over-z);
    }

    if(act){
      const reachEar=s>0?act.catchEar:0;
      const signal=s>0?act.signal:0;
      const lock=act.stop;
      x+=lock*((s>0?221:241)-x);
      y+=lock*((s>0?112:239)-y);
      z+=lock*(44-z);
      x+=reachEar*(177-x);y+=reachEar*(61+14*act.jolt-y);z+=reachEar*(-111-z);
      x+=signal*(act.hurry?109:48);
      y+=signal*(act.hurry?185+36*sin(13*t):195);
      z+=signal*(act.hurry?79:83);
    }
    if(dart?.catch&&!offered){
      x+=dart.catch*(253-x);y+=dart.catch*(247-y);z+=dart.catch*(117-z);
    }
    const swing=.46*wag*sin(7*t)+.24*reach*sin(9*t)+fix*.74*sin(t*30)+cheer*.27*sin(t*10+variant);
    hand.position.set(s*x,y,z);
    const open=Math.max(high,guide,reach,pop,tap,flinch,.72*shrug);
    const angle=((2.67-2.47*high-1.56*guide-.85*other-2.35*reach)*(1-pop)+.31*pop-2.8*tap)*(1-follow)
      +follow*(.28-.54*mimic);
    hand.rotation.set(.18+.24*pop+1.09*drum+.28*reach*sin(8*t)+.64*catchWater+.37*both*sin(stroke-.54),
      -s*(.95*(1-open)+.72*both+.31*guide+.44*shrug),
      -s*(angle-paddle*(1.13+1.13*cos(cycle))-both*(1.27+.4*cos(stroke)))+swing+.9*s*flinch,'ZXY');
    const fold=(1-follow)*(.59*(1-open)+.44*reach*(1+sin(8*t)))+follow*(mirror?.curl??0)*1.18;
    for(let i=0;i<fingers.length;i++)fingers[i].rotation.x=fold*(.78+.18*i);
    thumb.rotation.x=.22+.45*fold;
    if(dart?.catch&&!offered)hand.rotation.z*=1-dart.catch;
    if(act){
      const signal=s>0?act.signal:0;
      hand.rotation.z*=1-Math.max(signal,act.stop);
      hand.rotation.z+=s*(.47*act.stop+signal*.17);
      for(let i=0;i<3;i++)fingers[i].rotation.x=(1-act.stop)*fingers[i].rotation.x+
        (i===0||act.hurry?0:1.27*signal);
    }
    hand.scale.setScalar(1);
    const extend=offered*(five?.reach??0);
    if(extend>0)aimGlove(bop,hand,fingers,s,five,extend);
    else for(let i=0;i<3;i++)fingers[i].rotation.z=-s*(i-1)*.17;
    arm.a.position.set(s*76,70+18*guide+14*pop+11*shrug+8*flinch,13*catchWater+9*both*cos(stroke));
    arm.solve(hand.position,s*(19+extend*169+13*high+15*paddle+18*both),-12-extend*(78+42*impact)-21*high-9*guide+17*catchWater,
      -22-20*shrug);
  }
  bop.settle(Math.max(bass,joy),Math.min(1,Math.max(-1,cue)),input.bands,Math.max(joy,bounce,delight),delight?0:input.popSide);
}

// Look at the more active hand while copying. Confidence eases out when lost.
function copyGaze(input,b){
  if(!input.hands||b<moves.copy[0]||b>moves.copy[3])return 0;
  const [left,right]=input.hands;
  const l=left.lift*left.confidence,r=right.lift*right.confidence;
  return strength(b,moves.copy)*clamp(l+r)*(r-l);
}

// Convert the front of the padded palm from glass metres into the moving
// waist frame. This cancels idle sway, nods and impact recoil at the wrist.
const goal=new Vector3(),pad=new Vector3(),q=new Quaternion(),glassQ=new Quaternion();
function aimGlove(bop,hand,fingers,s,five,k){
  const {root,body}=bop;
  root.parent.localToWorld(goal.copy(five.point));
  body.worldToLocal(goal);
  body.getWorldQuaternion(q).invert().multiply(root.parent.getWorldQuaternion(glassQ));
  const scale=1+.29*k;
  pad.set(0,28,22).multiplyScalar(scale).applyQuaternion(q);
  hand.position.lerp(goal.sub(pad),k);
  hand.quaternion.slerp(q,k);
  hand.scale.setScalar(scale);
  for(let i=0;i<3;i++){
    fingers[i].rotation.z=-s*(i-1)*(.17+k*(.1+.105*five.attention));
    fingers[i].rotation.x*=1-k;
  }
}
