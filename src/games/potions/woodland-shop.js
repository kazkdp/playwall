import { Color, Matrix4, Vector3 } from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { ease } from './orchard-flower.js';
import { ARRIVE } from './harvest-cycle.js';
import { POTION_COLORS } from './levels.js';
import { clearView } from './vines.js';
const {sin,cos,PI,min}=Math;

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
// A counter bottle is only a few pixels across. Keep its colour, rolled
// glass edge, leaf skirt and loop in a single opaque, instanced pass.
function keepsake() {
  const g=sculpt();
  const profile=[[0,0],[.032,.006],[.046,.023],[.05,.045],[.045,.066],
    [.031,.081],[.014,.087],[0,.087]];
  g.surface(12,7,(u,v,add)=>{
    const [r,y]=profile[Math.round(7*v)],a=2*PI*u;
    add(r*cos(a),y,r*sin(a),0xffffff,u,v,.61+.81*v);
  });
  for(let i=0;i<6;i++) g.surface(2,3,(u,v,add)=>{
    const a=PI*(i+u)/3,r=.012+.049*v;
    add(r*cos(a),.109-.028*v-.009*sin(PI*v)+.012*(u-.5)**2,
      r*sin(a),i%2?0x8bb842:0x558738,2+u,v,1.17-.42*v);
  });
  g.surface(4,8,(u,v,add)=>{
    const a=PI*v,r=.016+.004*cos(2*PI*u);
    add(r*cos(a),.103+2*r*sin(a),.004*sin(2*PI*u),0xffc55b,3+u,v);
  });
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
  // A brass-edged lower step lets both rows keep full round silhouettes
  // at the size of the bird's cargo. The original counter is the top step.
  const step=sculpt();
  step.box(-.27,.056,.208,.245,.016,.097,0x884526);
  step.box(-.27,.057,.257,.249,.006,.006,0xe5a448);
  for(const x of [-.372,-.168]) step.box(x,.025,.21,.016,.05,.059,0x592c1d);
  const ledge=art.batch('Shop display',step.geometry());
  const stock=art.batch('Shop stock',keepsake(),6,{stock:true});
  const festive=sculpt();
  festive.oval(0,0,0,.012,.017,.011,0xfff8d7,0,8);
  const candles=art.batch('Window lamps',festive.geometry(),18);
  const p=new Vector3(),zero=new Vector3(),c=new Color(),dye=new Color();
  const beds=POTION_COLORS.map(({hex},i)=>{
    const side=i%2 ? 1 : -1;
    const d=1.06+.105*i;
    const x=source.path(d)+side*.121*source.width(d);
    const foot=new Vector3(xAt(x,d),yAt(source.ground(x,d),false),-d);
    return {hex,foot,side,open:0};
  });
  const stem=sculpt();
  stem.twig([[0,-.014,0],[.004,.039,.007],[0,.077,0]],.006,0x478547);
  for(const side of [-1,1]) stem.oval(.015*side,.038,0,.022,.009,.012,0x80bb37,.005);
  const stalk=art.batch('Shop herbs',stem.geometry(),6);
  function update(tree,t,dt) {
    facadeDraw(zero,null,1,0xffffff,0,frame);
    ledge(zero,null,1,0xffffff,0,frame);
    const total=tree.count;
    magic.shopWarmth.value+=(min(1,total*.16)-magic.shopWarmth.value)*(1-Math.exp(-dt*1.8));
    const recent=tree.jobs.findLast(j=>j.delivered && j.trip<ARRIVE+2.45);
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
    }
    // Seat each lamp in a scallop of the fabric, clear of the door.
    // The procedural stall has only the left awning. The bake has both.
    const twin=art.baked('Shop');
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
      // The path blooms once the vial touches the counter.
      let shared=tree.stock.get(bed.hex)??0;
      if(recent?.hex===bed.hex && recent.trip<ARRIVE+1.5) shared--;
      if(!shared){bed.open=0;continue;}
      if(!bed.open) bed.open=t;
      const k=ease(0,1.55,t-bed.open)*source.scale;
      if(k<.001) continue;
      stalk(bed.foot,null,k);
      p.copy(bed.foot);
      p.y+=.077*k;
      flower.flower(p,bed.hex,.68*k,1,bed.side*.67);
      candles(p,null,k*.89,bed.hex);
    }
    // The 125 mm calyx spans more than the glass. Allow space between
    // neighbouring skirts on narrow walls and keep their feet on the wood.
    const display=.51*min(source.scale,frame.elements[5],Math.abs(frame.elements[0]));
    const drop=flower.centreDrop()+.045;
    let n=0;
    for(const [hex,num] of tree.stock) if(num>0) {
      const upper=n<3;
      const x=-.27+[0,.070,-.070][n++%3];
      p.set(x,upper?.130:.064,upper?.113:.216).applyMatrix4(frame);
      const age=recent?.hex===hex ? recent.trip-ARRIVE : Infinity;
      if(num>1 || age>=1.57) stock(p,null,display,hex);
      if(age<2.45) {
        p.y+=drop*display;
        const settle=ease(.39,1.57,age);
        // The first bottle becomes the permanent display. Repeat colours
        // merge into it and leave a glint in the same spot.
        const flash=ease(1.25,1.56,age)*(1-ease(1.56,2.45,age));
        if(flash>0) candles(p,null,flash*display*3,hex);
        if(age>=1.57) continue;
        p.lerp(perch,1-settle);
        p.y+=.014*source.scale*sin(PI*settle);
        if(!upper) p.z+=.043*source.scale*sin(PI*settle);
        const size=cargoScale+(display-cargoScale)*settle;
        flower.fruit(p,hex,size*clearView(p,magic)*(num>1 ? 1-ease(.65,1,settle) : 1));
      }
    }
  }
  return {perch,cargoScale,update};
}
