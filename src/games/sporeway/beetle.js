import { Clay,TAU,group,spline } from './craft.js';
import { SHELL,LEG,glass,lacquer,wingShape } from './insects.js';
import { V,clamp,ease } from './layout.js';
import { place } from './landing.js';
import { sample,supported } from './track.js';
import { react } from './reactions.js';
import { busy,hang,onBridge,turnTo } from './trouble.js';

// Somebody is going the wrong way. A great horned beetle climbs over the rim
// near the far bank and marches at the queue, shoving whoever is in front
// until they hang from the edge. Pick it up by the shell and put it anywhere
// else, or hold a hand in its way and it turns round.
const LONG=.072,SPEED=.062,MOST=3;
const at=V(),next=V(),pull=V();
// The path under a place on the crossing, and which way it slopes.
function ground(s,z,out){
  const e=s.track.edges.find(e=>supported(e)&&z>=e.start.z-.001&&z<=e.end.z+.001);
  if(!e)return null;
  let a=0,b=1;
  for(let i=0;i<9;i++){const m=(a+b)/2;if(place(e,m,out).z<z)a=m;else b=m}
  return e;
}
export function beside(h,p,r){return h.seen&&!h.locked&&h.contact&&h.contact.distanceTo(p)<r}
export const beetle={
  // Before any hand can reach for the bridge below it.
  claim(s,t,h){
    if(!['climb','march','turn'].includes(t.mode)||h.held||h.passenger||!beside(h,at.copy(t.p).add(V(0,.022,0)),.068))return;
    h.held=t.bug;t.bug.held=h.bit;h.press=false;t.offset=t.p.clone().sub(h.contact).clampLength(0,.03);
    h.buzz?.(.3,40);s.emit('rustle',t.p);turnTo(t,'held');
  },
  step(s,t,dt){
    const l=s.layout,mid=l.depth/2;
    if(t.mode==='wait'){
      if(!busy(s))return;
      // Wait for a free stretch towards the far bank.
      const z=l.sill+l.span*.74;
      if(s.folk.some(a=>a.mode==='walk'&&Math.abs(a.p.z-z)<.13)&&(t.late=(t.late??0)+dt)<4)return;
      if(!ground(s,z,at))return;
      t.dir=Math.sign(l.x-s.eye.x)||l.sign;t.way=-1;t.z=z;t.yaw=Math.PI;t.roll=0;t.pitch=0;t.gait=0;t.open=0;t.shove=0;t.kick=0;t.down=0;
      t.p=at.clone();t.vel=V();t.bug={held:0,recover:false};
      turnTo(t,'climb');s.emit('rustle',t.p);
    }
    const m=t.mode;t.watch=m==='climb'||m==='march'||m==='turn'?t.p:null;t.buzz=0;
    t.kick+=((m==='held'||m==='fly'?1:0)-t.kick)*Math.min(1,dt*9);
    for(const a of s.folk)if(a.hold){a.hold=false}
    if(m==='climb'||m==='march'||m==='turn'){
      if(!ground(s,t.z,at)){turnTo(t,'fly');t.vel.set(0,.2,0);return}
      // In front of it nobody gets by, and behind it nobody has to wait.
      let pushed=null;
      for(const a of onBridge(s,-.02)){
        const ahead=(a.p.z-t.z)*t.way;
        if(ahead>-.02&&ahead<LONG+.036&&(t.way<0||m!=='march')){a.hold=true;if(!pushed||ahead<(pushed.p.z-t.z)*t.way)pushed=a}
        else if(t.way<0&&ahead<=-.02&&ahead>-LONG-.03)a.hold=false;
      }
      if(m==='climb'){
        const k=ease(t.time/1.5);
        t.p.copy(at);t.p.x+=t.dir*.085*(1-k);t.p.y-=.10*(1-ease(t.time/1.1));
        t.roll=-t.dir*1.15*(1-ease((t.time-.5)/.9));t.yaw=Math.PI;t.gait+=dt*13;
        if(t.time>1.5)turnTo(t,'march');
        return;
      }
      let speed=0;
      if(m==='march'){
        // A hand in the way: it thinks about it, and goes home instead.
        const wall=t.way<0&&s.palms.some(h=>h.seen&&!h.grip&&Math.abs(h.p.x-l.x)<.11&&Math.abs(h.p.y-t.p.y-.03)<.12&&
          (h.p.z-t.z)*t.way>.04&&(h.p.z-t.z)*t.way<.15);
        if(wall){t.stop=(t.stop??0)+dt;if(t.stop>.45){turnTo(t,'turn');s.emit('huff',t.p);return}}
        else{
          t.stop=0;speed=SPEED*(t.way>0?2.6:1);
          const others=s.folk.filter(a=>a.mode==='hang').length;
          if(pushed&&t.way<0){
            speed*=.25;t.shove+=dt;
            if(pushed.gag!=='brace')react(pushed,'brace',s.clock,1.2);
            // A little push back, then up and over the rim.
            pushed.u=Math.max(0,pushed.u-dt*.03/pushed.edge.length);
            if(t.shove>.95&&others<MOST){t.shove=0;s.emit('bop',pushed.p,pushed.type);hang(s,pushed,t.dir)}
          }else t.shove=Math.max(0,t.shove-dt);
          if(t.way>0&&s.folk.some(a=>a.mode==='walk'&&a.p.z>t.z&&a.p.z-t.z<LONG+.05))speed=0;
        }
        t.total=(t.total??0)+dt;
        if(t.z<l.sill+.13||t.z>l.depth-l.sill-.06||t.total>17){turnTo(t,'fly');t.vel.set(t.dir*.1,.25,0);s.emit('wing',t.p);return}
      }else{
        const k=ease(t.time/1.1);t.yaw=Math.PI*(1-k);t.gait+=dt*9;
        if(t.time>1.1){t.way=1;turnTo(t,'march')}
      }
      t.z+=t.way*speed*dt;t.gait+=dt*speed*210+(t.shove>0?dt*9:0);
      ground(s,t.z+.03,next)&&ground(s,t.z-.03,at);
      t.pitch+=(Math.atan2(at.y-next.y,.06)*(t.way)-t.pitch)*Math.min(1,dt*8);
      ground(s,t.z,t.p);t.roll*=Math.exp(-dt*8);
      if(Math.floor(t.gait/3.14)!==Math.floor((t.gait-dt*speed*210)/3.14))s.emit('tread',t.p);
      return;
    }
    if(m==='held'){
      const h=s.palms.find(h=>h.bit===t.bug.held);
      if(h&&h.grip&&h.lost<=.14&&h.held===t.bug){
        t.gait+=dt*24;
        if(h.seen){
          pull.addVectors(h.contact,t.offset).add(V(0,-.022,0));t.vel.subVectors(pull,t.p).multiplyScalar(Math.min(20,1/dt)*.5).clampLength(0,1);
          t.p.lerp(pull,1-Math.exp(-dt*26));
        }
        t.roll=.16*Math.sin(s.clock*15);t.pitch+=(-.35-t.pitch)*dt*6;t.yaw+=.5*Math.sin(s.clock*6)*dt;
        if(Math.floor(t.time*1.6)!==Math.floor((t.time-dt)*1.6))s.emit('huff',t.p);
        return;
      }
      if(h?.held===t.bug)h.held=null;
      t.bug.held=0;
      // Set down on the bridge again it has learned which way to go.
      if(t.p.z>l.sill+.12&&t.p.z<l.depth-l.sill-.12&&Math.abs(t.p.x-l.x)<.085&&ground(s,t.p.z,at)&&t.p.y>at.y-.05&&t.p.y<at.y+.22){
        t.z=t.p.z;t.way=1;t.yaw=0;t.total=0;t.shove=0;turnTo(t,'march');s.emit('bop',t.p,'brown');
      }else{turnTo(t,'fly');t.vel.y=-.15;s.emit('wing',t.p)}
      for(const a of onBridge(s,0))a.cheerAt=s.clock+.15+.08*(a.id%6);
      return;
    }
    if(m==='fly'){
      t.open+=((t.time<2?1:0)-t.open)*Math.min(1,dt*11);t.buzz=ease(t.time*3)*(1-ease((t.time-1.9)/.8));
      pull.set(l.x+t.dir*1.5,l.y+1.3,mid+.4);
      t.vel.addScaledVector(at.subVectors(pull,t.p).multiplyScalar(t.time<.25?0:1.9).addScaledVector(t.vel,-1.5),dt);
      const d=t.p.distanceTo(s.eye);if(d<.5)t.vel.addScaledVector(at.subVectors(t.p,s.eye),(.5-d)*30*dt/d);
      t.p.addScaledVector(t.vel,dt);t.p.x+=.10*dt*Math.sin(t.time*9);
      const q=Math.atan2(t.vel.x,t.vel.z)-t.yaw;t.yaw+=Math.atan2(Math.sin(q),Math.cos(q))*dt*5;
      t.pitch+=(-.5-t.pitch)*dt*6;t.roll=.15*Math.sin(t.time*17);
      if(t.time>2.7){t.buzz=0;turnTo(t,'done')}
    }
  },
};

export function bug(root,u){
  const own={call:{value:0},gait:{value:0},stride:{value:1},open:{value:0},beat:{value:0},spread:{value:0}};
  const body=group(root),g=new Clay(),plum=0x7a2fd0,teal=0x0fae8f,gold=0xf0a52c,ink=0x1a1420;
  const WIDE=.0365,HIGH=.034;
  // Wing cases: two halves of a dome that swing open at the shoulders.
  for(const d of [-1,1]){
    g.tag=d<0?10:11;
    g.grid(16,20,(q,v)=>{
      const a=q*Math.PI/2,z=.006-.068*v,r=Math.sin(Math.PI*Math.min(1,.36+.64*v))**.55*(v>.99?.05:1);
      const rib=1+.022*Math.cos(a*14)*Math.sin(Math.PI*v);
      const edge=Math.sin(a)>.985;
      g.vertex(d*(.0004+WIDE*r*rib*Math.sin(a)),.014+HIGH*.82*r*rib*Math.cos(a),z,edge?gold:plum,1);
    },false);
  }
  g.tag=SHELL;
  // Shield behind the head, with a gold rim and a knob for the second horn.
  g.grid(34,14,(q,v)=>{
    const a=q*TAU,z=.007+.030*v,r=Math.cos(v*1.18)**.62,top=Math.cos(a);
    g.vertex(WIDE*.97*r*Math.sin(a),.014+(top>0?HIGH*.80:.013)*r*top,z,v<.10?gold:teal,1);
  });
  g.bean(0,.013,.039,.0155,.0125,.0135,teal,20,12,0);
  // The belly.
  g.bean(0,.0125,-.022,WIDE*.9,.0085,.041,ink,20,10,0);
  // One grand horn, curving up and forked at the tip, and a short one above.
  const horn=spline([V(0,.016,.049),V(0,.020,.062),V(0,.034,.073),V(0,.051,.074)],9);
  g.cord(horn,horn.map((_,i)=>.0058-.0030*i/horn.length),teal,14);
  for(const d of [-1,1])g.cord(spline([V(0,.0495,.0742),V(d*.005,.055,.0735),V(d*.009,.0615,.070)],6),[.0030,.0029,.0027,.0025,.0022,.0019,.0016,.0013,.0011,.0009,.0006,.0003,.0001],gold,10);
  const spur=spline([V(0,.036,.026),V(0,.046,.032),V(0,.050,.042)],7);g.cord(spur,spur.map((_,i)=>.0055-.0050*i/spur.length),gold,12);
  // Kind round eyes with a light in them, and two brushes for feelers.
  for(const d of [-1,1]){
    g.tag=LEG;g.bean(d*.0135,.0185,.0445,.0058,.0064,.0058,ink,16,10,0);
    g.tag=5;g.bean(d*.0165,.0215,.0480,.0017,.0019,.0015,0xffffff,8,6,0);g.bean(d*.0172,.0172,.0478,.0008,.0009,.0008,0xffffff,6,4,0);
    g.tag=LEG;const f=spline([V(d*.009,.014,.050),V(d*.018,.016,.060),V(d*.025,.021,.063)],6);g.cord(f,.0010,ink,5);
    for(let i=-1;i<2;i++)g.bean(d*(.0265+.001*i),.0225+.003*i,.0640-.001*i,.0031,.0011,.0019,gold,8,5,0);
  }
  // Six legs. The id says which, the shader walks them.
  for(const d of [-1,1])for(let i=0;i<3;i++){
    g.tag=20+i*2+(d>0?1:0);
    const z=.022-.026*i,out=(i-1)*-.012,q=spline([V(d*.022,.011,z),V(d*.041,.021,z+out*.6),V(d*.047,.011,z+out),V(d*.052,.0012,z+out*1.5)],5);
    g.cord(q,q.map((_,j)=>.0036-.0023*j/q.length),ink,9);
    for(let j=6;j<14;j+=2)g.cord([q[j],q[j].clone().add(V(d*.003,-.0035,.0015))],[.0008,.0001],gold,4);
    g.cord([q.at(-1),q.at(-1).clone().add(V(d*.005,.0006,.003))],[.0013,.0003],ink,5);g.cord([q.at(-1),q.at(-1).clone().add(V(d*.005,.0006,-.003))],[.0013,.0003],ink,5);
  }
  g.mesh(body,lacquer(u,own,'uniform float gait,stride,open;mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}',`
    if(part==10.||part==11.){
      float s=part*2.-21.;
      // Up at the back and out to the side, about the shoulder.
      p.yz=spin(.62*open)*(p.yz-vec2(.030,.006))+vec2(.030,.006);
      p.xz=spin(s*1.05*open)*(p.xz-vec2(s*.010,.006))+vec2(s*.010,.006);
      n.yz=spin(.62*open)*n.yz;n.xz=spin(s*1.05*open)*n.xz;id=1.;
    }
    if(part>=20.){
      float k=part-20.,right=mod(k,2.),row=floor(k*.5),phase=gait+3.14159*mod(right+row,2.);
      float far=smoothstep(.022,.050,abs(p.x));
      p.z+=far*.011*cos(phase)*stride;p.y+=far*.010*max(0.,sin(phase));id=4.;
    }`));
  const w=new Clay();wingShape(w,.004,.088,.040,-.016);
  const wings=w.mesh(body,glass(u,own));wings.renderOrder=999;wings.position.y=.012;body.visible=false;
  return s=>{
    const t=s.trouble,on=t?.kind==='beetle'&&t.p&&t.mode!=='done'&&s.phase!=='celebrate';
    body.visible=!!on;if(!on)return;
    wings.visible=t.open>.25;own.open.value=t.open;own.spread.value=t.open;own.beat.value=s.clock*95;
    own.gait.value=t.gait;own.stride.value=1+.7*t.kick;
    body.position.copy(t.p);
    const march=t.mode==='march'?1:0;
    body.position.y+=.0016*Math.abs(Math.sin(t.gait))*march;
    body.rotation.set(t.pitch-(t.shove>0&&march?.10+.05*Math.sin(s.clock*18):0),t.yaw,t.roll+.05*Math.sin(t.gait)*march,'YXZ');
    body.scale.setScalar(1.12*(t.mode==='fly'?1-ease((t.time-2)/.7):t.mode==='climb'?ease(t.time*4):1)||.001);
  };
}
