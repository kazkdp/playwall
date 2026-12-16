import { Color, Euler, Matrix4, Quaternion, Vector3 } from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { ease } from './orchard-flower.js';
import { ARRIVE, WALK } from './harvest-cycle.js';
import { POTION_COLORS } from './levels.js';
import { clearView } from './vines.js';
const {sin,cos,PI,min,max}=Math;

function facade() {
  const g=sculpt();
  const oak=0x633329,brass=0xffba48;
  for(let i=0;i<9;i++){
    const c=i%2 ? 0xffda8b : 0xce4938;
    const x=-.38+.039*i;
    g.box(x,.322,.124,.04,.017,.212,c,.39);
    g.oval(x,.275,.224,.022,.024,.013,c);
  }
  g.box(-.274,.121,.107,.263,.023,.15,oak);
  g.box(-.29,.232,.19,.126,.019,.078,0xb87234);
  for(const x of [-.388,-.16]){
    g.box(x,.172,.101,.016,.33,.018,oak);
    g.box(x,.128,.183,.015,.017,.133,brass);
  }
  // Hanging enamel vial emblem and hand-bound herb bundles.
  g.box(.33,.379,.115,.251,.014,.023,oak);
  for(const s of [-1,1]) {
    g.box(.389+s*.032,.326,.115,.006,.104,.006,brass);
    for(let j=0;j<4;j++) g.oval(-.36+s*.014,.186,.128+j*.008,.008,.026,.008,j%2?0x628137:0xb081d6);
  }
  g.oval(.39,.25,.106,.084,.083,.014,brass,0,16);
  g.oval(.39,.25,.114,.073,.071,.014,0x1e4840,0,16);
  g.oval(.39,.238,.129,.037,.035,.01,0xffb94f);
  g.box(.39,.275,.13,.021,.034,.011,0xffecae);
  g.box(.39,.296,.13,.033,.01,.014,0x8bd945);
  return g.geometry();
}
const species=['Squirrel','Rabbit','Hedgehog','Fox','Mouse'];
function customer(kind) {
  const g=sculpt();
  const fur=[0xc15a22,0xe1c5a3,0x905633,0xe86322,0x8c7e83][kind];
  const milk=0xffe6bc;
  if(kind===2) {
    for(let i=0;i<18;i++){
      const a=i*2.4;
      g.oval(.043*cos(a),.047+.067*i/18,-.019+.025*sin(a),.015,.028,.019,0x613420,.013,6);
    }
    g.box(0,.033,-.126,.103,.04,.095,0x9b572e);
    g.box(0,.031,-.072,.012,.013,.119,0x6e3923);
    for(const s of [-1,1]) g.oval(.054*s,.025,-.13,.007,.025,.025,0x401e16);
  }
  g.oval(0,.059,0,.044,.054,.033,kind===3?0x165c5a:fur);
  g.oval(0,.056,.019,.032,.041,.021,kind===3?0x338c75:milk);
  g.oval(0,.116,.001,.045,.041,.039,fur);
  g.oval(0,.105,.031,.032,.019,.017,milk);
  g.oval(0,.11,.048,.007,.005,.006,0x412022);
  for(const s of [-1,1]){
    const r=kind===1?.046:kind===4?.029:.017;
    if(kind!==2){
      g.oval(s*.027,.143+(kind===1?.027:0),-.005,.015,r,.011,fur,-.005);
      g.oval(s*.027,.143+(kind===1?.027:0),.001,.011,r*.79,.009,0xffa789);
    }
    g.oval(s*.019,.123,.035,.006,.008,.006,0x261521);
    g.oval(s*.020,.126,.04,.002,.002,.002,0xffffff,0,6);
    g.oval(s*.022,.074,.036,.011,.012,.024,fur,.001);
  }
  return g.geometry();
}

export function woodlandShop(art,flower,fit,magic) {
  const {source,xAt,yAt}=fit;
  const at=(x,y,z)=>{
    const [u,v,a]=source.home(x,y,z);
    return new Vector3(xAt(u,-a),yAt(v,true),a);
  };
  const door=at(0,0,0),perch=at(-.29,.245,.19);
  const frame=new Matrix4().makeBasis(at(1,0,0).sub(door),at(0,1,0).sub(door),at(0,0,1).sub(door)).setPosition(door);
  // Scale the handoff to the clearance between the sill and the bar.
  const cargoScale=Math.min(.34,.60*source.scale*fit.houseY);
  const facadeDraw=art.batch('Shop',facade());
  const g=sculpt();
  for(let i=0;i<9;i++) {
    const x=(i+.5)*.022,top=.203+Math.sqrt(.01-(x-.1)**2);
    g.box(x,top*.5,0,.021,top,.013,i%2?0x693026:0x91452e);
  }
  g.oval(.169,.128,.013,.011,.012,.011,0xfcd360);
  const panel=art.batch('Door',g.geometry());
  // Mask the original baked door behind the swinging panel.
  const inside=sculpt();
  // A recessed, warm interior fits just ahead of the old brass handle.
  inside.surface(16,10,(u,v,add)=>{
    const x=(u-.5)*.20,top=.198+Math.sqrt(Math.max(0,.01-x*x));
    add(x,v*top,.060,0x984523,u,v,.32+1.7*(1-4*x*x/.04)*(1-v));
  });
  for(const y of [.116,.194]) {
    inside.box(0,y,.062,.196,.009,.003,0x45211c);
    for(let i=0;i<5;i++) {
      const x=(i-2)*.036,h=.019+.005*sin(7*i+y*46);
      inside.oval(x,y+h,.063,.012,h,.002,i%2 ? 0xd89c54 : 0x5b8567,0,6);
      inside.box(x,y+2*h,.063,.009,.014,.003,0xf2b66a);
    }
  }
  const opening=art.batch('Shop interior',inside.geometry());
  const paws=sculpt(), plume=sculpt(), festive=sculpt();
  paws.oval(0,0,.008,.012,.011,.021,0xab653c);
  plume.oval(0,.065,-.038,.037,.079,.041,0xd66a24,-.034);
  plume.oval(0,.126,-.053,.034,.036,.037,0xffbc60);
  festive.oval(0,0,0,.012,.017,.011,0xfff8d7,0,8);
  const feet=art.batch('Paw',paws.geometry(),10),tail=art.batch('Tail',plume.geometry(),4);
  const clients=species.map((name,i)=>art.batch(name,customer(i),4));
  const candles=art.batch('Window lamps',festive.geometry(),18);
  const walkFrame=new Matrix4(),rot=new Euler(),q=new Quaternion(),scale=new Vector3();
  const p=new Vector3(),zero=new Vector3(),c=new Color(),dye=new Color();
  const beds=POTION_COLORS.map(({hex},i)=>{
    const side=i%2 ? 1 : -1;
    const d=1.06+.105*i;
    const x=source.path(d)+side*.121*source.width(d);
    const foot=new Vector3(xAt(x,d),yAt(source.ground(x,d),false),-d);
    return {hex,foot,side,open:0};
  });
  // The path remembers one bloom per colour. A new customer waters the
  // verge at the end of the walk. Undoing a delivery restores the old bed.
  const stem=sculpt();
  stem.twig([[0,-.014,0],[.004,.039,.007],[0,.077,0]],.006,0x478547);
  for(const side of [-1,1]) stem.oval(.015*side,.038,0,.022,.009,.012,0x80bb37,.005);
  const stalk=art.batch('Shop herbs',stem.geometry(),6);
  const kindScale=[1,1,.89,1.09,.76];
  function path(d){
    const x=source.path(d);
    return p.set(xAt(x,d),fit.walkY?.(d) ?? yAt(source.ground(x,d)+.011,false),-d);
  }
  function update(tree,t) {
    facadeDraw(zero,null,1,0xffffff,0,frame);
    let opened=0;
    opening(zero,null,1,0xffffff,0,frame);
    for(const puff of magic.smoke.value) puff.w=0;
    for(const j of tree.jobs) {
      if(!j.delivered) continue;
      const s=j.trip-ARRIVE;
      // Determine each puff's colour at emission. Earlier deliveries keep
      // drifting away above the chimney when the next bird reaches the sill.
      const smoke=magic.smoke.value;
      for(let i=0;i<smoke.length;i++) {
        const emitted=s-((t*.17+i/smoke.length)%1)/.17;
        if(emitted<0 || emitted>1.63) continue;
        c.setHex(j.hex);
        smoke[i].set(c.r,c.g,c.b,ease(0,.12,emitted)*(1-ease(1.18,1.63,emitted)));
      }
      const onPerch=cargoScale*clearView(perch,magic);
      if(j.walk<.18) { flower.fruit(perch,j.hex,onPerch); continue; }
      opened=max(opened,ease(.02,.31,j.walk)*(1-ease(1.12,1.54,j.walk)));
      const u=ease(.22,WALK-.65,j.walk);
      const bed=beds.find(b=>b.hex===j.hex);
      const tip=ease(.68,.92,u);
      const kind=j.id%5, gait=sin(j.walk*13);
      const d=source.depth-.12-u*(source.depth-.12+bed.foot.z);
      const k=min(1.44,source.scale*1.46)*kindScale[kind]*ease(.18,.48,j.walk)*(1-ease(WALK-.61,WALK,j.walk));
      if(k<.001) {
        if(j.walk<.48) flower.fruit(perch,j.hex,onPerch);
        continue;
      }
      const next=path(d-.025).x;
      path(d);
      // Hind feet have a 10 mm sole below the ankle. Their tops must
      // meet the baked leg stubs even when the forward paw is lifted.
      const ankle=art.baked('Paw') ? .0095 : 0;
      p.y+=(.010-ankle)*k;
      const yaw=Math.atan2(next-p.x,.025)*(1-tip)+bed.side*1.27*tip;
      q.setFromEuler(rot.set(.03*cos(t*4),yaw,.045*gait,'YXZ'));
      clients[kind](p,q,k);
      walkFrame.compose(p,q,scale.setScalar(k));
      if(kind===0) tail(p.set(0,.025,-.017),[.17*sin(t*5),.52+.18*cos(t*3),0],1,0xffffff,0,walkFrame);
      for(const side of [-1,1]) {
        const stride=gait*side*(1-tip);
        feet(p.set(side*.017,ankle+.005*max(0,stride),stride*.008-.005),null,1,0xffffff,0,walkFrame);
      }
      const receive=ease(.18,.64,j.walk);
      p.set(0,.075,.053).applyMatrix4(walkFrame).lerp(perch,1-receive);
      p.y+=.034*k*sin(PI*receive);
      p.z+=.083*source.scale*sin(PI*receive);
      const size=onPerch*(1-receive)+.41*k*receive;
      flower.fruit(p,j.hex,size,1,.055*gait-bed.side*tip*1.95,receive);
      if(u>.85 && u<1) {
        const amount=ease(.85,.96,u)*(1-ease(.965,1,u));
        p.lerp(bed.foot,.72*amount);
        candles(p,null,k*.53*amount,j.hex);
      }
    }
    panel(p.set(-.10,.002,.086),[0,-1.4*opened,0],1,0xffffff,0,frame);
    // Seat each lamp in a scallop of the fabric, clear of the door.
    // The procedural stall has only the left awning. The bake has both.
    const twin=art.baked('Shop');
    const total=tree.count;
    const recent=tree.jobs.findLast(j=>j.delivered && j.trip<ARRIVE+1.1);
    for(let i=0;i<min(twin?10:5,total);i++) {
      const side=twin && i%2 ? 1 : -1;
      const col=twin ? Math.floor(i/2) : i;
      const x=twin ? side*(.20+.05*col) : -.38+.078*col;
      const hit=recent && i===(total-1)%(twin?10:5);
      const flash=hit ? 1-ease(.12,1.1,recent.trip-ARRIVE) : 0;
      c.setHex(0xffb442);
      if(hit) c.lerp(dye.setHex(recent.hex),flash);
      candles(p.set(x,twin?.300:.277,twin?.229:.236),null,
        .85+.07*cos(t*2+i)+.32*flash,c.multiplyScalar(1.25+flash),0,frame);
    }
    for(const bed of beds){
      let shared=tree.stock.get(bed.hex)??0;
      for(const j of tree.jobs) if(j.delivered && j.hex===bed.hex && j.walk<WALK-1.3) shared--;
      if(!shared){bed.open=0;continue;}
      if(!bed.open) bed.open=t;
      const k=ease(0,.7,t-bed.open)*source.scale;
      if(k<.001) continue;
      stalk(bed.foot,null,k);
      p.copy(bed.foot);
      p.y+=.077*k;
      flower.flower(p,bed.hex,.68*k,1,bed.side*.67);
      candles(p,null,k*.89,bed.hex);
    }
    // Sit six bottles on the actual countertop. Calyx skirts are
    // wider than the glass and need their own spacing.
    const display=.31*Math.min(source.scale,frame.elements[5],Math.abs(frame.elements[0]));
    const drop=flower.centreDrop()+.045;
    let n=0;
    for(const [hex,num] of tree.stock) if(num>0) {
      p.set(-.370+.040*n++,.130,.113).applyMatrix4(frame);
      p.y+=drop*display;
      flower.fruit(p,hex,display);
    }
  }
  return {perch,cargoScale,update};
}
