import { Clay,TAU,group,paint,spline } from './craft.js';
import { CAP,SEED,finish } from './joinery.js';
import { blade,moss } from './parts.js';
import { V,clamp,ease } from './layout.js';
import { react } from './reactions.js';
import { reachable,busy,float,leave,onBridge,turnTo } from './trouble.js';

// A toadstool shoots up beside the bridge and a tree frog lands on it, with an
// eye for mushrooms and a very long tongue. Whoever sticks to it is reeled in
// slowly: take hold and pull until it snaps back. A hand in the way gets the
// tongue instead. Too late, and it spits them out again, because mushrooms
// taste awful.
const SHOTS=3,AWAY=.26,BIG=1.15;
const at=V(),to=V(),q=V();
// Distance from a point to the line between mouth and tip.
function near(p,a,b){
  q.subVectors(b,a);const k=clamp(at.subVectors(p,a).dot(q)/Math.max(q.lengthSq(),1e-6),0,1);
  return at.copy(a).addScaledVector(q,k).distanceTo(p);
}
function pick(s,t){
  const open=onBridge(s,.02).filter(a=>!t.tried.includes(a)&&Math.abs(a.p.z-t.seat.z)<.42);
  open.sort((a,b)=>Math.abs(a.p.z-t.seat.z)-Math.abs(b.p.z-t.seat.z));
  return open[0]??null;
}
function again(s,t){t.shots++;t.victim=null;turnTo(t,t.shots>=SHOTS?'bye':'look')}
export const frog={
  step(s,t,dt){
    const l=s.layout,m=t.mode;
    if(m==='wait'){
      if(!busy(s))return;
      t.tried=[];t.shots=0;t.out=0;t.jaw=0;t.puff=0;t.cheek=0;t.ouch=0;t.stalk=0;t.slack=0;t.blink=0;
      t.seat=V(l.x+t.dir*AWAY,l.y-.035,l.depth/2+Math.min(.35,l.span*.44));t.p=V(l.x-t.dir*.45,l.floor,t.seat.z);t.from=t.p.clone();reachable(s,t.seat,.58);
      t.mouth=V();t.tip=V();t.start=V();t.gaze=V();t.yaw=-t.dir*Math.PI/2;t.air=0;
      turnTo(t,'grow');s.emit('pop',t.p);return;
    }
    t.ouch=Math.max(0,t.ouch-dt);t.cheek+=((m==='gulp'?1:0)-t.cheek)*Math.min(1,dt*12);
    t.stalk+=((m==='bye'&&t.time>.9?0:1)-t.stalk)*(1-Math.exp(-dt*(m==='bye'?5:6)));
    t.watch=m==='look'||m==='grow'?t.p:null;
    const top=t.seat.y+(l.floor-t.seat.y)*(1-t.stalk);
    if(m==='grow'){
      // One big hop, up from the floor.
      const k=clamp((t.time-.75)/.62,0,1);
      if(!t.hop&&k>0){t.hop=true;s.emit('bounce',t.p)}
      t.p.lerpVectors(t.from,to.set(t.seat.x,top,t.seat.z),k);t.p.y+=.34*Math.sin(Math.PI*k);t.air=Math.sin(Math.PI*k);
      if(k===1){
        turnTo(t,'look');s.emit('land',t.p,'brown');s.emit('ribbit',t.p);
        for(const a of onBridge(s,0))react(a,a.id%2?'freeze':'duck',s.clock,1.2,.05*(a.id%5));
      }
      return;
    }
    if(m!=='bye'){t.p.y+=(top-t.p.y)*Math.min(1,dt*20);t.air=0}
    t.mouth.set(t.p.x-t.dir*.024*BIG,t.p.y+.079*BIG,t.p.z);
    const a=t.victim;
    const eye=a?.p??t.gaze;to.subVectors(eye,t.p);
    const face=clamp(Math.atan2(to.x,to.z)-(-t.dir*Math.PI/2),-.6,.6);
    t.yaw+=(-t.dir*Math.PI/2+(a?face:0)-t.yaw)*Math.min(1,dt*7);
    const jaw=m==='shoot'||m==='reel'||m==='stuck'?1:m==='gulp'?0:m==='spit'&&t.time<.3?1.25:m==='snap'&&t.time<.16?.8:0;
    t.jaw+=(jaw-t.jaw)*Math.min(1,dt*24);
    t.puff=m==='look'?Math.max(0,Math.sin(t.time*6.5))**2*.9:t.puff*Math.exp(-dt*9);
    if(m==='look'){
      t.tip.copy(t.mouth);t.out=0;
      // A tickle makes it shut its eyes and forget what it was doing.
      for(const h of s.palms)if(h.seen&&!h.grip&&h.p.distanceTo(t.p)<.17&&t.ouch<=0){
        t.ouch=1.2;s.emit('ribbit',t.p);h.buzz?.(.16,40);if(t.time>.3){again(s,t);return}
      }
      if(t.ouch>0){t.time=Math.min(t.time,.4);return}
      if(t.time>.7&&!a)t.victim=pick(s,t);
      if(a&&a.mode!=='walk'){t.victim=null;return}
      if(a&&t.time>1.1&&a.gag!=='hide')react(a,'hide',s.clock,1);
      if(a&&t.time>1.9){t.tried.push(a);t.start.copy(a.p);turnTo(t,'shoot');s.emit('lick',t.mouth)}
      else if(!a&&(t.time>4||!onBridge(s,-.1).length)){t.shots=t.time>4?t.shots:SHOTS;again(s,t)}
      return;
    }
    if(m==='shoot'){
      if(a.mode==='walk')t.start.copy(a.p);t.start.y=a.p.y+a.cap*.72;
      const k=Math.min(1,t.time/.15);t.out=k;t.slack=.01*Math.sin(t.time*60);
      t.tip.lerpVectors(t.mouth,t.start,k);
      const hand=s.palms.find(h=>h.seen&&!h.grip&&near(h.p,t.mouth,t.tip)<.062);
      if(hand){t.hand=hand;turnTo(t,'stuck');hand.buzz?.(.6,90);s.emit('bop',hand.p,'brown');return}
      if(k===1){
        if(a.mode!=='walk'){turnTo(t,'snap');return}
        leave(s,a,'taken');t.length=t.mouth.distanceTo(t.start);t.reel=0;turnTo(t,'reel');
      }
      return;
    }
    if(m==='stuck'){
      // Stuck to the hand instead. It pulls, and lets go with a twang.
      t.slack=-.012-.01*Math.sin(t.time*34);
      t.tip.lerp(t.hand.p,1-Math.exp(-dt*26));
      if(t.time>1||!t.hand.seen||t.tip.distanceTo(t.mouth)>.62){t.hand.buzz?.(.35,40);turnTo(t,'snap');t.ouch=.9;s.emit('boing',t.tip);a.cheerAt=s.clock+.2}
      return;
    }
    if(m==='reel'){
      const grip=a.mode==='pinch'||a.mode==='palm';
      if(a.mode==='taken'){
        // Pulled in by fits and starts, feet kicking.
        t.reel+=dt*(.055+.075*Math.max(0,Math.sin(t.time*3.4)));
        if(t.time>9)t.reel+=dt*.3;
        t.tip.lerpVectors(t.start,t.mouth,ease(t.reel));t.tip.y+=.012*Math.sin(t.time*9)*(1-t.reel)-.03*Math.sin(Math.PI*clamp(t.reel,0,1));
        reachable(s,t.tip,.52,Math.min(.105,t.time*.32));
        t.slack+=(-.012-t.slack)*Math.min(1,dt*9);
        a.p.set(t.tip.x,t.tip.y-a.cap*.72,t.tip.z);a.yaw=Math.atan2(t.dir*-1,0)+.5*Math.sin(t.time*4);a.age+=dt;
        if(Math.floor(t.time/2.3)!==Math.floor((t.time-dt)/2.3))s.emit('hello',a.p,a.type);
        if(t.reel>=1){a.p.copy(t.mouth);a.inside=true;turnTo(t,'gulp');s.emit('gulp',t.mouth)}
        return;
      }
      // Somebody has hold of it: a tug of war that the hand always wins.
      to.copy(a.p);to.y+=a.cap*.72;t.tip.lerp(to,1-Math.exp(-dt*40));
      if(!t.tug)t.grasp=a.p.clone();
      t.tug=(t.tug??0)+dt;t.slack=.004*Math.sin(t.time*50);
      if(!grip||a.p.distanceToSquared(t.grasp)>.09**2||t.tug>1.3||t.tip.distanceTo(t.mouth)>t.length*(1-clamp(t.reel,0,1)*.6)+.07&&t.tug>.18){
        t.tug=0;t.ouch=1.1;turnTo(t,'snap');s.emit('boing',t.tip);for(const h of s.palms)if(h.passenger===a)h.buzz?.(.45,50);
      }
      return;
    }
    if(m==='snap'){
      // The tongue flies home and slaps it on the nose.
      const k=Math.min(1,t.time/.13);t.start.copy(t.tip);t.tip.lerp(t.mouth,k);t.slack=.05*Math.sin(t.time*40)*(1-k);
      if(t.time>.16)t.out=0;
      if(t.time>1.1)again(s,t);
      return;
    }
    if(m==='gulp'){
      t.out=0;t.tip.copy(t.mouth);a.p.copy(t.mouth);
      if(t.time>1.5){
        a.inside=false;turnTo(t,'spit');s.emit('spit',t.mouth);
        float(s,a,t.dir*.08,.22,.14*(a.id%2?1:-1));
      }
      return;
    }
    if(m==='spit'){t.ouch=Math.max(t.ouch,.2);if(t.time>1.2)again(s,t);return}
    // Off it hops, and the toadstool goes back where it came from.
    const k=clamp((t.time-.35)/.7,0,1);
    if(m==='bye'){
      if(k>0&&!t.left){t.left=true;s.emit('ribbit',t.p);s.emit('bounce',t.p);t.start.copy(t.p)}
      if(k>0){t.p.lerpVectors(t.start,to.set(l.x-t.dir*.55,l.floor,t.seat.z-.3),k);t.p.y+=.22*Math.sin(Math.PI*k);t.air=Math.sin(Math.PI*k);t.yaw=t.dir*Math.PI/2}
      if(t.time>2)turnTo(t,'done');
    }
  },
};

const SKIN=1,BELLY=2,MOUTH=3,IRIS=4,FEET=5,JAW=10,TRUNK=20;
const skin=`
  float kind=floor(id+.5);kind=mod(kind,10.);
  vec3 nv=normalize(mat3(viewMatrix)*n);if(dot(nv,v)<0.)nv=-nv;
  float facing=clamp(dot(nv,v),0.,1.),day=1.-.5*night;
  vec3 r=(vec4(reflect(-v,nv),0.)*viewMatrix).xyz,sun=normalize(vec3(-.32+sunPath.x*.63,.62+sunPath.y*.53,.38));
  float spark=max(0.,dot(r,sun));
  vec3 sky=mix(vec3(.2,.22,.16),vec3(.8,.9,1.),smoothstep(-.25,.45,r.y))*mix(1.,.5,night);
  if(kind==1.){
    // Leaf green with a few pale freckles, yellow bars on blue along the flank.
    vec3 green=c;
    float side=smoothstep(.030,.014,local.y+.25*(local.z+.03))*smoothstep(.020,.032,abs(local.x))*smoothstep(.03,.0,local.z);
    float bars=smoothstep(-.2,.2,sin(local.z*330.+local.y*90.));
    c=mix(green,mix(vec3(.05,.16,.62),vec3(.95,.78,.16),bars)*(c/max(pigment,vec3(.001))),side);
    vec2 cell=floor(local.xz*95.);vec2 f=fract(local.xz*95.)-.5;float h=hash(cell);
    c+=vec3(.5,.6,.25)*step(.80,h)*smoothstep(.34,.2,length(f+.3*(vec2(hash(cell+7.),h)-.5)))*smoothstep(.055,.075,local.y)*.5;
    c+=vec3(.10,.16,.02)*pow(1.-facing,2.);
  }
  if(kind==3.)c=pigment*(.75+.35*facing);
  if(kind==4.){
    // A red eye with a tall, narrow pupil, drawn round the way it looks.
    vec3 d=normalize(local-vec3(sign(local.x)*.0265,.1085,.0215)),g=normalize(vec3(sign(local.x)*.62+stare.x,.16+stare.y,.78));
    vec3 a=normalize(cross(vec3(0.,1.,0.),g)),b=cross(g,a);
    vec2 e=vec2(dot(d,a),dot(d,b));float front=step(0.,dot(d,g)),ring=length(e);
    vec3 iris=mix(vec3(.95,.22,.05),vec3(.55,.02,.02),smoothstep(.2,.75,ring))*(.9+.22*sin(atan(e.y,e.x)*40.));
    c=mix(vec3(.50,.04,.03),iris,front)*(.7+.4*facing)*day;
    c=mix(c,vec3(.01),front*smoothstep(.05,-.02,length(e*vec2(2.5-wide*1.3,1.15-.2*wide))-.52));
    c+=vec3(1.)*smoothstep(.20,.13,length(e-vec2(-.24,.34)))*front;
    // Lids, closing from above and below.
    float lid=shut*1.15,y=d.y;
    if(y>1.02-lid*1.04||y<-1.+lid*.5)c=vec3(.16,.50,.08)*(.6+.5*facing);
  }
  c+=sky*.22*pow(1.-facing,3.)+vec3(1.,1.,.92)*(pow(spark,60.)*.85+pow(spark,10.)*.10)*day;
`;
const tongueShape=`
  // x,y: round the tongue. z: along it.
  float k=p.z,w=sin(k*3.14159);
  vec3 q=mix(from,tip,k),d=normalize(tip-from+vec3(1e-5));
  vec3 sideways=normalize(cross(vec3(0.,1.,0.),d)+vec3(1e-5,0.,0.)),high=cross(d,sideways);
  float bulb=.0052+.0030*smoothstep(.25,0.,k)+.0085*exp(-pow((k-.975)/max(.02,.022/max(len,.02)*.6),2.));
  q.y+=sag*4.*k*(1.-k);
  n=sideways*position.x+high*position.y;
  p=q+(sideways*position.x+high*position.y*.72)*bulb;
`;
export function croaker(root,u){
  const own={jaw:{value:0},puff:{value:0},cheek:{value:0},stare:{value:V()},shut:{value:0},wide:{value:0},from:{value:V()},tip:{value:V()},sag:{value:0},len:{value:1}};
  const green=0x3fae1e,light=0x6fd035,cream=0xf7efcf,pink=0xe8657c,orange=0xff7a1c;
  const body=group(root),g=new Clay();
  // A plump back sloping down from the shoulders.
  g.tag=SKIN;
  g.grid(28,14,(a,v)=>{
    const t=v*Math.PI,k=Math.sin(t),c=Math.cos(t),x=.043*k*Math.sin(a*TAU),y=.040*k*Math.cos(a*TAU),z=.056*c;
    const tilt=.62,Y=.046+y*Math.cos(tilt)+z*Math.sin(tilt),Z=-.014+z*Math.cos(tilt)-y*Math.sin(tilt);
    const pale=Math.cos(a*TAU)<-.45;g.tag=TRUNK+(pale?BELLY:SKIN);g.vertex(x,Math.max(.004,Y),Z,pale?cream:green,.9+.1*Math.cos(a*TAU));
  });
  // Two halves of a broad head, hinged at the back, pink inside.
  const X=.050,ZZ=.044,Yh=.084,Zh=.016;
  const half=(up,tag)=>{
    g.grid(32,9,(a,v)=>{
      const e=a*TAU,b=v*Math.PI/2,r=Math.cos(b),snout=1+.07*Math.cos(e);
      const lip=v===0?1.015:1;
      g.tag=(up?0:JAW)+tag;
      g.vertex(X*r*Math.sin(e)*lip,Yh+(up?.0265:-.0175)*Math.sin(b)**.9,Zh+ZZ*r*Math.cos(e)*snout*lip,up?(v<.12?light:green):v<.14?0x9bd85a:cream,1);
    });
    g.tag=(up?0:JAW)+MOUTH;
    g.grid(32,3,(a,v)=>{const e=a*TAU,r=1-v;g.vertex(X*.985*r*Math.sin(e),Yh+(up?.005:-.005)*v**.5+(up?.0004:-.0004),Zh+ZZ*.985*r*Math.cos(e)*(1+.07*Math.cos(e)),v<.15?0xf7a0a8:v>.7?0x8c1f38:pink,1)});
  };
  half(true,SKIN);half(false,BELLY);
  for(const d of [-1,1]){
    g.tag=30+SKIN;g.bean(d*.0255,.1030,.0185,.0165,.0125,.0165,green,16,9,0);
    g.tag=IRIS;g.bean(d*.0265,.1085,.0215,.0148,.0148,.0148,0xffffff,20,12,0);
    g.tag=SKIN;g.bean(d*.0085,Yh+.0085,Zh+ZZ*1.035,.0014,.0011,.0010,0x1d4a10,7,5,0);
    // Arms straight down, thighs folded, long orange toes with round pads.
    g.tag=TRUNK+SKIN;
    const arm=spline([V(d*.033,.056,.020),V(d*.047,.040,.028),V(d*.043,.018,.040),V(d*.045,.006,.048)],5);
    g.cord(arm,arm.map((_,i)=>.0098-.0048*i/arm.length),green,10);
    g.bean(d*.045,.024,-.022,.0165,.0205,.034,green,14,8,0);
    const shin=spline([V(d*.053,.030,.008),V(d*.062,.014,-.012),V(d*.060,.006,.008)],5);g.cord(shin,shin.map((_,i)=>.0100-.0045*i/shin.length),light,8);
    g.tag=FEET;
    for(const [x,z,n,l] of [[.045,.048,3,.020],[.060,.010,4,.026]])for(let i=0;i<n;i++){
      const e=(i-(n-1)/2)*.52+.35,tx=d*(x+l*Math.sin(e)),tz=z+l*Math.cos(e);
      g.cord([V(d*x,.0055,z),V(d*(x+l*.5*Math.sin(e)),.0052,z+l*.5*Math.cos(e)),V(tx,.0028,tz)],[.0036,.0024,.0020],orange,6);g.bean(tx,.0030,tz,.0044,.0026,.0044,0xffa04a,7,5,0);
    }
  }
  const head='uniform float jaw,puff,cheek,shut,wide,sag,len;uniform vec3 stare,from,tip;mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}';
  const extra='uniform float shut,wide;uniform vec3 stare;';
  g.mesh(body,paint({...u,...own},head,`
    // The corners stay shut, so it opens like lips and not like a lid.
    float gape=jaw*smoothstep(-.034,.046,part==4.||part>=30.?.0215:p.z);
    if(part>=20.&&part<30.){
      // Chest and shoulders make room under the jaw.
      float room=.071-.60*gape*max(0.,p.z+.026);if(p.z>-.03&&p.y>room-.012)p.y=room-.012+(p.y-room+.012)*mix(1.,.15,jaw);
    }else if(part>=10.&&part<30.){
      // The jaw drops, and its soft skin blows up like a balloon.
      if(part<13.){float b=smoothstep(.083,.068,p.y);vec3 c0=vec3(0.,.076,.026);p+=normalize(p-c0)*puff*.020*b*vec3(1.,1.1,1.1);}
      p.yz=spin(.60*gape)*(p.yz-vec2(.084,-.026))+vec2(.084,-.026);
      n.yz=spin(.60*gape)*n.yz;
    }else if(part!=5.&&p.y>.066&&p.z>-.03){
      p.yz=spin(-.62*gape)*(p.yz-vec2(.084,-.026))+vec2(.084,-.026);
    }
    if(part!=5.&&p.y>.055)p.x+=sign(p.x)*cheek*.009*smoothstep(.02,.05,abs(p.x))*smoothstep(.055,.085,p.y)*smoothstep(.105,.085,p.y);
  `,skin,{},extra));
  const t=new Clay();t.tag=MOUTH;t.grid(10,30,(a,v)=>t.vertex(Math.sin(a*TAU),Math.cos(a*TAU),v,pink,1));
  t.grid(10,4,(a,v)=>t.vertex(Math.sin(a*TAU)*(1-v),Math.cos(a*TAU)*(1-v),1+.012*Math.sin(v*1.57),0xf58a98,1));
  const tongue=t.mesh(root,paint({...u,...own},head,tongueShape,skin,{},extra));tongue.frustumCulled=false;
  // The toadstool: one cap to sit on, with moss at its foot.
  const stool=finish(u),f=new Clay(),H=1;
  f.tag=CAP;f.grid(32,8,(a,v)=>{const e=a*TAU,b=v*Math.PI/2,r=.112*Math.cos(b)*(1+.02*Math.sin(e*4));f.vertex(r*Math.sin(e),H-.030+.030*Math.sin(b),r*Math.cos(e),v<.1?0x8f2050:0xd23a78,.85+.15*v)});
  f.grid(32,3,(a,v)=>{const e=a*TAU,r=.112-.090*v;f.vertex(r*Math.sin(e)*(1+.02*Math.sin(e*4)*(1-v)),H-.030-.012*Math.sin(Math.PI*v*.6)+.004*v,r*Math.cos(e),0xffe3cf,.92-.22*v-.10*((Math.round(a*32))%2))});
  for(let i=0;i<22;i++){const e=i*2.4,b=.22+.95*((i*.7548)%1),r=.112*Math.cos(b);f.tag=SEED;f.bean(r*Math.sin(e),H-.030+.0305*Math.sin(b),r*Math.cos(e),.0075-.003*((i*.37)%1),.0060,.0075-.003*((i*.37)%1),0xfff1d8,7,4,.1)}
  f.tag=CAP;const stem=[];for(let i=0;i<=16;i++){const v=i/16;stem.push([v*(H-.04),.034-.016*ease(v*1.5)+.004*ease((v-.85)*6),undefined,0xf6e3c8])}f.lathe(0,0,0,stem,0xf6e3c8,14,.03);
  f.lathe(0,H-.13,0,[[0,.019],[-.012,.040],[-.010,.041],[.008,.018]],0xfff3dd,16,.06);
  const foot=f;moss(foot,7,i=>V(.05*Math.sin(i*2.4),.004,.05*Math.cos(i*2.4)),()=>.5,1.3);
  for(let i=0;i<9;i++)blade(foot,V(.04*Math.sin(i*.7),0,.04*Math.cos(i*.7)),i*.7,.09,.016,i%2?0x7fae37:0x5f9630,{rise:.9,fall:.9});
  const stand=group(root),pole=f.mesh(stand,stool.mat);
  const all=[body,tongue,stand];for(const o of all)o.visible=false;
  return s=>{
    const t=s.trouble,on=t?.kind==='frog'&&t.p&&t.mode!=='done'&&s.phase!=='celebrate';
    for(const o of all)o.visible=!!on;
    if(!on)return;
    const l=s.layout,high=t.seat.y-l.floor;
    stand.position.set(t.seat.x,l.floor,t.seat.z);
    // Springs up past its height and settles. The cap keeps its shape.
    const k=Math.max(.001,t.stalk*(1+.10*Math.sin(t.stalk*Math.PI)*(t.mode==='grow'?1:0))),wide=ease(t.stalk*1.6)||.001;
    pole.scale.set(wide,high*k,wide);
    body.position.copy(t.p);body.rotation.set(-.55*t.air*(t.mode==='grow'?1:-1),t.yaw,t.ouch>0?.10*Math.sin(t.ouch*28)*t.ouch:0,'YXZ');
    const gone=t.mode==='bye'?1-ease((t.time-1)/.5):t.mode==='grow'?ease((t.time-.5)*5):1;
    const breath=.018*Math.sin(s.clock*3.2)+.16*t.air-.10*(t.mode==='look'&&t.time<.2?1-t.time*5:0);
    body.scale.set(BIG*(1-breath*.5),BIG*(1+breath),BIG*(1-breath*.5)).multiplyScalar(Math.max(.001,gone));
    own.jaw.value=t.jaw;own.puff.value=t.puff;own.cheek.value=t.cheek*(1+.18*Math.sin(s.clock*26));
    own.wide.value=t.victim?1:0;own.stare.value.set(.25*Math.sin(s.clock*.9)*(t.victim?0:1),t.victim?-.30:0,0);
    own.shut.value=Math.max(t.ouch>0?ease(t.ouch*3):0,t.mode==='gulp'?.85:0,1-ease(Math.abs((s.clock%2.9)-1.4)*11));
    tongue.visible=t.out>0;own.from.value.copy(t.mouth);own.tip.value.copy(t.tip);own.sag.value=t.slack;own.len.value=t.tip.distanceTo(t.mouth);
  };
}
