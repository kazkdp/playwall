import { V,clamp,ease } from './layout.js';
import { nextUp,hopIn,hopOut,ride } from './boat.js';

// A loop of line runs round a wheel on either bank, like a chair lift. Leaves
// hang from it, each with a cup for one. Push a leaf off and it runs down to
// the far bank by its own weight, then goes back round on the other side.
export const HANG=.245,WHEEL=.062;
const a=V(),b=V(),gap=.118;
// Where the next one back waits: round the wheel, over the gap.
const back=(z,k)=>k?z.arc+.03+gap*(k-1):0;
export function zipline(layout,start,end){
  const out=layout.sign,span=end.z-start.z,near=V(start.x+out*WHEEL,start.y+HANG+.004+Math.min(.045,span*.035),start.z+.055);
  const home=V(end.x+out*WHEEL,end.y+HANG+.005,end.z-.055),arc=Math.PI*WHEEL,line=home.z-near.z;
  const z={start,end,out,near,home,arc,line,total:2*line+2*arc,list:[],wave:9,turn:0};
  for(let i=0;i<clamp(Math.floor(span/.4),1,3);i++)z.list.push({i,q:-back(z,i),v:0,held:0,recover:false,focus:0,swing:0,rate:0,away:false,
    wave:9,rest:0,ring:0,p:V(),cup:V(),knob:V(),load:0,whee:false});
  z.point=(q,p)=>point(z,q,p);
  for(const f of z.list)pose(z,f);
  return z;
}
// The spot on the loop a distance `q` from where the leaves set off.
export function onLine(z,q,out){
  q=((q%z.total)+z.total)%z.total;
  const {near,home,line,arc}=z,x0=near.x-z.out*WHEEL,x1=near.x+z.out*WHEEL;
  if(q<line){const t=q/line;return out.set(x0,near.y+(home.y-near.y)*t,near.z+q)}
  if(q<line+arc){const k=(q-line)/WHEEL;return out.set(home.x-z.out*WHEEL*Math.cos(k),home.y,home.z+WHEEL*Math.sin(k))}
  if(q<2*line+arc){const t=(q-line-arc)/line;return out.set(x1,home.y+(near.y-home.y)*t,home.z-(q-line-arc))}
  const k=(q-2*line-arc)/WHEEL;return out.set(near.x+z.out*WHEEL*Math.cos(k),near.y,near.z-WHEEL*Math.sin(k));
}
// The line gives under every full cup, most in the middle, and runs straight
// from there to either wheel.
const give=(z,f)=>{const t=clamp(f.q/z.line,0,1);return (.010+.030*f.load)*4*t*(1-t)};
function point(z,q,out){
  onLine(z,q,out);
  q=((q%z.total)+z.total)%z.total;
  if(q>z.line)return out;
  let low=0;for(const f of z.list)if(f.q>0&&f.q<z.line)low=Math.max(low,give(z,f)*Math.min(q/f.q,(z.line-q)/(z.line-f.q)));
  out.y-=low;return out;
}
function pose(z,f){
  point(z,f.q,f.p);
  const c=Math.cos(f.swing),n=Math.sin(f.swing);
  f.cup.set(f.p.x,f.p.y-HANG*c,f.p.z-HANG*n);
  f.knob.set(f.cup.x-z.out*.048,f.cup.y-.012,f.cup.z);
}
const near=(z,f,p)=>{
  a.subVectors(p,f.cup);
  return Math.min(p.distanceTo(f.knob)-.018,Math.hypot(Math.max(0,Math.hypot(a.x,a.z)-.04),Math.max(0,Math.abs(a.y+.01)-.02)),
    Math.hypot(Math.max(0,Math.hypot(a.x,a.z)-.05),Math.max(0,Math.abs(a.y-HANG+.05)-.02)));
};
export function glide(s,dt){
  const z=s.track.zip,riders=s.folk.filter(m=>m.mode==='ride');
  z.boarding=false;z.wave+=dt;
  const owner=f=>riders.find(m=>m.seat===f.i&&m.mode==='ride'),stop=z.line;
  // Who waits at the near end, in order.
  const waiting=z.list.filter(f=>!f.away).sort((x,y)=>y.q-x.q);
  for(const h of s.palms){
    const f=h.held;
    if(f&&(!h.grip||h.lost>.14)){f.held&=~h.bit;h.held=null}
    if(!h.seen||h.locked)continue;
    for(const f of z.list){
      const full=owner(f)?.sat,d=near(z,f,h.contact??h.p);
      if(f.q<-.001||f.q>stop)continue;
      if(h.press&&!h.held&&!h.passenger&&d<.045+.03*Math.min(1,Math.abs(f.v))){
        h.held=f;f.held|=h.bit;f.recover=true;h.buzz?.(.1,20);s.emit('rustle',f.knob);
      }else if(!h.held&&!h.grip&&full&&d<.03&&h.velocity.z>.14){
        const v=Math.min(1.3,h.velocity.z);
        if(!f.away){f.away=true;f.wave=0;s.emit('pop',f.p);h.buzz?.(.4,36)}
        if(v>f.v)f.v+=(v-f.v)*(1-Math.exp(-dt*16));
      }
    }
  }
  for(const f of z.list){
    f.wave+=dt;
    const m=owner(f),h=s.palms.find(h=>h.held===f&&h.seen),old=f.v;
    f.focus+=((h?1:0)-f.focus)*(1-Math.exp(-dt*8));
    f.load+=((m?m.spec.mass*.6:0)-f.load)*(1-Math.exp(-dt*7));
    if(h){
      if(f.recover){f.recover=false;h.pull=f.q-h.contact.z}
      // A tug slips it off its catch, but only with somebody aboard.
      let goal=clamp(h.contact.z+h.pull,0,stop);
      if(!m?.sat)goal=Math.min(goal,.02);
      if(!f.away&&goal>.045){f.away=true;f.wave=0;s.emit('pop',f.p);h.buzz?.(.4,36)}
      if(!f.away)goal*=.4;
      f.v+=(clamp((goal-f.q)*16,-1.4,1.4)-f.v)*(1-Math.exp(-dt*22));
    }else if(!f.away){
      // Up to the catch, or close behind the one in front.
      const goal=-back(z,waiting.indexOf(f));
      f.v+=(clamp((goal-f.q)*7,-.3,.5)-f.v)*(1-Math.exp(-dt*9));
    }else if(f.q<stop){
      // Downhill. A soft brake waits at the end.
      const left=stop-f.q,top=Math.min(.95,.10+Math.sqrt(left)*1.25);
      f.v+=.62*dt-f.v*.25*dt;if(f.v>top)f.v+=(top-f.v)*(1-Math.exp(-dt*18));f.v=Math.max(f.v,-.1);
    }else if(m)f.v=0;
    else f.v+=(.52-f.v)*(1-Math.exp(-dt*3));
    const was=f.q;f.q+=f.v*dt;
    if(f.away&&m&&f.q>stop){f.q=stop;f.v=0}
    // A leaf going home never runs into the ones already there.
    if(f.away&&f.q>stop){
      const ahead=z.list.filter(o=>o!==f&&!o.away).length,goal=z.total-back(z,ahead);
      if(f.q>goal-.05){f.q-=z.total;f.away=false}
    }
    if(was<stop&&f.q>=stop-.0005&&m&&f.away&&!f.docked){f.docked=true;f.ring=0;s.emit('click',f.p,2)}
    if(!f.away)f.docked=false;
    // The cup swings after its leaf.
    f.rate+=(-f.swing*38-f.rate*2.6+clamp((f.v-old)/Math.max(dt,.001),-7,7)*3.0)*dt;f.swing=clamp(f.swing+f.rate*dt,-.5,.5);
    f.rest=h||f.away||!m?.sat?0:f.rest+dt;
    f.step=(f.step??0)+Math.abs(f.q-was);if(f.step>.15){f.step=0;if(f.away&&m)s.emit('creak',f.p)}
    pose(z,f);
    // One hops in at the catch, and off again on the far side.
    if(!m&&!f.away&&Math.abs(f.q)<.006&&Math.abs(f.v)<.05&&!h){
      z.boarding=true;
      const next=nextUp(s);if(next){hopIn(s,next,f.i);riders.push(next);f.ring=.5}
    }
    if(f.ring>0&&m?.sat&&(f.ring-=dt)<=0){f.wave=0;s.emit('chime',f.p);m.wave=.6}
    if(m&&f.away&&f.q>=stop-.001&&m.sat)hopOut(s,m,s.track.trail??s.track.exit);
    if(m?.mode==='ride'){
      if(ride(s,m,b.copy(f.cup).setY(f.cup.y+.002),dt))f.rate+=.5;
      m.u=clamp((m.p.z-z.start.z)/(z.end.z-z.start.z),0,1);m.lean=clamp(-f.swing*.9,-.4,.4);
      m.balance+=(Math.sin(s.clock*6+f.i)*Math.min(.5,f.v*.5)-m.balance)*Math.min(1,dt*7);
      if(f.away&&!f.whee&&f.v>.5){f.whee=true;m.wave=.8;s.emit('hello',m.p,m.type)}
    }else f.whee=false;
  }
  z.turn+=z.list.reduce((n,f)=>n+Math.max(0,f.away?f.v:0),0)*dt/WHEEL*.5;
}
// The leaf that waits for a push, if any.
export const zipHint=z=>z.list.find(f=>!f.away&&f.rest>1);
