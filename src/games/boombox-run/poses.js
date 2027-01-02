import { Euler, Vector3, Quaternion } from 'three';
import {cueAt,hold,ramp,clamp,smooth,END,chorusBeat,turnOut,turnHome,accents} from './chart.js';

import {coaching} from './route.js';

const pi=Math.PI;
const {sin,cos}=Math;
const facePlayer=new Quaternion(),lookAngles=new Euler(),local=new Quaternion();
const earTarget=new Vector3();

// Poses are evaluated at transport time, including the anticipation and recovery
// on either side of a note. Seeking never has to replay earlier keyframes.
export function pose(bop,b,t,input){
  const {base,body,head,face,sides}=bop;
  const act=input.act;
  const {star,duck,sway,shield,catchSide}=coaching(b);
  const waiting=b<0,finished=b>=END;
  const {bass=0,reply=0,miss=0,talk=0,yaw=0,pitch=.25}=input;
  const five=input.five,impact=five?.recoil??0,joy=five?.joy??0;
  const greeting=waiting||finished;
  // Social contact owns gaze and the offered wrist. A pass owns the safe
  // side until recovery. Story holds outrank the dance and optional rewards.
  const focus=five?.attention??0;
  const direct=Math.max(focus,joy,impact,five?.reach??0);
  const d=cueAt(b),pass=d?.pass;
  const notice=pass?hold(b,pass.warn,pass.warn+.22,pass.warn+.32,pass.warn+.87):0;
  const practice=hold(b,189,190.4,190.9,191.96);
  const lean=d?-d.side*hold(b,d.start,d.start+(pass?1.46:1.16),d.end-.8,d.end)*(pass?1:.72):practice;
  const brace=notice*.57,aim=-.77*lean+notice*(pass?.side??0);
  const freeze=act?act.stop:0;
  const priority=direct>0||pass||act||freeze>0;
  const popped=b-(input.popAt??-10),duet=b-(input.duetAt??-10);
  const bounce=priority?0:hold(popped,0,.19,.26,1.13);
  const delight=direct||pass||freeze?0:hold(duet,0,.43,1.5,2.5);
  const variant=(input.run??1)%3;
  let nod=0;
  for(const k of accents)nod+=hold(b-k,-.2,.07,.12,.62);
  const phrase=chorusBeat(b);
  // Pull twice, then hold both hands forward as the reef goes by.
  // The last "swim, swim, zoom" uses twice the space of a normal hook.
  const shoulders=phrase<0?0:.22*(1-cos(phrase*pi));
  const fins=hold(b,55,56,70,72);
  const wiggle=hold(b,71,72,87,88);
  const circles=hold(b,255,256,271,272);
  const wave=hold(b,488,490,500,503);
  const trapped=hold(b,388,393,415,417)*(1-(input.freed??0));
  const show=hold(b,108,109,110,111);
  const playing=Math.max(hold(b,120,122,131,134),hold(b,168,170,179,182));
  const pulling=phrase>=0?hold(phrase,0,.32,3.8,4.2):hold(b,8,9,15,16);
  const glide=phrase>=0?hold(phrase,3.7,4.35,7.3,9.5):hold(b,15,16,21,23);
  const glance=act?act.look+act.turn:hold(b,311,312,313,314.7);
  const giggle=delight+(act?.joy??0);
  const chuckle=giggle*sin(t*19);
  const chase=b>=308;
  const away=chase?[310,314]:turnOut,home=chase?[389,392]:turnHome;
  const turn=ramp(b,...away)-ramp(b,...home);
  const social=1-turn;
  const cheer=act?act.joy:hold(b,517,519,520,521);
  const both=Math.max(pulling,circles);
  const tiny=hold(b,364,365,368,370);
  const previewPaddle=hold(b,316,317,319,320);
  const swim=act?act.swim:Math.max(both,previewPaddle);
  const stroke=act?act.stroke:phrase>=0?phrase*pi:b<24?(b-8)*pi/2:(b-256)*pi/3;
  const rock=swim*(1-both)*sin(stroke-.37);
  const breathe=sin(t*3.35)*Number(greeting);
  const prompt=greeting?hold((t+1)%5,2,2.6,3.2,4)*(1-focus):0;
  const wink=greeting?hold(t%5,1.3,1.42,1.63,1.76)*(1-focus):hold(b,2,2.18,2.52,2.8)+hold(b,517,517.2,517.6,518);
  const dance=phrase>=0?1:Math.max(playing,cheer,wiggle);
  const roll=sin(b*pi/2)*dance*.052+.23*wiggle*sin(3.5*b)+.16*trapped*sin(2*b);
  const shift=sin(b*pi/2-.42)*dance;
  const dip=(priority?0:reply*.07+miss*.10)+.11*bounce+.055*chuckle;
  const stride=turn*pi;
  base.rotation.y=stride;
  body.position.set(50*lean+roll*75+12*rock+13*shift,
    137+17*shoulders-19*brace-7*nod-12*Math.abs(lean)-dip*80-7*swim+4*breathe+9*freeze-5*swim*cos(stroke*2),5*swim*sin(stroke));
  body.rotation.set(.12*turn+.42*swim+dip-.06*cheer+.085*both*cos(stroke)-.105*freeze,
    -1.09*glance+.33*rock+.12*aim+.05*chuckle,
    -.64*lean+roll+.098*rock+.12*bounce*(input.popSide??0)*(1-Math.abs(lean)),'ZXY');
  head.rotation.set(-social*pitch-.46*Math.abs(glance)-.17*turn-.27*swim+dip+.082*nod-.15*freeze+.057*breathe,
    yaw*social-1.56*glance+.64*aim+.09*dance*sin(b*pi/2),
    -.14*lean+.15*glance+.21*prompt+.095*chuckle+.18*miss*sin(12*t)-.5*roll,'YXZ');
  head.rotation.z+=wiggle*.21*sin(3.5*b-.4);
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
  // Dip the torso above planted boots. Counter-rotate for a rear-facing
  // guide in the chase so the visible lean always points to open water.
  body.position.y-=duck*72;
  body.position.x+=sway*75*(1-2*turn);
  body.rotation.x+=.76*duck+.14*impact;
  body.rotation.z-=.57*sway*(1-2*turn);
  head.rotation.x-=.33*duck;
  head.rotation.z+=.23*hold(b,290,291,293,294)*sin(5*b);
  head.rotation.y+=star*.49;

  head.rotation.x+=.19*impact-.09*joy;
  head.rotation.y+=(input.offer??1)*(.13*focus+.23*prompt);
  const scan=prompt*.085*sin(4*t);
  face.gaze.value.set(.15*(yaw*social+aim-glance)+scan+.16*focus*(input.offer??1),.075*pitch*social+.045*freeze);
  if(slip){face.gaze.value.x-=.24*slip;face.gaze.value.y-=.31*slip;}
  const blink=.1+.9*clamp(Math.abs((t+1.1)%3.37-1.65)*13);
  face.lid.value=Math.max(freeze,blink*(1-.93*hold(priority?-1:popped,0,.09,.16,.39)));
  face.wink.value=wink;
  const surprise=Math.max(act?.reaction??0,freeze,trapped,miss*(1-giggle));
  face.mood.value.set(Math.max(cheer,joy,reply,delight,giggle)*(1-surprise),surprise);
  face.talk.value=talk;

  let cue=lean;
  for(const {s,foot,hand,arm,fingers,thumb} of sides){
    // Counter-rotate the loaded boot. Only the pivoting boot steps.
    const phase=b<home[0]?clamp((b-away[0])/(away[1]-away[0])):clamp((b-home[0])/(home[1]-home[0]));
    const first=s<0?0:1;
    const step=phase*4-first;
    const part=smooth(step)+smooth(step-2);
    const lift=sin(pi*smooth(step))+sin(pi*smooth(step-2));
    const footAngle=(b<home[0]?part:2-part)*pi/2-stride;
    foot.position.set(s*46*cos(footAngle),lift*19,-s*46*sin(footAngle));
    foot.rotation.x=0;
    foot.rotation.y=footAngle+s*.13;

    // Wrist paths in waist space. The flexible elbow divides each arc.
    const guide=clamp(s*lean),other=clamp(-s*lean);
    const offered=s===(input.offer??1)?1:0;
    const invite=offered*(greeting?1:direct);
    const high=Math.max(cheer,invite);
    const reach=s>0?hold(b,313,315,316,317):0;
    const cycle=stroke+(s<0?pi:0);
    const paddle=swim*(1-both);
    const catchWater=sin(cycle-.52)*paddle;
    const shrug=swim*(1+cos(cycle))*.5*(1-both)+.5*both*(1+cos(stroke));
    const flinch=freeze+brace*.72;
    const radius=1-.60*circles*ramp(b,263,266);
    const pop=Math.max(s>0?show:0,playing*hold((b+(s>0?2:0))%4,0,1,1.6,3.4));
    if(guide>.05||reach>.05||high>.1)cue+=s*(guide*.36+reach+.48*high);
    cue+=s*(pop*.96+.4*paddle*Math.max(0,cos(cycle)));
    let x=124+high*66+guide*157+other*30+reach*151+roll*50*s*(1-pulling);
    let y=-9+high*(181+cheer*20)+guide*186+other*20+reach*174;
    let z=46+invite*43+reach*99+other*39;
    x+=paddle*(46+33*cos(cycle))+both*(-60+(86-100*cos(stroke))*radius)+flinch*30;
    y+=paddle*(83+91*cos(cycle))+both*(103+radius*55*sin(stroke)) +74*flinch+22*giggle+11*chuckle;
    z+=paddle*105*sin(cycle)+both*(95+radius*80*cos(stroke))+19*flinch;
    y+=10*dance*sin(b*pi+s);
    x+=fins*(173+28*cos(b*1.6+s))+shoulders*21;
    y+=shoulders*24+fins*(156+56*sin(b*1.6+s));
    z+=fins*(91+42*cos(b*1.6+s));
    x+=(71-x)*glide+pop*93+38*wiggle*sin(3*b+s)+65*trapped;
    y+=(87-y)*glide+pop*161+wiggle*106+trapped*(128+32*sin(5*b+s));
    z+=(249-z)*glide+pop*142+95*trapped;
    y+=tiny*(91+18*sin(5*b+s))+wave*(180+52*sin(4*b+s));
    x+=tiny*35+wave*(66+40*cos(4*b+s));
    z+=tiny*88;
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
    const catchStar=Math.max(0,s*catchSide)*(1-turn);
    const lesson=Math.max(shield,s>0?star:0,catchStar);
    x+=(223-x)*lesson;
    y+=(149-y)*lesson;
    z+=(174-z)*lesson;
    y+=duck*36;
    cue+=s*lesson;
    const swing=.24*reach*sin(9*t)+cheer*.27*sin(t*10+variant);
    hand.position.set(s*x,y,z);
    const open=clamp(Math.max(lesson,high,guide,reach,pop,flinch,.72*shrug,fins,glide,tiny,both,trapped,wave,wiggle));
    const angle=(2.67-2.47*high-1.56*guide-.85*other-2.35*reach)*(1-pop)+.31*pop;
    hand.rotation.set(.18+.24*pop+.28*reach*sin(8*t)+.64*catchWater+.37*both*sin(stroke-.54),
      -s*(.95*(1-open)+.72*both+.31*guide+.44*shrug),
      -s*(angle-paddle*(1.13+1.13*cos(cycle))-both*(1.27+.4*cos(stroke)))+swing+.9*s*flinch,'ZXY');
    const fold=.59*(1-open)+.44*reach*(1+sin(8*t));
    for(let i=0;i<fingers.length;i++)fingers[i].rotation.x=fold*(.78+.18*i);
    thumb.rotation.x=.22+.45*fold;
    hand.rotation.z*=1-.85*Math.max(fins,glide,tiny,trapped,wave,wiggle);
    hand.rotation.x-=glide*1.22;
    if(act){
      const signal=s>0?act.signal:0;
      hand.rotation.z*=1-Math.max(signal,act.stop,act.catchEar);
      hand.rotation.z+=s*(.47*act.stop+signal*.17);
      for(let i=0;i<3;i++)fingers[i].rotation.x=(1-act.stop)*fingers[i].rotation.x+
        (i===0||act.hurry?0:1.27*signal);
    }
    hand.rotation.z*=1-lesson;
    hand.rotation.x*=1-lesson;
    hand.scale.setScalar(1+.24*lesson);
    const extend=offered*(five?.reach??0);
    if(extend>0)aimGlove(bop,hand,fingers,s,five,extend);
    else for(let i=0;i<3;i++)fingers[i].rotation.z=-s*(i-1)*.17;
    arm.a.position.set(s*76,70+18*guide+24*shoulders+14*pop+11*shrug+8*flinch,13*catchWater+9*both*cos(stroke));
    arm.solve(hand.position,s*(19+extend*169+13*high+15*paddle+18*both),-12-extend*(78+42*impact)-21*high-9*guide+17*catchWater,
      -22-20*shrug);
  }
  const accent=Math.max(joy,bounce,delight,fins,shoulders*.85);
  const side=phrase>=0?Math.sign(lean||sin(phrase*pi/2)):delight||joy?0:input.popSide;
  bop.settle(Math.max(bass,joy,b>=456&&b<520?.64*shoulders+.32*bounce:0),Math.min(1,Math.max(-1,cue)),input.bands,accent,side);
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
