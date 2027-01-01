import { bubbles, fish, hold, ramp, clamp, smooth } from './chart.js';

const pi=Math.PI;
const {sin,cos}=Math;

// Poses are evaluated at transport time, including the anticipation and recovery
// on either side of a note. Seeking never has to replay earlier keyframes.
export function pose(bop,b,t,input){
  const {base,body,head,face,sides}=bop;
  const waiting=b<0,finished=b>=128;
  const {bass=0,reply=0,miss=0,talk=0,yaw=0,pitch=.25}=input;
  const greeting=waiting||finished;
  const beckon=hold(b,25,27,29,31.7);
  const watch=hold(b,96,97.5,98.8,100);
  const glance=beckon+watch;
  const turn=ramp(b,21,25)-ramp(b,120.5,124);
  const social=1-turn;
  const wave=waiting?1-smooth((t-1.6)/1.1):hold(b,0,.7,2,4);
  const cheer=hold(b,122,124,126,128);
  const up=hold(b,4.4,6.8,9.5,11.5);
  const copy=hold(b,11,12,18,19.5),flop=hold(b,17.5,19.45,20,21.5);
  const swim=hold(b,31,33,62,64),both=hold(b,47,48,55,56);
  const stroke=(Math.min(8,Math.max(0,b-32))/8+Math.max(0,b-40)/4)*2*pi;
  const groove=hold(b,63,65,93,95);
  const dance=hold(b,1,3,19,21)+groove+cheer;
  let lean=0,tip=0,aim=0;
  for(const f of fish){
    // With the back to the player, local +X maps to the player's left.
    lean+=f.side*hold(b,f.warn,f.warn+1.65,f.arrival+.35,f.arrival+2.3);
    tip+=f.side*hold(b,f.warn-.9,f.warn-.35,f.warn,f.warn+.5);
    aim-=f.side*hold(b,f.start,f.start+1,f.arrival-1,f.arrival+.6);
  }
  const roll=sin(b*pi/2)*dance*.105;
  const dip=up*.07+flop*.18+reply*.07+miss*.17;
  const stride=turn*pi;
  base.rotation.y=stride;
  body.position.set(35*lean-9*tip+roll*75,137-12*Math.abs(lean)-dip*80-6*swim,0);
  body.rotation.set(.12*turn+.20*swim+dip-.06*cheer,
    -1.05*glance+.24*swim*sin(stroke)*(1-both)+.12*aim,
    -.51*lean+.13*tip+roll+.24*flop+.06*swim*sin(stroke),'ZXY');
  head.rotation.set(-social*pitch-.30*glance-.17*turn-.11*swim+dip+.11*flop,
    yaw*social-1.42*glance+.40*aim+.09*groove*sin(b*pi/2),
    -.11*wave-.14*lean+.15*glance-.13*flop+.24*miss*sin(12*t)-.5*roll,'YXZ');
  face.gaze.value.set(.15*(yaw*social+aim-glance),.075*pitch*social);
  face.lid.value=.10+.9*clamp(Math.abs((t+1.1)%3.37-1.65)*13);
  face.mood.value.set(Math.max(cheer,reply,up*.8),Math.max(flop,watch,miss));
  face.talk.value=talk*(.65+.35*sin(30*t));

  let cue=lean;
  for(const {s,foot,hand,arm,fingers,thumb} of sides){
    // Four short steps. One planted boot at a time during the turn, both
    // planted for the swimming lesson and the entire dodge.
    const phase=b<64?clamp((b-21)/4):clamp((b-120.5)/3.5);
    const first=s<0?0:1;
    const step=phase*4-first;
    const part=smooth(step)+smooth(step-2);
    const lift=sin(pi*smooth(step))+sin(pi*smooth(step-2));
    const footAngle=(b<64?part:2-part)*pi/2-stride;
    foot.position.set(s*46*cos(footAngle),lift*27,-s*46*sin(footAngle));
    foot.rotation.y=footAngle+s*.13;

    // Wrist paths in waist space. The flexible elbow divides each arc.
    const side=s===1?1:0,guide=clamp(s*lean),other=clamp(-s*lean);
    const mirror=input.hands?.[side];
    const mimic=copy*(mirror?.lift??0);
    const invite=side*(greeting?1:Math.max(1-ramp(b,2,4),ramp(b,126.35,128)));
    const wag=side*wave;
    const high=Math.max(up,cheer,mimic,invite);
    const reach=beckon*(1-side);
    const cycle=stroke+(s<0?pi:0);
    const paddle=swim*(1-both);
    const spread=.5-.5*cos(stroke);
    let pop=0,height=0;
    for(const e of bubbles){
      if(e.side!==-s&&!(e.side===0&&s===1))continue;
      const k=hold(b,e.arrival-2.8,e.arrival-1.85,e.arrival-1.53,e.arrival-.72);
      pop+=k;height+=k*e.height;
    }
    if(guide>.05||reach>.05||high>.1)cue+=s*(guide*.36+reach+.48*high);
    cue+=s*(pop*.7+.4*paddle*Math.max(0,cos(cycle)));
    const drop=flop*side;
    let x=124+high*66+guide*98+other*30+reach*42+pop*47+roll*50*s;
    let y=-9+high*(181+cheer*20)+guide*186+other*20+reach*121+pop*112+height*220;
    let z=46+invite*43+reach*99+pop*102+other*39;
    x+=paddle*(54+28*cos(cycle))+both*(-78+166*spread);
    y+=paddle*(79+87*cos(cycle))+both*(55+36*cos(stroke));
    z+=paddle*101*sin(cycle)+both*(33+102*cos(stroke));
    x+=35*drop; y+=drop*28+10*dance*sin(b*pi+s)+10*wag*sin(6*t);
    const swing=.46*wag*sin(7*t)+.24*reach*sin(9*t)+.17*drop*sin(14*t);
    hand.position.set(s*x,y,z);
    const open=Math.max(high,guide,reach,pop);
    const angle=2.67-2.47*high-1.56*guide-.85*other-2.35*reach-2.1*pop;
    hand.rotation.set(.18+.46*pop+.28*reach*sin(8*t)+.4*drop,
      -s*(.95*(1-open)+.72*both+.31*guide),
      -s*(angle-paddle*(1.13+1.13*cos(cycle))-both*(1.27+.4*cos(stroke))+.6*drop)+swing,'ZXY');
    const fold=.59*(1-open)+.44*reach*(1+sin(8*t))+.24*drop;
    for(let i=0;i<fingers.length;i++)fingers[i].rotation.x=fold*(.78+.18*i);
    thumb.rotation.x=.22+.45*fold;
    arm.solve(hand.position,s*(19+13*high+8*paddle),-12-21*high-9*guide,-22+19*drop);
  }
  bop.settle(bass,Math.min(1,Math.max(-1,cue)));
}
