import { Euler, Vector3, Quaternion } from 'three';
import { bubbles, fish, hold, ramp, clamp, smooth, END, plays, chorusBeat, moves, strength, turnOut, turnHome, reactions, accents } from './chart.js';

const pi=Math.PI;
const {sin,cos}=Math;
const facePlayer=new Quaternion(),lookAngles=new Euler(),local=new Quaternion();
const earTarget=new Vector3();

// Poses are evaluated at transport time, including the anticipation and recovery
// on either side of a note. Seeking never has to replay earlier keyframes.
export function pose(bop,b,t,input){
  const {base,body,head,face,sides}=bop;
  const act=input.act;
  const waiting=b<0,finished=b>=END;
  const {bass=0,reply=0,miss=0,talk=0,yaw=0,pitch=.25}=input;
  const five=input.five,impact=five?.recoil??0,joy=five?.joy??0;
  const greeting=waiting||finished;
  // Social contact owns gaze and the offered wrist. A pass owns the safe
  // side until recovery. Story holds outrank the dance and optional rewards.
  const focus=five?.attention??0;
  const direct=Math.max(focus,joy,impact,five?.reach??0);
  const beckon=strength(b,moves.beckon);
  let lean=0,tip=0,aim=0,brace=0,watch=0,relief=0,laugh=0,danger=false;
  for(const f of fish){
    if(b<f.start||b>=f.end)continue;
    danger=b<=f.arrival+.5;
    watch=hold(b,f.notice,f.notice+.56,f.warn-.54,f.warn);
    lean=f.side*hold(b,f.warn,f.lean,f.arrival+.35,f.recover);
    tip=f.side*hold(b,f.warn-.9,f.warn-.35,f.warn,f.warn+.5);
    aim=-f.side*hold(b,f.start,f.notice,f.arrival-1,f.arrival+.6)*(1-watch);
    brace=hold(b,f.warn-1,f.warn-.26,f.warn+.12,f.lean);
    const clear=hold(b,f.arrival+1,f.recover+.1,f.recover+.7,f.end-.1);
    if(f.side>0)relief=clear;else laugh=clear;
  }
  const freeze=act?act.stop:hold(b,265,266,270.2,272);
  const priority=direct>0||danger||act||freeze>0;
  const peek=strength(b,moves.peek);
  const popped=b-(input.popAt??-10),duet=b-(input.duetAt??-10);
  const bounce=priority?0:hold(popped,0,.19,.26,1.13);
  const delight=!priority&&duet>=0?strength(b,reactions.pride):0;
  const variant=(input.run??1)%3;
  const shake=variant===2?strength(b,reactions.shake):0;
  const phones=variant===1?relief:laugh;
  const stumble=variant===0?relief*sin(b*3.6):0;
  const check=copyGaze(input,b);
  let nod=0;
  for(let i=0;i<accents.length;i++)nod+=hold(b-accents[i],-.2,.07,.12,.62);
  const phrase=chorusBeat(b);
  const sway=hold(phrase,0,.9,7,8)*sin(phrase*pi/4);
  const shoulders=hold(phrase,15.8,16.1,19.7,20)*(.5-.5*cos(phrase*pi));
  const fins=Math.max(hold(phrase,19,21.8,22.7,24),strength(b,moves.release),hold(b,440,442,443,445));
  const trace=strength(b,moves.trace),arc=sin((b-243)*pi/8)*trace;
  const glance=act?act.look+act.turn:beckon+watch+peek+relief-laugh+delight+
    hold(b,206,207,207.4,208.3)+hold(b,445,446.3,447.7,449);
  const giggle=relief+laugh+delight+(act?.joy??0);
  const chuckle=giggle*sin(t*19);
  const turn=ramp(b,...turnOut)-ramp(b,...turnHome);
  const social=1-turn;
  const wave=waiting?(1-smooth((t-1.6)/1.1))*(1-direct):strength(b,moves.wave)*(1-direct);
  const cheer=act?act.joy:strength(b,moves.cheer);
  const up=strength(b,moves.raise);
  const copy=strength(b,moves.copy);
  const rush=strength(b,moves.rush);
  const swim=act?act.swim:Math.max(strength(b,moves.swim),hold(phrase,7.3,8.6,15.2,16),rush);
  const both=Math.max(strength(b,moves.both),rush);
  const cycleTime=(phrase>=0?(phrase-8)/4:Math.min(12,Math.max(0,b-72))/8+Math.max(0,b-84)/4)*2*pi;
  const stroke=act?act.stroke:cycleTime-.22*sin(cycleTime);
  const rock=swim*(1-both)*sin(stroke-.37);
  const breathe=sin(t*3.35)*Number(greeting);
  const prompt=greeting?hold((t+1)%5,2,2.6,3.2,4)*(1-focus):0;
  const wink=greeting?hold(t%5,1.3,1.42,1.63,1.76)*(1-focus):hold(b,2,2.18,2.52,2.8)+hold(b,453,453.2,453.6,454);
  const groove=strength(b,moves.groove);
  const dance=hold(b,2,4,10,11)+groove+cheer;
  const roll=sin(b*pi/2)*dance*.082+.15*stumble-.32*sway-.09*arc;
  const shift=sin(b*pi/2-.42)*dance+5.8*sway+1.85*arc;
  const dip=up*.07+(priority?0:reply*.07+miss*.10)+.11*bounce+.055*chuckle;
  const shoulder=copy*((input.hands?.[1]?.lift??0)-(input.hands?.[0]?.lift??0));
  const stride=turn*pi;
  base.rotation.y=stride;
  body.position.set(50*lean-9*tip+roll*75+12*rock+13*shift,
    137+17*shoulders-19*brace-7*nod-12*Math.abs(lean)-dip*80-7*swim+4*breathe+9*freeze-5*swim*cos(stroke*2),5*swim*sin(stroke));
  body.rotation.set(.12*turn+.42*swim+dip-.06*cheer+.085*both*cos(stroke)-.105*freeze,
    -1.09*glance+.33*rock+.12*aim+.05*chuckle,
    -.64*lean+.13*tip+roll+.098*rock+.10*shoulder+.12*bounce*(input.popSide??0)*(1-Math.abs(lean)),'ZXY');
  head.rotation.set(-social*pitch-.46*Math.abs(glance)-.17*turn-.27*swim+dip+.082*nod-.15*freeze+.057*breathe,
    yaw*social+.35*check-1.56*glance+.59*arc+.64*aim-.14*shoulder+.09*groove*sin(b*pi/2)-.25*relief+.25*laugh,
    -.11*wave-.14*lean+.15*glance+.21*prompt+.095*chuckle+.18*miss*sin(12*t)-.5*roll+.12*shake*sin(26*t),'YXZ');
  const slip=act?.slip??0;
  if(bop.ears){
    const ear=bop.ears[0];
    ear.position.y=-3-slip*85-(act?.jolt??0)*17;
    ear.position.z=-6+28*slip;
    ear.position.x=-110-55*slip;ear.rotation.z=.75*slip;
    ear.rotation.x=-.32*slip;
  }
  if(act){
    body.position.y-=27*act.reaction;
    body.rotation.z+=.22*act.stop-.14*act.catchEar+.19*act.reaction;
    head.rotation.z-=.43*act.stop-.29*slip+.18*act.jolt;
    head.rotation.x-=.17*act.listen+.28*act.reaction+.11*act.stop;
    if(!act.hurry){
      // Keep the slipping cup on the near side of the turned waist. Hold
      // the same orientation irrespective of the child's motion while frozen.
      const look=Math.max(act.look,act.turn);
      facePlayer.setFromEuler(lookAngles.set(-.47+.19*slip,.17+.12*slip+.18*act.peek,
        -.19*act.stop+.13*act.jolt,'YXZ'));
      local.copy(base.quaternion).multiply(body.quaternion).invert().multiply(facePlayer);
      head.quaternion.slerp(local,look);
    }
  }
  const dart=priority?null:input.dart;
  if(dart?.weight){
    head.rotation.y+=dart.weight*dart.look;
    head.rotation.x+=dart.weight*(.45*pitch-.25*dart.high);
  }
  body.rotation.x+=.14*impact;
  head.rotation.x+=.19*impact-.09*joy;
  head.rotation.y+=(input.offer??1)*(.13*focus+.23*prompt);
  const scan=prompt*.085*sin(4*t);
  face.gaze.value.set(.15*(yaw*social+aim-glance)-.18*shoulder+.20*check+scan+.16*focus*(input.offer??1),.075*pitch*social+.045*freeze);
  if(slip){face.gaze.value.x-=.24*slip;face.gaze.value.y-=.31*slip;}
  if(dart?.weight)face.gaze.value.x+=.29*dart.look*dart.weight;
  const blink=.1+.9*clamp(Math.abs((t+1.1)%3.37-1.65)*13);
  face.lid.value=Math.max(watch,freeze,blink*(1-.93*hold(priority?-1:popped,0,.09,.16,.39)));
  face.wink.value=wink;
  const surprise=Math.max(act?.reaction??0,watch,freeze,miss*(1-giggle));
  face.mood.value.set(Math.max(dart?.grin??0,cheer,joy,reply,up*.8,giggle,peek*.66)*(1-surprise),surprise);
  face.talk.value=talk;

  let cue=lean+.64*sway+.68*arc;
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
    const invite=offered*(greeting?1:direct);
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
    const fin=Math.abs(sway);
    x+=fin*102+fins*158+shoulders*33;
    y+=fin*79-s*sway*60+shoulders*118+fins*(121+49*sin(phrase*pi/2));
    z+=fins*75+fin*46;
    if(s>0&&trace){
      x+=trace*78+arc*126;
      y+=trace*(141+53*cos((b-243)*pi/8));
      z+=trace*131;
    }
    x-=openWide*68;
    z+=openWide*96;

    if(weight>0){
      x+=(px/weight-x)*pop;
      y+=(py/weight-y)*pop;
      z+=(pz/weight-z)*pop;
    }
    y+=windup;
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
      if(reachEar){
        earTarget.set(-170,48-85*slip+14*act.jolt,16).applyQuaternion(head.quaternion).add(head.position);
        x+=reachEar*(earTarget.x-x);y+=reachEar*(earTarget.y-y);z+=reachEar*(earTarget.z-z);
      }
      x+=signal*(act.hurry?109:48);
      y+=signal*(act.hurry?185+36*sin(13*t):195);
      z+=signal*(act.hurry?79:83);
      if(signal&&!act.hurry){
        earTarget.set(-52,-87,163).applyQuaternion(head.quaternion).add(head.position);
        x+=signal*(earTarget.x-x);y+=signal*(earTarget.y-y);z+=signal*(earTarget.z-z);
      }
    }
    if(dart?.catch&&!offered){
      x+=dart.catch*(253-x);y+=dart.catch*(247-y);z+=dart.catch*(117-z);
    }
    const swing=.46*wag*sin(7*t)+.24*reach*sin(9*t)+fix*.74*sin(t*30)+cheer*.27*sin(t*10+variant);
    hand.position.set(s*x,y,z);
    const open=clamp(Math.max(high,guide,reach,pop,tap,flinch,.72*shrug,fin,fins,s>0?trace:0));
    const angle=((2.67-2.47*high-1.56*guide-.85*other-2.35*reach)*(1-pop)+.31*pop-2.8*tap)*(1-follow)
      +follow*(.28-.54*mimic);
    hand.rotation.set(.18+.24*pop+1.09*drum+.28*reach*sin(8*t)+.64*catchWater+.37*both*sin(stroke-.54),
      -s*(.95*(1-open)+.72*both+.31*guide+.44*shrug),
      -s*(angle-paddle*(1.13+1.13*cos(cycle))-both*(1.27+.4*cos(stroke)))+swing+.9*s*flinch,'ZXY');
    const fold=(1-follow)*(.59*(1-open)+.44*reach*(1+sin(8*t)))+follow*(mirror?.curl??0)*1.18;
    for(let i=0;i<fingers.length;i++)fingers[i].rotation.x=fold*(.78+.18*i);
    thumb.rotation.x=.22+.45*fold;
    hand.rotation.z*=1-.73*Math.max(fins,fin,s>0?trace:0);
    if(dart?.catch&&!offered)hand.rotation.z*=1-dart.catch;
    if(act){
      const signal=s>0?act.signal:0;
      hand.rotation.z*=1-Math.max(signal,act.stop,act.catchEar);
      hand.rotation.z+=s*(.47*act.stop+signal*.17);
      for(let i=0;i<3;i++)fingers[i].rotation.x=(1-act.stop)*fingers[i].rotation.x+
        (i===0||act.hurry?0:1.27*signal);
    }
    hand.scale.setScalar(1);
    const extend=offered*(five?.reach??0);
    if(extend>0)aimGlove(bop,hand,fingers,s,five,extend);
    else for(let i=0;i<3;i++)fingers[i].rotation.z=-s*(i-1)*.17;
    arm.a.position.set(s*76,70+18*guide+24*shoulders+14*pop+11*shrug+8*flinch,13*catchWater+9*both*cos(stroke));
    arm.solve(hand.position,s*(19+extend*169+13*high+15*paddle+18*both),-12-extend*(78+42*impact)-21*high-9*guide+17*catchWater,
      -22-20*shrug);
  }
  const accent=Math.max(joy,bounce,delight,fins,shoulders*.85);
  const side=phrase>=0?Math.sign(sway||sin(phrase*pi/2)):delight||joy?0:input.popSide;
  bop.settle(Math.max(bass,joy),Math.min(1,Math.max(-1,cue)),input.bands,accent,side);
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
