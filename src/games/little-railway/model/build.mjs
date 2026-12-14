// Run with Node after npm ci. Design in mm, glTF in metres, +Z forward.
// Static details are batched by finish. Each moving part keeps its own pivot.
import * as T from 'three';
import { writeFileSync } from 'node:fs';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';
const {PI,cos,sin,sqrt}=Math, TAU=PI*2, V=p=>new T.Vector3(...p);
const green=0x00543a, shade=0x003728, jade=0x00744b, gold=0xf3b949, light=0xffda80,
 copper=0xd97744, crimson=0x841624, red=0x981926, steel=0xc1c8cc, iron=0x39343a,
 black=0x181a20, coal=0x0a0b10, wood=0x814122, cream=0xfff1ce;
const finishes=[
 ['Lacquer',.26,.29],['Brightwork',.82,.255],['Cast iron',.44,.46],
 ['Timber',.04,.76],['Fire',.12,.32,[1,.135,.006]],['Lamp',.04,.28,[1,.74,.32]]
];
const nodes=[];
let current;
function part(name,p=[0,0,0],rot=0){
  current={name,p,rot,batches:new Map()};nodes.push(current);
}
function add(g,p,color,m=0,rot=[0,0,0]){
  const c=new T.Color(color), pos=g.attributes.position,nor=g.attributes.normal;
  const b=current.batches.get(m)??{v:[],n:[],c:[],i:[]};
  current.batches.set(m,b);
  g.applyMatrix4(new T.Matrix4().makeRotationFromEuler(new T.Euler(...rot)));
  const base=b.v.length/3;
  for(let i=0;i<pos.count;i++){
    b.v.push((pos.getX(i)+p[0])*.001,(pos.getY(i)+p[1])*.001,(pos.getZ(i)+p[2])*.001);
    b.n.push(nor.getX(i),nor.getY(i),nor.getZ(i)); b.c.push(c.r,c.g,c.b);
  }
  for(let i=0;i<(g.index?.count??pos.count);i++)b.i.push(base+(g.index?g.index.getX(i):i));
  g.dispose();
}
function box(p,s,c,m=0,r=0,rot){
  add(r?new RoundedBoxGeometry(...s,1,r):new T.BoxGeometry(...s),p,c,m,rot);
}
const axisRot={x:[0,0,-PI/2],y:[0,0,0],z:[PI/2,0,0]};
function cyl(a,p,r,h,c,m=1,n=24,r2=r){
  add(new T.CylinderGeometry(r2,r,h,n),p,c,m,axisRot[a]);
}
function ring(a,p,r,t,c,m=1,n=32,k=6){
  add(new T.TorusGeometry(r,t,k,n),p,c,m,a==='x'?[0,PI/2,0]:a==='y'?[PI/2,0,0]:[0,0,0]);
}
function lathe(a,p,profile,c,m=1,n=32){
  add(new T.LatheGeometry(profile.map(q=>new T.Vector2(...q)),n),p,c,m,axisRot[a]);
}
function tube(ps,r,c,m=1,n=0,k=7){
  const points=ps.map(V);
  const path=points.length===2?new T.LineCurve3(...points):new T.CatmullRomCurve3(points);
  add(new T.TubeGeometry(path,n||Math.max(1,(ps.length-1)*3),r,k,false),[0,0,0],c,m);
}
function ball(p,r,c,m=1,n=10){add(new T.SphereGeometry(r,n,6),p,c,m)}
function bolts(a,p,r,num,size,c=gold,start=0){
  for(let i=0;i<num;i++){
    const t=TAU*i/num+start,u=r*cos(t),v=r*sin(t);
    cyl(a,[p[0]+(a==='x'?0:u),p[1]+(a==='y'?0:v),p[2]+(a==='x'?u:a==='y'?v:0)],size,size*.8,c,1,6);
  }
}
function rounded(x,y,w,h,r,path=new T.Shape()){
  const a=x-w/2,b=y-h/2;
  path.moveTo(a+r,b);path.lineTo(a+w-r,b);path.absarc(a+w-r,b+r,r,-PI/2,0);
  path.lineTo(a+w,b+h-r);path.absarc(a+w-r,b+h-r,r,0,PI/2);
  path.lineTo(a+r,b+h);path.absarc(a+r,b+h-r,r,PI/2,PI);
  path.lineTo(a,b+r);path.absarc(a+r,b+r,r,PI,PI*1.5);path.closePath();return path;
}
function plate(shape,p,d,c,m,side=false){
  const g=new T.ExtrudeGeometry(shape,{depth:d,bevelEnabled:false,curveSegments:8});
  g.translate(0,0,-d/2);add(g,p,c,m,side?[0,-PI/2,0]:[0,0,0]);
}
function trim(x,y,z,w,h,r,t,c=gold){
  const a=rounded(0,0,w,h,r);a.holes.push(rounded(0,0,w-2*t,h-2*t,r-t,new T.Path()));
  plate(a,[x,y,z],.45,c,1,true);
}
const sides=[-1,1];
part('Body');
// Riveted chassis, longitudinal frames and buffers
box([0,71.2,0],[103,2.2,273],black,2,1.1);
box([0,73,0],[105,1.5,272],crimson,0,.6);
for(const s of sides){
  box([s*50.8,72,0],[1.7,1.5,271],copper,1);
  box([s*27,49,0],[6,43,261],crimson,0,1.2);
  for(const z of [-43,43]){
    cyl('x',[s*29,34,z],12,8,iron,2,16);
    box([s*27,19,z],[9,5,30],black,2);
    for(let j=0;j<3;j++)box([s*30,56+j*2.4,z],[7,2,34-6*j],iron,2);
  }
  for(const z of [-116,-91,-75,-15,0,15,75,92,112])cyl('x',[s*30.5,60,z],1.5,1.4,gold,1,6);
  // Keep the lower edge at 41 mm and seat both beams 0.5 mm into the running board.
  box([0,55.8,s*134],[108,29.6,7],red,0,1.6);
  box([0,70.2,s*134],[106,1,7.3],copper,1);
  for(const x of [-33,33]){
    cyl('z',[x,53,s*139],8,4,black,2,16);
    cyl('z',[x,53,s*145],5,9,gold,1,16);
    cyl('z',[x,53,s*150],3.7,6,steel,1,12);
    cyl('z',[x,53,s*153],10,4,iron,2,24);
    ring('z',[x,53,s*154.5],9.2,.48,steel,1,20,4);
  }
  for(const x of [-49,-18,18,49])for(const y of [46,60])cyl('z',[x,y,s*138],1.45,1.5,gold,1,6);
  box([0,52,s*139],[15,16,4],black,2,1);
  cyl('z',[0,52,s*144],4,8,iron,2,10);
  ring('z',[0,45,s*148],6.3,1.7,iron,2,16,5);
  box([s*40,43,-108],[6,51,5],iron,2);
  for(const y of [20,36])box([s*46,y,-108],[17,2,29],black,2,.7);
}
// Boiler barrel and saddle
box([0,80,24],[51,14,183],shade,0,3);
cyl('z',[0,105,17],32,154,green,0,56);
for(const z of [-51,-9,36,81]){
  cyl('z',[0,105,z],32.65,4,gold,1,52);
  for(const d of [-2.2,2.2])cyl('z',[0,105,z+d],32.82,.6,light,1,48);
}
cyl('z',[0,105,106],32.7,33,black,2,52);
cyl('z',[0,105,122],33.6,3,iron,2,52);
cyl('z',[0,105,124],31.8,2.5,black,2,52);
ring('z',[0,105,125],27.2,1.2,iron,1,42);
lathe('z',[0,105,125],[[26,0],[25,1.5],[19,2.9],[10,3.8],[0,4.1]],0x25272c,2,48);
bolts('z',[0,105,125.5],30,20,1.2,steel,PI/20);
for(const y of [95,115]){
  box([-19,y,128],[15,2.2,2],iron,1);
  cyl('y',[-26,y,128],1.65,6,gold,1,10);
}
cyl('z',[0,105,131],3.5,8,gold);
ring('z',[0,105,134],8.3,1.2,gold,1,24);
for(let i=0;i<3;i++)tube([[0,105,134],[8*cos(TAU*i/3),105+8*sin(TAU*i/3),134]],.85,light);
cyl('z',[0,105,135],1.8,1.5,steel,1,6);
// Eight chased leaves under the door wheel, echoing the cab badge.
// Keep the hinges exposed and the original handwheel proud of the enamel.
for(let i=0;i<8;i++){
  const a=i*PI/4+PI/8;
  const leaf=new T.Shape();
  leaf.moveTo(8,0);
  leaf.quadraticCurveTo(13,7,21,0);
  leaf.quadraticCurveTo(14,-5,8,0);
  const relief=new T.ExtrudeGeometry(leaf,{depth:.85,curveSegments:4,bevelEnabled:false});
  add(relief,[0,105,128.5],i%2?jade:green,0,[0,0,a]);
  tube([[8*cos(a),105+8*sin(a),129.4],[19*cos(a),105+19*sin(a),129.4]],.57,gold,1,1,5);
  cyl('z',[22*cos(a),105+22*sin(a),127.7],1.28,2,light,1,8);
}
// Hollow stack and flared spun copper cap
lathe('y',[0,135,105],[[14,0],[14,2],[11,4],[9.3,8],[9,24],[11,28],[12,30],[8,30],[7.4,22],[7.4,0]],black,2);
lathe('y',[0,135,105],[[9.2,22],[10.1,23],[10.5,26],[14,29],[14.4,31],[13.6,32],[8,32],[7.9,29]],copper);
ring('y',[0,166,105],14.2,.65,light,1,28,5);
cyl('y',[0,139,105],7.5,1,coal,3);
lathe('y',[0,135,19],[[14,0],[14,2],[11,4],[10.6,13],[10,16],[8.5,18],[5,19],[0,19.4]],gold);
cyl('y',[0,155,19],3,2,light,1,16);
for(const x of [-7,7]){
  cyl('y',[x,142,-31],2.8,14,gold,1,12);
  cyl('y',[x,149,-31],3.6,2,light,1,12);
}
tube([[-8,150,-31],[8,150,-31]],1.3,copper);
box([0,135,126],[9,9,9],black,2,1);
cyl('z',[0,144,126],9.4,11,gold,1,24);
ring('z',[0,144,132],8.4,1.15,gold,1,24);
cyl('z',[0,144,132],7.5,1.4,0xffdc94,5,24);
// Rolled copper rain hood with a fine brass leading edge.
add(new T.CylinderGeometry(10,10,8,16,1,true,-1.22,2.44),[0,144,129],copper,1,[-PI/2,0,0]);
tube(Array.from({length:13},(_,i)=>{
  const a=(i-6)*1.22/6;
  return [10*sin(a),144+10*cos(a),133];
}),.72,light,1,16,5);
for(const s of sides){
  // Copper feed pipe, handrail and external cylinder
  tube([[s*34,92,-65],[s*35,94,-45],[s*35,94,73],[s*35,93,101],[s*35,89,108],[s*35,74,108]],1.8,copper,1,26,8);
  for(const z of [-38,35,88]){
    cyl('z',[s*35,94,z],2.6,4,gold,1,10);
    cyl('x',[s*32,94,z],1.7,7,gold,1,8);
  }
  tube([[s*32,117,-64],[s*32,117,94]],1.05,gold);
  for(const z of [-46,12,72])cyl('x',[s*30.5,117,z],1.5,6,gold,1,8);
  box([s*42,48,121],[12,44,18],black,2);
  // Bored cylinder and gland give the piston its full stroke.
  const sleeve=(z,r,h,col,m=1)=>lathe('z',[s*55,34,z],
    [[2.35,-h/2],[r,-h/2],[r,h/2],[2.35,h/2],[2.35,-h/2]],col,m,24);
  sleeve(126,13.2,27,green,0);
  sleeve(113,13.8,2.4,gold);cyl('z',[s*55,34,138],13.8,2.4,gold,1,24);
  cyl('z',[s*55,34,140],12,2.3,black,2,24);
  bolts('z',[s*55,34,141.6],9.8,8,1);
  sleeve(112,5,2.4,steel);
  for(const y of [28,40])box([s*51,y,95],[4.4,2,34],steel,1);
  tube([[s*55,46,122],[s*55,66,122],[s*50,70,118],[s*35,70,118]],1.65,copper);
}
// Cab. Both side walls have real openings and inner brass reveals.
for(let i=-5;i<=5;i++)box([i*8,75.4,-96],[7.8,3,71],i%2?wood:0x9b5830,3);
for(const s of sides){
  const wall=rounded(0,0,74,84,2);
  wall.holes.push(rounded(0,17,55,42,10,new T.Path()));
  plate(wall,[s*44,116,-96],3,green,0,true);
  trim(s*45.8,133,-96,58,45,11.5,1.8);
  trim(s*42.4,133,-96,58,45,11.5,1.8);
  trim(s*45.8,92.6,-96,64,30,3,.85);
  box([s*46,110,-96],[1,1.3,73],gold,1);
  for(const z of [-130,-62])for(let i=0;i<10;i++)cyl('x',[s*45.7,81+i*8.1,z],.83,1,light,1,6);
  cyl('x',[s*46,93,-96],11.8,1.1,gold,1,30);
  cyl('x',[s*46.7,93,-96],10.7,.7,shade,0,30);
  // A chased leaf badge
  const leaf=new T.Shape();leaf.moveTo(-7,-4);leaf.bezierCurveTo(-7,2,-3,7,7,5);
  leaf.bezierCurveTo(6,-3,2,-6,-7,-4);plate(leaf,[s*47.3,93,-96],.6,gold,1,true);
  tube([[s*47.8,88,-104],[s*47.8,97,-90]],.54,light);
  for(let i=-1;i<=1;i++)tube([[s*47.7,92+i*1.6,-97+i*2.5],[s*47.7,96+i*1.1,-98+i*2.5]],.35,copper,1,1,4);
  cyl('y',[s*40,117,-132],1.45,80,gold,1,10);
  for(const y of [80,151])cyl('y',[s*40,y,-132],2.15,5,light,1,10);
}
const front=rounded(0,0,88,85,1);
for(const s of sides)front.holes.push(rounded(s*31,18,14,31,6,new T.Path()));
plate(front,[0,116.5,-60],3.8,green,0);
for(const s of sides){
  const rim=rounded(0,0,16,33,7);rim.holes.push(rounded(0,0,14,31,6,new T.Path()));
  plate(rim,[31*s,134.5,-58],.8,gold,1);
}
// Cambered roof, brass lip, dark finished soffit
const roof=new T.Shape();roof.moveTo(-51,155);roof.quadraticCurveTo(0,178,51,155);
roof.lineTo(51,159);roof.quadraticCurveTo(0,182,-51,159);roof.closePath();
plate(roof,[0,0,-96],88,0x123935,0);
for(const z of [-139,-53]){
  const arch=new T.Shape();arch.moveTo(-44,155);arch.lineTo(-44,158);
  arch.quadraticCurveTo(0,178,44,158);arch.lineTo(44,155);arch.closePath();
  plate(arch,[0,0,z===-53?-60:-132],3,green,0);
  tube(Array.from({length:11},(_,i)=>[(i-5)*10,169-10.99*((i-5)/5)**2,z]),.86,gold,1,22,5);
}
for(const x of [-50,50])box([x,157,-96],[2,2,89],gold,1);
// Rivets securing the tread plate and rear bunker.
for(const s of sides){
  for(let i=0;i<19;i++)cyl('y',[s*48,74,125-i*14],.9,1,light,1,6);
  if(s>0)for(let i=0;i<10;i++)cyl('z',[-36+8*i,80,-133.5],.9,1.25,gold,1,6);
  for(const z of [-82,82])box([s*37,65,z],[10,9,7],iron,2);
  for(const z of [-43,43]){
    tube([[s*42,74,z-36],[s*42,78,z-31],[s*42,80,z],[s*42,78,z+31],[s*42,74,z+36]],1.15,gold,1,16,6);
    box([s*42,76.3,z],[3,5.1,62],shade,0,1);
  }
}
// A rear hand rail and a framed gold panel on the bunker
tube([[-34,101,-137],[-34,105,-137],[34,105,-137],[34,101,-137]],1.1,gold,1,12,6);
for(const s of sides)cyl('y',[s*34,99,-136],1.6,6,gold,1,10);
const rearLine=rounded(0,0,75,13,3);
rearLine.holes.push(rounded(0,0,73.6,11.6,2.3,new T.Path()));
plate(rearLine,[0,89,-133.2],.45,gold,1);
box([0,86,-131],[84,24,4],green,0,1);
box([0,98,-131],[84,2,5],gold,1);
box([0,85,-118],[76,15,19],black,2);
let seed=93;
function rand(){seed=seed*16807%2147483647;return seed/2147483647}
for(let i=0;i<38;i++)add(new T.DodecahedronGeometry(3+rand()*2),[(rand()-.5)*68,93+rand()*3,-113-rand()*13],i%3?black:iron,2,[rand(),rand(),rand()]);
// Backhead, hearth, gauges, valves and regulator
box([0,99,-67],[49,45,12],iron,2,4);
cyl('z',[0,109,-67],24,12,iron,2,32);
ring('z',[0,109,-73],22,1.25,copper,1,28);
cyl('z',[0,95,-74],14,4,black,2);
ring('z',[0,95,-76],12,1.7,gold,1,24);
cyl('z',[0,95,-76],10.5,1.2,0xff8821,4);
for(let j=-2;j<=2;j++)box([4*j,95,-77],[1.4,2*sqrt(115-16*j*j),1.4],iron,2);
for(const s of sides){
  const x=s*12,y=124;
  cyl('z',[x,y,-75],7.6,5,gold,1,22);
  cyl('z',[x,y,-77.6],6.3,.6,cream,3,22);
  for(let j=-4;j<=4;j++){
    let t=j*.53;
    box([x+5*sin(t),y+5*cos(t),-78],[.46,1.15,.25],black,2,0,[0,0,-t]);
  }
  tube([[x,y,-78.4],[x+3.5*s,y+2.8,-78.4]],.42,crimson);
  cyl('z',[x,y,-78.5],1,.7,black,2,8);
  tube([[s*31,78,-74],[s*31,108,-74],[s*28,114,-74],[s*20,116,-74]],1.85,copper);
  cyl('z',[s*29,106,-79],2.2,12,gold,1,10);
  ring('z',[s*29,106,-86],6.3,1.2,red,0,16,5);
  for(let j=0;j<3;j++)tube([[s*29,106,-86],[s*29+6*cos(TAU*j/3),106+6*sin(TAU*j/3),-86]],.65,gold);
  cyl('y',[s*29,89,-96],3.1,23,gold,1,10);
  tube([[s*29,100,-96],[s*26,115,-101]],1.35,steel);
  ball([s*26,115,-101],2.7,wood,3);
}
tube([[0,116,-74],[0,116,-81],[14,111,-84]],1.75,gold);
cyl('x',[18,111,-84],2,9,wood,3,12);
// Two rigid wheelsets, right and left cranks quartered
for(const z of [43,-43]){
  part(z>0?'FrontAxle':'RearAxle',[0,34,z]);
  cyl('x',[0,0,0],4,47.9,iron,2,12);
  for(const s of sides)cyl('x',[s*36,0,0],4,5.9,iron,2,12);
  for(const s of sides){
    const a=s===1?0:PI/2;
    lathe('x',[s*40,0,0],[[28,-4],[33,-4],[34,-3.5],[34,3.5],[33.5,4],[28,4],[28,-4]],steel,1,40);
    lathe('x',[s*35.6,0,0],[[28,-.8],[35.8,-.8],[35.8,.8],[28,.8],[28,-.8]],iron,2,36);
    lathe('x',[s*40,0,0],[[26,-3],[29,-3],[29,3],[26,3],[26,-3]],crimson,0,36);
    cyl('x',[s*40,0,0],8,9,crimson,0,24);
    for(let j=0;j<14;j++){
      const b=TAU*j/14+a;
      box([s*40,17*cos(b),17*sin(b)],[5.2,21,2.65],crimson,0,0,[b,0,0]);
    }
    cyl('x',[s*44.8,0,0],5.8,1.8,gold,1,18);
    cyl('x',[s*46,0,0],3.6,1.2,steel,1,8);
    const y=12*cos(a),u=12*sin(a);
    cyl('x',[s*41,y,u],5,8,crimson,0,16);
    cyl('x',[s*46,y,u],3.25,6,gold,1,12);
    // Small crescent balance weight opposite the pin
    for(let j=-2;j<=2;j++){
      const t=a+PI+j*.2;
      box([s*41,24*cos(t),24*sin(t)],[5,6,5.5],crimson,0,0,[t,0,0]);
    }
  }
}
for(const s of sides){
  const a=s===1?0:PI/2, side=s===1?'R':'L',y=34+12*cos(a),z=43+12*sin(a);
  const travel=sqrt(51**2-(y-34)**2);
  part('Coupling'+side,[s*49,y,z]);
  box([0,0,-43],[3,4.3,86],steel,1,.65);
  box([s*1.55,0,-43],[.3,1.5,69],iron,1);
  for(const t of [0,-86]){
    cyl('x',[0,0,t],5.5,4,steel,1,18);
    cyl('x',[s*2,0,t],3.5,1.4,gold,1,14);
    cyl('x',[s*3,0,t],2.45,1.4,iron,1,6);
  }
  part('MainRod'+side,[s*55,y,z],Math.asin((y-34)/51));
  box([0,0,25.5],[2.8,3.5,51],steel,1,.55);
  for(const t of [0,51]){
    cyl('x',[0,0,t],4.3,3.2,steel,1,14);
    cyl('x',[s*2,0,t],2.5,2.2,gold,1,10);
    cyl('x',[s*3,0,t],1.7,1.6,iron,1,6);
  }
  cyl('x',[-s*2.5,0,0],2.4,3,steel,1,12);
  part('Slider'+side,[s*55,34,z+travel]);
  box([-s*3.8,0,0],[3.4,9.5,9],gold,1,.65);
  cyl('z',[0,0,15.5],1.85,29.8,steel,1,10);
  cyl('x',[-s,0,0],1.9,7,steel,1,10);
  for(const t of [-1,1]){
    part('Brake'+side+(t===1?'F':'B'),[s*38,61,t*81.3]);
    box([0,-15,-t],[4,30,3.7],iron,2);
    box([0,-27,-t],[5,10,4],black,2,.7);
    cyl('x',[0,0,0],3,7,gold,1,10);
  }
}
for(const [name,p] of Object.entries({Exhaust:[0,168,105],Whistle:[7,151,-31],Headlamp:[0,144,133],FrontHitch:[0,45,155],RearHitch:[0,45,-155]}))part(name,p);
// Small, deterministic binary glTF writer. No runtime or DOM export dependency.
const doc={asset:{version:'2.0',generator:'Little Railway works'},scene:0,scenes:[{nodes:[0]}],
 nodes:[{name:'EmeraldExpress',children:[]}],meshes:[],buffers:[],bufferViews:[],accessors:[],
 materials:finishes.map(([name,metallicFactor,roughnessFactor,emissiveFactor])=>({
 name,pbrMetallicRoughness:{metallicFactor,roughnessFactor},emissiveFactor}))};
const chunks=[];let size=0,tris=0;
function pad(buf,val=0){return Buffer.concat([buf,Buffer.alloc((4-buf.length%4)%4,val)])}
function acc(values,componentType,type,extra={}){
  const b=Buffer.from(values.buffer);
  const bufferView=doc.bufferViews.push({buffer:0,target:type==='SCALAR'?34963:34962,byteOffset:size,byteLength:b.length})-1;
  const chunk=pad(b);chunks.push(chunk);size+=chunk.length;
  return doc.accessors.push({bufferView,componentType,type,count:values.length/(type==='VEC3'?3:1),...extra})-1;
}
for(const {name,p,rot,batches} of nodes){
  const node={name,translation:p.map(x=>x/1000),rotation:[sin(rot/2),0,0,cos(rot/2)]};
  doc.nodes[0].children.push(doc.nodes.push(node)-1);
  if(!batches.size)continue;
  const primitives=[];
  for(const [material,b] of batches){
    const raw=new T.BufferGeometry();
    for(const [key,v] of Object.entries({position:b.v,normal:b.n,color:b.c}))raw.setAttribute(key,new T.Float32BufferAttribute(v,3));
    raw.setIndex(b.i);
    const geo=mergeVertices(raw,1e-7);geo.computeBoundingBox();
    const {position,normal,color}=geo.attributes;
    const indices=[],a=new T.Vector3(),u=new T.Vector3(),v=new T.Vector3();
    for(let j=0;j<geo.index.count;j+=3){
      const [i,k,l]=geo.index.array.subarray(j,j+3);
      a.fromBufferAttribute(position,i);u.fromBufferAttribute(position,k).sub(a);v.fromBufferAttribute(position,l).sub(a);
      if(u.cross(v).lengthSq()>1e-24)indices.push(i,k,l);
    }
    if(position.count>65535)throw Error('split batch');
    const attrs={POSITION:acc(position.array,5126,'VEC3',{min:geo.boundingBox.min.toArray(),max:geo.boundingBox.max.toArray()}),
      NORMAL:acc(normal.array,5126,'VEC3'),COLOR_0:acc(color.array,5126,'VEC3')};
    primitives.push({attributes:attrs,indices:acc(new Uint16Array(indices),5123,'SCALAR'),material});
    tris+=indices.length/3;
  }
  node.mesh=doc.meshes.push({name,primitives})-1;
}
doc.buffers.push({byteLength:size});
const json=pad(Buffer.from(JSON.stringify(doc)),32);
const ints=(...n)=>Buffer.from(new Uint32Array(n).buffer);
const file=Buffer.concat([ints(0x46546c67,2,28+json.length+size,json.length,0x4e4f534a),json,ints(size,0x004e4942),...chunks]);
writeFileSync(new URL('./emerald-express.glb',import.meta.url),file);
console.log({tris,bytes:file.length,primitives:doc.meshes.flatMap(x=>x.primitives).length});
