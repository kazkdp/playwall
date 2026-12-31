// The departure station is measured from the centre of the red giant.
// All the furniture, plants and bridges go into the existing grove mesh.
import { V } from './layout.js';
import { TAU,random } from './craft.js';
import { cushion } from './moss.js';
import { lantern,walk,dandelion,BARK,OAK,PANE,STUCCO,ROOF,TURF,BLADE,SCALE,DEW } from './acorn-village.js';

const {sin,cos,PI,abs}=Math;
const oak=0x71371b,rail=0xb4662c,brass=0xf5af43;
export const stationOffset=.947;

// Lathed on the front of the stem, deep enough to meet the curved skin.
// The lit face, twelve brass markers and two hands read from across the room.
function clock(g,x){
  const point=(a,r,z)=>V(x+sin(a)*r,.551+cos(a)*r,-.841+z);
  const rings=[[.089,-.097],[.118,-.038],[.121,0],[.111,.011],[.1,.008],[.094,-.002]];
  g.tag=OAK;
  g.grid(32,5,(u,v,i,j)=>{
    const [r,z]=rings[j],p=point(-u*TAU,r,z);
    g.vertex(p.x,p.y,p.z,j===3?brass:oak);
  });
  g.tag=PANE;
  g.grid(32,1,(u,v)=>{
    const p=point(-u*TAU,.095*(1-v),-.003+.005*v);
    g.vertex(p.x,p.y,p.z,0xffc555,.79+.73*v);
  });
  g.tag=OAK;
  for(let i=0;i<12;i++){
    const a=TAU*i/12;
    g.cord([point(a,.085,.002),point(a,i%3?.076:.067,.002)],i%3?.003:.005,oak,4);
  }
  for(const [a,r] of [[-1.04,.051],[.87,.072]]){
    g.cord([point(a,-.017,.006),point(a,r*.7,.006),point(a,r,.006)],[.005,.008,.002],0x432518,5);
  }
  g.bean(x,.551,-.83,.012,.012,.008,brass,8,4);
}

function pack(g,x,y,z,k,tint){
  g.tag=OAK;
  const p=(a,b,c)=>V(x+a*k,y+b*k,z+c*k);
  g.lathe(x,y,z,[[0,.035,.022],[.009,.052,.033],[.074,.049,.032],[.088,.039,.028],[.089,0,0]]
    .map(row=>row.map(t=>t*k)),tint,9);
  g.bean(x,y+.061*k,z+.027*k,.043*k,.021*k,.011*k,0xbc6827,8,4);
  g.cord([p(-.068,.095,0),p(.068,.095,0)],.019*k,0xeab762,9);
  for(const a of [-1,1]){
    g.bean(x+a*.068*k,y+.095*k,z,.003*k,.017*k,.017*k,0xd5883a,7,3);
    g.cord([p(a*.031,.083,0),p(a*.031,.107,0)],.021*k,oak,6);
    g.cord([p(a*.031,.006,.024),p(a*.031,.085,.031)],.006*k,oak,5);
  }
  g.bean(x,y+.048*k,z+.041*k,.009*k,.008*k,.003*k,brass,7,3);
}

// Five broad folded leaves with scalloped margins and raised midribs.
function shelter(g,x){
  g.tag=OAK;
  for(const a of [-.151,.37]){
    g.cord([V(x+a,.026,-.566),V(x+a,.199,-.566),V(x+a,.318,-.601)],[.019,.012,.015],oak,7);
    g.cord([V(x+a,.183,-.566),V(x+a,.313,-.437)],.009,rail,6);
  }
  g.cord([V(x-.223,.31,-.579),V(x+.441,.31,-.579)],.014,rail,7);
  for(let i=-2;i<=2;i++){
    const h=.404-.013*abs(i),size=.481-.041*abs(i);
    const tip=(t,b)=>{
      const fold=sin(PI*t),w=fold**.65*(1+.074*sin(t*PI*9));
      return V(x+.093+i*(.085+.119*t)+b*.126*w,
        h+.049*fold-.125*t*t-.048*abs(b)*w+.014*sin(6*t+i),
        -.822+size*t-.037*b*i*w);
    };
    g.tag=BLADE;
    g.grid(6,12,(u,t)=>{
      const p=tip(t,2*u-1);
      g.vertex(p.x,p.y,p.z,i%2?0x639831:0x92ae35,u===.5?1.35:.68+.33*t);
    },false);
    g.cord(Array.from({length:10},(_,j)=>tip(j/9,0)),.004,0xd3cc50,4);
  }
  // Bench slats and curved end braces.
  g.tag=OAK;
  for(const a of [-.075,.165]){
    g.cord([V(x+a,.041,-.56),V(x+a,.104,-.573),V(x+a,.17,-.617)],.011,oak,6);
  }
  for(const [y,z] of [[.103,-.544],[.103,-.581],[.145,-.6],[.175,-.619]]){
    g.cord([V(x-.124,y,z),V(x+.211,y,z)],.021,rail,4);
  }
  pack(g,x-.047,.119,-.549,.77,0x56958a);
  pack(g,x+.26,.052,-.49,1,0x894329);
  pack(g,x+.357,.052,-.461,.74,0x397779);
  for(const a of [-.173,.396]){
    const p=V(x+a,.222,-.451);
    g.cord([p,V(p.x,.327,-.498)],.003,oak,4);
    lantern(g,p,.021);
  }
}

// Root, moss shelf and rail follow the same rising spiral as the stair.
function terrace(g,x){
  g.tag=BARK;
  g.cord([V(x-.032,-.93,-1.17),V(x+.14,-.42,-.85),V(x+.235,-.204,-.627),
    V(x+.086,-.188,-.533),V(x-.27,-.132,-.609),V(x-.526,-.245,-.855),
    V(x-.88,-.53,-1.1)],[.36,.34,.24,.206,.126,.086,.023],0x814121,12);
  const spiral=[];
  for(let i=0;i<=23;i++){
    const t=i/23,a=1.24+t*2.6;
    spiral.push(V(x-.412*sin(a),.053+.369*t,-1.064+.469*cos(a)));
  }
  const roots=spiral.map(p=>p.clone().add(V(0,-.143,0)));
  g.cord(roots,.142,oak,9);
  g.tag=TURF;
  g.cord(spiral.map(p=>p.clone().add(V(0,-.082,0))),.091,0x9ebd46,8);
  walk(g,spiral,.123,.068,{steps:true,far:true});
  // Overhanging bracket fungi, one at either end of the climb.
  for(const [dx,y,z,r,d] of [[.087,.052,-.568,.469,.294],[.275,.422,-1.58,.358,.256]]){
    g.tag=BARK;
    g.lathe(x+dx,y,z,[[-.51,.29*r,.49*d,oak,-.21],[-.224,.61*r,.8*d,rail,-.071],
      [-.105,.97*r,d],[-.039,r,d]],0x874021,20,.042);
    g.tag=TURF;
    g.lathe(x+dx,y,z,[[-.088,r,d],[-.036,r*1.03,d*1.03],[-.004,.96*r,.96*d],[0,.82*r,.82*d],[0,0]],0x9fb848,24,.038);
    for(let j=0;j<11;j++){
      const a=(j-5)*.34;
      cushion(g,x+dx+r*sin(a),y-.059,z+d*cos(a),r*.196,.069+.028*sin(4*j),.053,a,7);
    }
  }
  // A boardwalk ends on the edge of the queue. Only the boarding end
  // rides the 21 cm lift. Keep the whole assembly to one side of the line.
  const start=g.parts.length;
  const boards=[];
  for(let j=0;j<=9;j++){
    const t=j/9;
    boards.push(V(x+.448+.176*t,.064-.059*t,-.549+.316*t));
  }
  walk(g,boards,.111,.063,{far:true});
  // Project onto the centreline once. Both ends of a plank move
  // together even though the bridge runs diagonally across the bank.
  const axis=boards.at(-1).clone().sub(boards[0]);axis.y=0;
  axis.multiplyScalar(1/axis.lengthSq());
  for(let j=start;j<g.parts.length;j++){
    const t=(g.pos[j*3]-boards[0].x)*axis.x+(g.pos[j*3+2]-boards[0].z)*axis.z;
    g.parts[j]=28+Math.max(0,Math.min(1,t));
  }
}

// Small scarlet caps peek over the edge of the root. Use only a handful
// of raised scales on the sunward part of each cap.
function family(g,x,y,z,k){
  for(const [a,b,h,r] of [[0,0,.339,.146],[-.136,.072,.17,.089],[.135,.099,.106,.065]]){
    const X=x+a*k,Z=z+b*k,R=r*k,H=y+h*k;
    g.tag=STUCCO;
    g.lathe(X,y,Z,[[-.09,.46*R],[.02,.421*R],[h*k*.71,.242*R],[h*k,.35*R]],0xffde9e,9,.075);
    g.tag=ROOF;
    g.lathe(X,H,Z,[[-.13,0,0,0xe6a85d],[0,1,1,0xffc77a],[.144,1.02],[.54,.69],[.76,.38],[.81,0]]
      .map(([t,w,d=w,col])=>[R*t,R*w,R*d,col]),a<0?0xe67b21:0xb43316,12,.056);
    g.tag=SCALE;
    for(let j=0;j<6;j++){
      const t=j*2.4,r=j%2?.47:.803;
      g.bean(X+R*r*sin(t),H+R*(1.024-.735*r),Z+R*r*cos(t),.125*R,.072*R,.12*R,0xffe0a5,5,2);
    }
  }
}

function garland(g,x){
  // String the flags between the two shoulders, high enough for the
  // tallest passenger on the high dock to keep a clear silhouette.
  const a=V(x+.508,.551,-.576),b=V(x+stationOffset+.315,.712,-1.187);
  g.tag=OAK;
  for(const [p,h] of [[a,.004],[b,.187]]){
    g.cord([V(p.x-.04,h,p.z),V(p.x-.011,p.y-.12,p.z),p],[.024,.014,.01],oak,6);
    g.bean(p.x,p.y,p.z,.024,.032,.024,brass,7,4);
    const hook=p.clone().add(V(.088,-.034,.018));
    g.cord([p.clone().add(V(0,-.076,0)),p.clone().add(V(.057,-.006,.011)),hook],[.013,.008,.004],rail,6);
    lantern(g,hook.clone().add(V(0,-.077,0)),.024);
  }
  const points=[];
  for(let i=0;i<=14;i++){
    const t=i/14,p=a.clone().lerp(b,t);
    p.y-=.119*sin(PI*t);p.z+=.057*sin(PI*t);
    points.push(p);
    if(i%2===0)continue;
    g.tag=BLADE;
    const tint=[0xffbd32,0x41a99b,0xe35028][(i-1)/2%3];
    g.grid(2,2,(u,v)=>g.vertex(p.x+(u-.5)*.079*(1-v)+.024*v,p.y-.091*v,
      p.z-(u-.5)*.062*(1-v)+.014*sin(v*PI),tint,.87+.36*u),false);
  }
  g.tag=OAK;g.cord(points,.004,oak,4);
}

export function station(g,lane){
  const x=lane-stationOffset,rand=random(824);
  terrace(g,x);
  clock(g,x);
  shelter(g,x);
  garland(g,x);
  family(g,x-.294,.016,-.544,.71);
  family(g,x+.256,.404,-1.674,1.13);
  // The far shoulder frames the queue and carries a second family,
  // separated from the moving shelf and the playable side of the glass.
  const X=lane+.527;
  g.tag=BARK;
  g.cord([V(X+.94,-1.27,-2.11),V(X+.52,-.049,-1.66),V(X,.097,-1.24),
    V(X-.096,-.16,-.891),V(X+.05,-.677,-.341)],[.42,.316,.244,.211,.085],oak,10);
  g.tag=TURF;
  cushion(g,X,.205,-1.24,.341,.163,.338,.45,12);
  family(g,X-.032,.314,-1.24,1.35);
  dandelion(g,lane+.275,1.049,-1.729,.209,rand);
  for(let j=0;j<11;j++){
    const side=j%2?1:-1;
    const px=lane+side*(side>0?.743:1.562)+side*rand()*.544,z=-.624-rand()*1.753;
    const h=1.57+rand()*1.61,len=.246+rand()*.31,a=-side*1.54;
    g.tag=BLADE;
    g.leaf(px,-.579,z,a,len,.057+rand()*.078,h,0x619434);
    g.tag=DEW;
    const t=.4,r=.016;
    g.bean(px+sin(a)*len*t,-.579+t*h+len*.25*sin(PI*t),z+cos(a)*len*t+.006,r,r*1.3,r,0xb7df84,6,3);
  }
}
