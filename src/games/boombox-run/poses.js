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
  const beckon=hold(b,27,28.5,29.8,31.7);
  // Leave a beat for the player to see the warning face BEFORE the lean.
  const watch=hold(b,96.15,97.32,98.92,100);
  const freeze=hold(b,95.0,95.65,96.38,97.22);
  const relief=hold(b,107,108.45,109.45,110.85);
  const laugh=hold(b,117.8,118.85,119.8,120.95);
  const peek=hold(b,62,63.7,65,66.8);
  const popped=b-(input.popAt??-10),duet=b-(input.duetAt??-10);
  const bounce=hold(popped,0,.19,.26,1.13);
  const delight=hold(duet,0,.61,1.03,2.24);
  const glance=beckon+watch+peek+relief-laugh+delight;
  const giggle=relief+laugh+delight;
  const chuckle=giggle*sin(t*19);
  const turn=ramp(b,23,27)-ramp(b,120.5,124);
  const social=1-turn;
  const wave=waiting?1-smooth((t-1.6)/1.1):hold(b,0,.7,2,4);
  const cheer=hold(b,122,124,126,128);
  const up=hold(b,4.4,6.8,8.6,10.4);
  const copy=hold(b,10,10.8,22.2,23.4);
  const swim=hold(b,31,33,62,64),both=hold(b,47,48,55,56);
  const cycleTime=(Math.min(8,Math.max(0,b-32))/8+Math.max(0,b-40)/4)*2*pi;
  // Linger at extension and accelerate through the catch.
  const stroke=cycleTime-.22*sin(cycleTime);
  const rock=swim*(1-both)*sin(stroke-.37);
  const breathe=sin(t*3.35)*Number(greeting);
  const prompt=waiting?hold((t+1)%5,2,2.6,3.2,4):0;
  const wink=waiting?hold(t,1.3,1.42,1.63,1.76):hold(b,2,2.18,2.52,2.8)+hold(b,125,125.2,125.6,126);
  const groove=hold(b,63,65,93,95);
  const dance=hold(b,1,3,19,21)+groove+cheer;
  let lean=0,tip=0,aim=0;
  for(const f of fish){
    // With the back to the player, local +X maps to the player's left.
    lean+=f.side*hold(b,f.warn,f.warn+1.65,f.arrival+.35,f.arrival+2.3);
    tip+=f.side*hold(b,f.warn-.9,f.warn-.35,f.warn,f.warn+.5);
    aim-=f.side*hold(b,f.start,f.start+1,f.arrival-1,f.arrival+.6);
  }
  aim*=1-Math.max(relief,laugh); // Finish the glance before tracking the next fish.
  const roll=sin(b*pi/2)*dance*.105;
  const dip=up*.07+reply*.07+miss*.10+.11*bounce+.055*chuckle;
  const shoulder=copy*((input.hands?.[1]?.lift??0)-(input.hands?.[0]?.lift??0));
  const stride=turn*pi;
  base.rotation.y=stride;
  body.position.set(35*lean-9*tip+roll*75+12*rock,
    137-12*Math.abs(lean)-dip*80-7*swim+4*breathe+9*freeze-5*swim*cos(stroke*2),5*swim*sin(stroke));
  body.rotation.set(.12*turn+.18*swim+dip-.06*cheer+.085*both*cos(stroke)-.105*freeze,
    -1.09*glance+.33*rock+.12*aim+.05*chuckle,
    -.51*lean+.13*tip+roll+.098*rock+.10*shoulder+.12*bounce*(input.popSide??0),'ZXY');
  head.rotation.set(-social*pitch-.46*Math.abs(glance)-.17*turn-.09*swim+dip-.15*freeze+.057*breathe,
    yaw*social-1.49*glance+.40*aim-.14*shoulder+.09*groove*sin(b*pi/2)-.25*relief+.25*laugh,
    -.11*wave-.14*lean+.15*glance+.21*prompt+.095*chuckle+.18*miss*sin(12*t)-.5*roll,'YXZ');
  const scan=prompt*.085*sin(4*t);
  face.gaze.value.set(.15*(yaw*social+aim-glance)-.18*shoulder+scan,.075*pitch*social+.045*freeze);
  const blink=.1+.9*clamp(Math.abs((t+1.1)%3.37-1.65)*13);
  face.lid.value=Math.max(watch,freeze,blink);
  face.wink.value=wink;
  const surprise=Math.max(watch,freeze,miss*(1-giggle));
  face.mood.value.set(Math.max(cheer,reply,up*.8,giggle,peek*.66)*(1-surprise),surprise);
  face.talk.value=talk;

  let cue=lean-bounce*(input.popSide??0);
  for(const {s,foot,hand,arm,fingers,thumb} of sides){
    // Four short steps. One planted boot at a time during the turn, both
    // planted for the swimming lesson and the entire dodge.
    const phase=b<64?clamp((b-23)/4):clamp((b-120.5)/3.5);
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
    const flinch=freeze+watch*.6;
    const spread=.5-.5*cos(stroke);
    let pop=0,height=0;
    for(const e of bubbles){
      if(e.side!==-s&&!(e.side===0&&s===1))continue;
      const k=hold(b,e.arrival-2.8,e.arrival-1.85,e.arrival-1.53,e.arrival-.72);
      pop+=k;height+=k*e.height;
    }
    if(guide>.05||reach>.05||high>.1)cue+=s*(guide*.36+reach+.48*high);
    cue+=s*(pop*.7+.4*paddle*Math.max(0,cos(cycle)));
    let x=124+high*66+guide*98+other*30+reach*42+pop*47+roll*50*s;
    let y=-9+high*(181+cheer*20)+guide*186+other*20+reach*121+pop*112+height*220;
    let z=46+invite*43+reach*99+pop*102+other*39;
    x+=paddle*(46+33*cos(cycle)) +both*(-69+161*spread)+flinch*30;
    y+=paddle*(83+91*cos(cycle))+both*(55+36*cos(stroke)) +74*flinch+22*giggle+11*chuckle;
    z+=paddle*105*sin(cycle)+both*(42+100*cos(stroke))+19*flinch;
    y+=10*dance*sin(b*pi+s)+10*wag*sin(6*t);
    // Mirror side-to-side sweeps and reaches. Move the wrist forward when
    // crossing the visor so a low or crossed hand never enters the shell.
    if(follow>0){
      const sideX=s*mirror.across;
      const over=1-ramp(sideX,.11,.31);
      x+=follow*(Math.max(-100,Math.min(255,sideX*450+53))-x);
      y+=follow*(200*mirror.lift-18-y);
      z+=follow*(81+135*mirror.forward+76*over-z);
    }
    y+=invite*118*(input.raise??0);
    z+=invite*180*(input.extend??0);
    const swing=.46*wag*sin(7*t)+.24*reach*sin(9*t);
    hand.position.set(s*x,y,z);
    const open=Math.max(high,guide,reach,pop,flinch,.72*shrug);
    const angle=(2.67-2.47*high-1.56*guide-.85*other-2.35*reach-2.1*pop)*(1-follow)
      +follow*(.28-.54*mimic);
    hand.rotation.set(.18+.46*pop+.28*reach*sin(8*t)+.64*catchWater+.37*both*sin(stroke-.54),
      -s*(.95*(1-open)+.72*both+.31*guide+.44*shrug),
      -s*(angle-paddle*(1.13+1.13*cos(cycle))-both*(1.27+.4*cos(stroke)))+swing+.9*s*flinch,'ZXY');
    const fold=(1-follow)*(.59*(1-open)+.44*reach*(1+sin(8*t)))+follow*(mirror?.curl??0)*1.18;
    for(let i=0;i<fingers.length;i++)fingers[i].rotation.x=fold*(.78+.18*i);
    thumb.rotation.x=.22+.45*fold;
    arm.a.position.set(s*76,70+11*shrug+8*flinch,13*catchWater+9*both*cos(stroke));
    arm.solve(hand.position,s*(19+13*high+15*paddle+18*both),-12-21*high-9*guide+17*catchWater,
      -22-20*shrug);
  }
  bop.settle(bass,Math.min(1,Math.max(-1,cue)),input.bands,Math.max(bounce,delight),delight?0:input.popSide);
}
