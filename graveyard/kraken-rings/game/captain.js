import { Color, Group, SphereGeometry, Vector3 } from '@iwsdk/core';
import { sculpt, pi, ink, cream, gold, red, sea } from './paint.js';
import { clamp, smooth } from './toss.js';

const coral=0xff532b, lip=0x942335, hatBlue=0x163975;
function uniform(b,tier=0,mini=false) {
  const band=[hatBlue,0xb91648,0x30205d][tier];
  b.ball(band,0,0,.016,.119,.019,.112,mini?10:18);
  b.drum(band,0,.026,0,.102,.056,.11,mini?10:24);
  b.drum(gold,0,.043,0,.112,.011,.111);
  b.ball(tier===2?hatBlue:cream,0,.075,0,.132,.046,.111,mini?11:20);
  b.ball(tier?gold:red,0,.119,0,.029,.015,.029);
  b.ball(gold,0,.035,.108,.025,.026,.008);
  if(!mini){
    b.hoop(hatBlue,0,.046,.116,.006,.0026,0,0,0,10);
    b.box(hatBlue,0,.033,.117,.004,.022,.003);
    b.sweep([[-.013,.032,.117],[0,.022,.117],[.013,.032,.117]],[.003,.003],hatBlue,6,4);
    b.box(hatBlue,-.112,.008,-.043,.102,.032,.01,0,.2,.36);
    b.box(red,-.107,.004,-.028,.088,.027,.012,0,.19,.71);
  }
}

function mantle(b) {
  const g=new SphereGeometry(1,36,24);
  const pos=g.attributes.position;
  for(let i=0;i<pos.count;i++){
    const y=pos.getY(i);
    const width=1-.14*y+.052*Math.sin((y+.9)*4);
    pos.setXYZ(i,pos.getX(i)*width,y,pos.getZ(i)*(1-.07*y)-.15*y);
  }
  g.computeVertexNormals();
  const shade=new Color(0xe12440), light=new Color(0xff772d), c=new Color();
  // Bake warm cheek colour and soft contact under the brim and eye sockets.
  const peach=new Color(0xffab56), blush=new Color(0xdd2541);
  b.put(g,p=>{
    c.copy(shade).lerp(light,clamp(.52+p.y*.65));
    const front=clamp(p.z*3);
    const socket=Math.hypot(Math.abs(p.x)-.39,p.y-.04);
    c.lerp(blush,front*(1-smooth((socket-.27)/.35))*.77);
    c.lerp(peach,front*.47*Math.exp(-6*((p.x+.32)**2+(p.y-.71)**2)));
    const brim=1-smooth((Math.hypot(p.x-.28,p.z+.16)-.2)/.53);
    return c.multiplyScalar(1-.43*brim*smooth((p.y-.55)/.26));
  },0,0,0,.278,.259,.219);
  for(const s of [-1,1]){
    // Mottling on the mantle, smaller and paler toward the crown.
    for(let j=0;j<6;j++){
      const y=.091+.017*j, x=.209-.012*j+.009*Math.sin(4*j);
      const t=y/.259, w=.278*(1-.14*t+.052*Math.sin((t+.9)*4));
      const z=.219*(Math.sqrt(Math.max(.01,1-(x/w)**2-t*t))*(1-.07*t)-.15*t);
      b.ball(j%2?0xff9a45:0xe94728,s*x,y,z,.011-j*.0007,.008,.005,7,0,s*.87);
    }
    b.ball(0xff5133,.171*s,-.061,.161,.086,.059,.047,14,0,s*.51);
    b.ball(0xf33939,.189*s,-.070,.196,.05,.024,.014,11,0,s*.56);
    for(let j=0;j<3;j++){
      b.ball(0xffcc71,s*(.164+j*.022),-.066-.011*(j%2),.222-.013*j,.0068,.006,.004,6);
    }
  }
  b.ball(0xffc175,-.082,.177,.117,.046,.009,.012,12,-.55,0,.27);
  b.ball(0xffcf84,-.139,.151,.119,.012,.007,.007,7);
}

function iris(b,x,y,z,k=1) {
  b.ball(0x281842,x,y,z,.065*k,.073*k,.028*k,18);
  const indigo=new Color(0x2b2361), mint=new Color(0x41ede1), c=new Color();
  b.ball(p=>c.copy(indigo).lerp(mint,smooth(.47-.54*p.y)),x,y-.005*k,z+.008*k,.06*k,.065*k,.024*k,20);
  b.ball(0x151536,x,y+.005*k,z+.019*k,.05*k,.054*k,.023*k,18);
  b.ball(0xafdfff,x-.038*k,y+.008*k,z+.036*k,.005*k,.005*k,.003*k,7);
  b.ball(0xffffff,x-.019*k,y+.032*k,z+.039*k,.016*k,.017*k,.006*k,10);
  b.ball(0xbffeff,x+.024*k,y-.021*k,z+.04*k,.007*k,.007*k,.004*k,7);
}

// A shallow, curved smile with a turned-up lip. The tongue and teeth
// follow the interior contour so the whole mouth can stretch in a laugh.
function grin(){
  const b=sculpt(), p=new Vector3(), n=new Vector3();
  const layer=(shade,width,bottom,top,bow,depth)=>{
    for(let j=0;j<=22;j++){
      const u=j/11-1, round=Math.sqrt(1-u*u);
      for(let i=0;i<2;i++){
        const y=(top+bottom)/2+(i-.5)*round*(top-bottom)+bow*u*u;
        n.set(u*.25,y*5,1).normalize();
        const k=b.vertex(p.set(width*u,y,depth-.011*u*u),n,shade);
        if(j && i) b.quad(k-3,k-1,k,k-2);
      }
    }
  };
  layer(lip,.072,-.051,.027,.04,0);
  layer(0x391635,.065,-.043,.021,.035,.002);
  layer(0xfc6671,.043,-.042,-.014,.006,.006);
  layer(cream,.046,.009,.02,.006,.006);
  return b;
}

export function captain(world,m) {
  const actor=new Group(), face=new Group();
  world.add(actor); actor.add(face);
  const b=sculpt(); mantle(b);
  b.mesh(face,m);
  const hat=sculpt(); uniform(hat);
  const cap=hat.mesh(face,m);
  cap.position.set(.074,.216,-.046);
  const eyes=[];
  for(const s of [-1,1]) {
    const eye=new Group();
    eye.position.set(.104*s,.011,.193); eye.scale.x=.93; face.add(eye);
    const white=sculpt();
    white.ball(lip,0,.006,-.015,.105,.114,.067,18);
    const sclera=new Color(0xfffde9), shadow=new Color(0xc6abee), c=new Color();
    white.ball(p=>c.copy(sclera).lerp(shadow,.73*smooth((p.y-.41)/.56)),0,0,0,.1,.109,.077,22);
    white.mesh(eye,m);
    const pupil=sculpt(); iris(pupil,0,0,0);
    const brow=sculpt();
    brow.sweep([[-.056,0,0],[-.012,.017,.004],[.022,.017,0],[.053,-.002,-.01]],[.003,.014,.012,.003],ink,10);
    eyes.push({s,eye,pupil:pupil.mesh(eye,m),brow:brow.mesh(face,m)});
  }
  const mouth=grin().mesh(face,m);
  mouth.position.set(0,-.124,.238);

  const fins=[];
  for(const s of [-1,1]){
    const arm=sculpt();
    const tint=n=>n.y<-.54?0xffac66:coral;
    arm.sweep([[0,0,0],[.112*s,-.029,.056],[.209*s,.033,.04],[.207*s,.123,.008],[.159*s,.119,.005],[.153*s,.088,.023]],
      [.069,.058,.046,.031,.021,.004],tint,24,11);
    for(let j=0;j<5;j++){
      const x=.106+.034*j-.002*j*j, y=-.039+.007*j*j;
      arm.ball(0xffc487,s*x,y,.102-.006*j,.018-j*.0018,.013,.012,7);
      arm.ball(lip,s*x,y,.112-.006*j,.009-j*.001,.006,.004,6);
    }
    const fin=arm.mesh(actor,m);
    fin.position.set(.16*s,-.143,.07); fins.push(fin);
  }
  const anchor=new Vector3(), local=new Vector3();
  const gaze=new Vector3(), pose={smile:0,surprise:0,laugh:0,watch:0,smirk:0};
  let lastTime=0;
  function react(key,on,ease){pose[key]+=((on?1:0)-pose[key])*ease;}
  function update(s,root) {
    const t=s.clock, dance=s.phase==='dance', dt=Math.min(.1,t-lastTime);
    lastTime=t;
    // Ease into expressions and settle into an idle pose once the prize
    // is out. Keep a clear view of the player's hands during replay.
    const relax=dance?1-smooth((s.age-2.2)/1.35):0;
    const ease=1-Math.exp(-dt*18);
    react('smile',s.face==='glee'||relax>.15,ease);
    react('surprise',s.face==='wow',ease);
    react('smirk',s.face==='smirk',ease);
    react('watch',s.face==='watch',ease);
    react('laugh',s.face==='laugh',ease);
    const {smile,surprise,smirk,watch,laugh}=pose;
    const bob=Math.sin(t*2.78), jig=relax*Math.sin(s.age*9.5);
    const jump=s.flash*s.flash, bounce=Math.sin(s.flash*pi*2)*jump;
    const wave=s.phase==='ready'?smooth(1-Math.abs((t%6.4)-1.4)/1.28):0;
    const salute=dance?smooth(1-Math.abs(s.age-.74)/.58):jump;
    actor.position.set(.059*jig,.011*bob+.028*bounce+(dance?smooth(s.age*1.4)*.041+.018*Math.abs(jig):0),-.39);
    actor.rotation.z=.03*Math.sin(t*1.8)+jig*.25-.08*wave+.086*bounce;
    face.position.y=.018*laugh*Math.abs(Math.sin(t*17))-.017*watch;
    face.scale.set(1-.018*bob-.043*bounce,1+.026*bob+.065*bounce+.04*smile*Math.abs(Math.sin(t*8)),1);
    local.copy(s.focus).sub(world.position).divideScalar(world.scale.x).sub(actor.position);
    gaze.lerp(local,1-Math.exp(-dt*13));
    const dx=clamp(gaze.x,-.55,.55),dy=clamp(gaze.y,-.55,.55);
    face.rotation.set(-dy*.275,dx*.32,.06*smirk-.035*jig);
    cap.position.y=.216+.034*salute+.005*Math.abs(jig);
    cap.rotation.set(.06*Math.sin(t*4),-.16,-.27+.073*Math.sin(t*3.4)+jig*.21-.19*salute);
    const blink=1-.95*smooth(1-Math.abs((t%4.76)-3.12)*7.7);
    const wink=wave*smooth(1-Math.abs((t%6.4)-1.31)/.23);
    for(const {s:side,eye,pupil,brow} of eyes){
      const open=blink*(side<0?1-.99*wink:1);
      eye.scale.y=.9*open*(1+.12*surprise-.15*smile-.65*laugh);
      eye.rotation.z=-side*(.07*smile+.14*laugh);
      pupil.position.set(-side*.008+dx*.046,dy*.051,.064);
      pupil.scale.setScalar(1-.21*surprise+.035*watch);
      brow.position.set(.113*side,.114+.032*surprise+.006*bob+(side===1?.031*smirk:.018*wave),.172);
      brow.rotation.set(0,side*.36,side*(-.105-.26*smile+.35*watch));
    }
    mouth.scale.set(.86-.46*surprise+.25*smile+.12*laugh,
      .72+.3*surprise+(.53+.16*Math.sin(t*16))*(smile+laugh),1);
    mouth.rotation.set(.33,0,smirk*.32+.06*Math.sin(t*1.6));
    for(let i=0;i<2;i++) fins[i].rotation.z=(2*i-1)*(.18*Math.sin(t*3+i)+.62*relax+.59*jig+.2*bounce);
    fins[0].rotation.z-=wave*(.61+.28*Math.sin(t*12));
    // A missed hoop on its way back visits the tip of the right curl.
    fins[1].localToWorld(anchor.set(.174,.117,.01));
    s.hook.copy(root.worldToLocal(anchor));
  }
  return {update,actor,fins};
}

export function souvenir(tier) {
  const hat=sculpt(), toy=sculpt();
  toy.ball(coral,0,-.017,0,.26,.256,.227,18);
  uniform(hat,tier,true);
  const g=hat.geometry(), c=new Color();
  toy.put(g,(_,i)=>c.fromBufferAttribute(g.attributes.color,i),.054,.194,0,1,1,1,0,0,-.29);
  for(let i=0;i<8;i++) {
    const a=i*pi*.25;
    toy.ball(coral,.207*Math.cos(a),-.227,.196*Math.sin(a),.108,.07,.095,8);
  }
  for(const k of [-1,1]){
    toy.ball(cream,k*.097,0,.19,.089,.096,.054,14);
    toy.ball(ink,k*.091,0,.231,.057,.066,.033,9);
    toy.ball(0xffffff,k*.091-.014,.024,.26,.016,.017,.008,6);
    toy.ball(0xff9f54,k*.156,-.089,.17,.041,.021,.019,7);
  }
  const smile=grin().geometry();
  toy.put(smile,(_,i)=>c.fromBufferAttribute(smile.attributes.color,i),0,-.096,.219,.76,.64,.9,.29);
  toy.hoop([sea,red,0x7b56ed][tier],0,-.176,0,.233,.032,pi/2);
  toy.hoop(gold,0,-.211,0,.252,.019,pi/2);
  if(tier===1) {
    for(const sign of [-1,1]) toy.ball(red,sign*.06,-.174,.25,.061,.041,.027,8,0,0,sign*.28);
    toy.ball(gold,0,-.172,.282,.026,.026,.021,7);
  }
  if(tier===2) {
    for(const sign of [-1,1]){
      toy.ball(gold,sign*.252,-.145,.061,.082,.037,.074,9);
      for(let j=-1;j<=1;j++) toy.drum(gold,sign*.274,-.173,.059+j*.045,.014,.053,.014,6);
    }
  }
  for(let i=0;i<=tier;i++) toy.ball(gold,(i-tier*.5)*.055,-.175,.265,.023,.023,.018,6);
  return toy.geometry();
}
