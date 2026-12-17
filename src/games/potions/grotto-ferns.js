import { oakCrown } from './oak-crown.js';
import { BufferGeometry, Color, Float32BufferAttribute, Vector3 } from 'three';
import { reliefField } from './grotto-relief.js';
import { heartSeat } from './room-garden.js';
import { trunkRadius } from './wall-fit.js';

const {min,max,PI,sin,cos,abs}=Math, tau=2*PI;
const tips=[0x9bb745,0x9cc143,0x6aa53d,0x468052];

// Append dressing only after the structural contact indices are frozen.
// Negative V selects shading, never the planting surface.
export function fittedGarden(w,h,space,anchors,stones) {
  const {wood}=anchors;
  const sample=reliefField(w,h,space,stones,wood.attributes.position.array,wood.userData.barkIndex);
  const xyz=[],uv=[],index=[],tint=[];
  undergrowth(w,h,space,sample,xyz,uv,index,tint,anchors);
  // Stamp only the low growth into the relief field. The high crown
  // casts a broader patch of shade on its own fitted supporting forks.
  sample.contacts(xyz,index,wood,stones);
  oakCrown(w,h,space,anchors,xyz,uv,index,tint);
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
  geo.setAttribute('pigment',new Float32BufferAttribute(tint,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

export function undergrowth(w,h,space,sample,xyz,uv,index,tint,anchors) {
  const floor=-h/2;
  const [hx,hy]=heartSeat(w,h),r=trunkRadius(w);
  const k=min(1.24,w/1.04,h/.91);
  const dye=new Color();
  const stem=0x668532;
  function grid(cols,rows,draw,pointed=false) {
    const base=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      draw(i/cols,j/rows);
      if(!i||!j) continue;
      const q=base+j*(cols+1)+i;
      if(!pointed || j>1) index.push(q-cols-2,q-cols-1,q);
      if(!pointed || j<rows) index.push(q-cols-2,q,q-1);
    }
  }
  let lip=false;
  function point(x,y,z,u,v,hex,light) {
    const limit=lip?.291:y<-.45*h?.242:.086;
    xyz.push(min(w/2,max(-w/2,x)),max(floor,y),min(limit,z));
    uv.push(u,v);
    dye.setHex(hex).multiplyScalar(light);
    tint.push(dye.r,dye.g,dye.b);
  }
  // Tucked edges and a scalloped cap of velvet. A tuft crosses the
  // boundary between wood and stone only if both are in reach.
  function moss(x,y,size,seed) {
    // Prefer a lip to a vertical face. Search along a short section of
    // the rock for a surface whose depth falls away towards the top.
    let cy=y,best=-1;
    for(let j=-4;j<=4;j++) {
      const py=y+j*.15*size, top=sample(x,py+.017),z=sample(x,py);
      if(top<-.05 || z<-.05 || py<floor+.012) continue;
      const slope=min(.03,z-top)-.002*abs(j);
      if(slope>best) { best=slope; cy=py; }
    }
    if(best<-.001) return;
    const z=sample(x,cy);
    grid(12,4,(u,v)=>{
      const a=tau*u;
      const spread=size*v*(.94+.21*sin(a*3+seed)+.12*cos(a*5+seed));
      const px=x+cos(a)*spread,py=cy+(.36*sin(a)+.18*cos(a)*sin(seed))*spread;
      const dz=max(-size*.52,min(size*.42,sample(px,py)-z));
      const lift=size*(.158-.27*v*v+.074*sin(4*a+seed)*v);
      point(px,py,z+dz+lift,u,-4-v,seed%2 ? 0x708e33 : 0x598134,
        (.77-.49*v*v)*(.74+.36*sin(a)*v));
    });
  }
  // Alternating paired pinnae share a curved spine. The tip folds
  // down more on the heavy outermost frond.
  function fern(x,y,size,side,seed,z=sample(x,y)) {
    if(z<-.05) return;
    for(let j=0;j<4;j++) {
      const angle=side*(.04+j*.53+.18*cos(seed+j*9));
      const dx=sin(angle),dy=cos(angle);
      const reach=size*(.84+.16*cos(j*3+seed));
      const curl=.62+j*.065;
      function joint(t) {
        return [x+reach*dx*t,y+reach*(dy*t+curl*t*(1-t)-.21*t*t),z-.008+reach*(.52-.19*sin(j*7+seed))*t];
      }
      grid(3,9,(u,t)=>{
        const [px,py,pz]=joint(t),a=tau*u;
        point(px+.0015*cos(a),py+.0015*sin(a),pz+.001*sin(a),0,-3,stem,.35+.64*t);
      });
      for(let i=2;i<=9;i++) for(const sign of [-1,1]) {
        const t=i/9,[px,py,pz]=joint(t);
        const s=reach*(.178+.079*sin(PI*t)-.119*t)*sign;
        const hue=tips[(j+seed)%tips.length];
        grid(2,3,(u,v)=>{
          const wing=sin(PI*v);
          const l=wing*(u-.5)*reach*(.136-.042*t);
          const tx=v*s*dy+(.133*v*reach+l)*dx;
          const ty=(.133*v*reach+l)*dy-v*s*dx+wing*.029*reach;
          point(px+tx,py+ty,pz+reach*(v*.032+wing*.064)-abs(l)*.71,
            0,-3,hue,(.24+.44*t+.49*v)*(1-.28*abs(u-.5)));
        },true);
      }
    }
  }
  // A bracket fungus is fixed at the back and folds out like a fan.
  function shelf(x,y,side,size,seed) {
    const z=sample(x,y);
    if(z<-.044) return;
    const profile=[[0,-.25],[.57,-.19],[.93,-.092],[1,.005],[.925,.079],[.72,.179],[.37,.287],[0,.25]];
    grid(20,7,(u,v)=>{
      const a=(u-.5)*3.53, [radius,dy]=profile[Math.round(v*7)];
      const lip=radius*(1+.043*sin(7*a+seed)+.091*cos(3*a+seed));
      const dx=lip*sin(a),rise=dy+.09*dx*side*sin(seed)+.061*lip*cos(4*a+seed);
      point(x+size*(dx+.29*side*lip),y+size*rise,z-.007+size*.86*lip*cos(a),
        radius,-6-v,0xffedcb,(.27+.54*radius+.22*v+.12*dx)*(1+.11*sin(a*19)*lip));
    },true);
  }
  // Look for a visible stone lip with continuous support on both sides.
  // A void or a stone covered by the oak cannot carry a flower group.
  function terrace(side,x,y,size,seed) {
    let seat=null,score=0;
    for(let i=-4;i<=4;i++) for(let j=-5;j<=5;j++) {
      const px=x+.011*i,py=y+.012*j;
      const z=sample.ledge(px,py);
      if(z<-.032 || z>.068 || z<sample.bark(px,py) || abs(px)>w*.5-size*.52) continue;
      const fall=z-sample.ledge(px,py+.014);
      const support=max(abs(z-sample.ledge(px-.009,py)),abs(z-sample.ledge(px+.009,py)));
      const rank=min(.036,fall)-.33*support-.001*(abs(i)+abs(j));
      if(rank>score) { seat=[px,py,z]; score=rank; }
    }
    if(!seat) return;
    // Stitch fern bases to exposed slate ledges with continuous support.
    if(anchors && score>.004 && abs(seat[0])<w*.5-size*.73) {
      moss(seat[0],seat[1],size*.74,seed);
      moss(seat[0]-.48*side*size,seat[1]-.09*size,size*.42,seed+1);
    }
    bouquet(...seat,size,-side,seed);
  }
  function bouquet(px,py,z,size,direction,seed) {
    fern(px,py,size,direction,seed,z);
    const side=-direction;
    for(let j=0;j<2+seed%2;j++) {
      const dx=side*size*(.14*j-.09), height=size*(.31+.11*cos(seed+3*j));
      const depth=min((lip?.28:.079)-z,size*.24);
      const r=size*(.117+.018*sin(j*8));
      grid(5,4,(u,v)=>{
        const a=tau*u,s=.0012+r*.43*v**9;
        point(px+dx*v+s*cos(a),py+height*v,
          z-.006+(depth+.006)*v+s*sin(a),0,-3,stem,.43+.45*v);
      });
      for(let l=0;l<5;l++) grid(3,4,(u,v)=>{
        const a=tau*l/5+seed, b=1.28*(u-.5)*sin(PI*v)**.63;
        point(px+dx+r*(cos(a)*v+sin(a)*b),py+height+r*(sin(a)*v-cos(a)*b),
          z+depth+r*(.51*v*v-.27*b*b),u*2-1,-8-v,j===1?0xb78bff:anchors?0x9462e6:0xffce62,.51+.47*v);
      },true);
    }
  }
  if(anchors) {
    lip=true;
    oakMoss(anchors,w,h,point,grid);
    // Let the glade climb one of the outer root saddles. Limit
    // forward growth to the low section, below the playable glass.
    const bed=anchors.socket(.46,-.50,.16);
    if(bed && w>1.2 && h>.86) {
      fern(bed.x,bed.y,.121*k,-1,3,bed.z);
      const foot=anchors.contact(bed.x+.031*k,bed.y-.021*k);
      if(foot) bouquet(foot.x,foot.y,foot.z,.126*k,1,4);
    }
    lip=false;
    const root=anchors.socket(.365,-.44,.11);
    if(root) {
      lip=true;
      fern(root.x,root.y,.142*k,1,8,root.z);
      const flowers=anchors.contact(root.x-.025*k,root.y-.019*k);
      if(flowers) bouquet(flowers.x,flowers.y,flowers.z,.081*k,-1,9);
      lip=false;
    }
    for(let j=0;j<3;j++) {
      const base=anchors.socket(.292+.009*j,-.125+.055*j,.04);
      if(base) shelf(base.x,base.y,1,[.049,.065,.041][j]*k,8+j);
    }
    for(const side of [-1,1]) {
      const seed=side<0?5:8;
      terrace(side,side*.428*w,(side<0?.272:.33)*h,.111*k,seed);
      terrace(side,side*.423*w,(side<0?-.288:-.347)*h,.127*k,seed+2);
      terrace(side,side*.447*w,(side<0?-.068:.121)*h,.092*k,seed+5);
      // Break up the wood/stone seam at the sill. No plants enter the
      // courier's ledge or the area above the nectar lip.
      if(w>1 && h>.75) {
        const x=side*w*.404, y=-.412*h;
        moss(x,y,.082*k,seed+7);
        moss(x+side*.046*k,y+.017*k,.052*k,seed+8);
        if(side<0) terrace(side,x,y,.088*k,seed+6);
      }
      lip=true;
      const seat=anchors.contact(hx+side*.094,hy-(side<0?.038:.055));
      if(seat && seat.z>.104) {
        const size=min(side<0?.082:.061,(w/2-side*seat.x)*.8,hy-seat.y+.018);
        bouquet(seat.x,seat.y,seat.z,size,side,seed+1);
      }
      lip=false;
    }
    return;
  }
  const foot=hy-floor;
  for(const side of [-1,1]) {
    const left=side<0, seed=left?3:8;
    // Irregular patches, leaving the long folds of the central bole bare.
    for(const [x,f,s] of [[.30,.12,.114],[.233,.24,.091],[.37,.51,.076],
      [.29,.70,.101],[.413,.91,.066],[.149,.09,.074]]) {
      const y=floor+foot*(f+.048*sin(seed+31*f));
      const px=side*w*x;
      moss(px,y,s*k,seed);
      moss(px+s*.74,y+s*.27,s*k*.59,seed+1);
      moss(px-s*.62,y-s*.26,s*k*.47,seed+3);
    }
    fern(side*w*.24,floor+foot*(left?.26:.14),.164*k,side,seed);
    fern(side*w*.36,floor+foot*(left?.79:.55),.135*k,-side,seed+1);
    moss(side*r*.57,hy-.175,.069*k,seed);
    moss(side*r*.92,.29*h,.049*k,seed+8);
    // Small sprays from the upper stones, well away from the pull.
    moss(side*.392*w,.411*h,.075*k,seed+7);
    terrace(side,side*.408*w,(left?.328:.409)*h,.092*k,seed+2);
    terrace(side,side*.434*w,(left?-.32:-.37)*h,.108*k,seed);
  }
  for(const [side,x,t,s] of [[1,.73,.73,.071],[-1,1.03,.39,.043],[1,.56,.215,.038]]) {
    for(let j=0;j<3;j++) shelf(side*(x*r+.018*sin(4*j)),floor+t*foot+j*.036,
      side,(j===0?1:j===1?.71:.47)*k*s,7+j);
  }
  moss(hx*.61,hy-.129,.049,12);
}

// Narrow runs of moss follow the elbows, the saddle and the tops of
// individual toes. Seat each pad inside its own triangle on the fitted oak.
// The base closes below the bark even when it turns away from the front.
function oakMoss(anchors,w,h,point,grid) {
  const scale=min(1.18,w/1.85,h/1.3);
  const n=new Vector3(),axis=new Vector3(),down=new Vector3(),p=new Vector3();
  const rows=[
    [-.731,.157,-.549,.085,.166],[-.572,.095,-.376,.080,.099],
    [-.422,.071,-.335,.103,.018],[-.208,.321,-.020,.195,.021],
    [-.025,.19,.159,.214,.024],[.296,.307,.482,.391,-.038],
    [.492,.379,.56,.431,-.04],[.606,.271,.706,.297,.16],
    [-.535,-.433,-.417,-.562,.19],[-.272,-.391,-.184,-.465,.173],
    [.305,-.343,.472,-.458,.12],[.485,-.462,.684,-.552,.10],
    [-.622,-.529,-.741,-.586,.077],[-.636,-.406,-.499,-.481,.116],
    [-.236,-.501,-.155,-.558,.204],[.182,-.491,.236,-.574,.19],
    [.435,.407,.576,.466,-.032],[-.478,.452,-.339,.343,-.021],
  ];
  for(const [j,[x,y,tx,ty,z]] of rows.entries()) {
    const heel=anchors.socket(x,y,z),toe=anchors.socket(tx,ty,z);
    if(!heel || !toe) continue;
    const count=min(10,Math.ceil(heel.distanceTo(toe)/(.023*scale)));
    for(let i=0;i<count;i++) {
      const u=(i+.5)/count,seed=j*77+i*23.5;
      const cx=heel.x+(toe.x-heel.x)*u;
      const cy=heel.y+(toe.y-heel.y)*u+scale*(.012*sin(seed)+.008*cos(u*7+j));
      const seat=anchors.contact(cx,cy,n);
      if(!seat || n.y<-.18 || seat.z<-.19) continue;
      const radius=scale*(.021+.022*sin(PI*u)+.009*sin(seed*1.3));
      const reach=radius*1.43;
      if(seat.y-reach< -h/2 || seat.z+reach>.287) continue;
      if(Math.abs(seat.x-anchors.heart.x)<.095+reach &&
         seat.y>anchors.heart.y-.06-reach && seat.y<anchors.heart.y+.18+reach) continue;
      if(Math.abs(seat.x)<.33*w+reach && seat.y>-.42*h && seat.z+reach>.081) continue;
      axis.set(toe.x-heel.x,toe.y-heel.y,0);
      axis.addScaledVector(n,-n.dot(axis)).normalize();
      down.crossVectors(n,axis);
      // Low, ragged mats go into the wood along the outer ring.
      // Break the contour with little pairs of brighter sporophytes.
      const shade=i%3===0?0xa2a838:0x788d28;
      const height=.39+.096*sin(seed*2);
      function tuft(s,t) {
        const a=tau*s,tilt=PI*t;
        const spread=radius*sin(tilt)*(1+.17*cos(3*a+seed)+.16*sin(2*a-seed));
        p.copy(seat).addScaledVector(axis,spread*cos(a)*1.13)
          .addScaledVector(down,spread*sin(a)*.84)
          .addScaledVector(n,radius*(height*cos(tilt)-.043+.086*sin(5*a+seed)*sin(tilt)));
      }
      grid(10,4,(s,t)=>{
        tuft(s,t);
        point(p.x,p.y,p.z,s,-4-t,shade,(.7+.26*n.y+.14*sin(seed))*(1.15-.98*t));
      },true);
      for(let shoot=0;shoot<6;shoot++) {
        const a=seed+shoot*2.4;
        tuft(a/tau,.14+.09*sin(shoot*3.6));
        const span=radius*(.09+.052*sin(a*17)),x=p.x,y=p.y-.08*radius,z=p.z-.08*radius;
        grid(1,1,(u,v)=>{
          const rise=radius*(.35+.16*cos(a*11))*v;
          const offset=span*(1-2*u)*(1-.91*v)+.42*rise*cos(a);
          point(x+offset+.58*rise*n.x,y+rise*(.54+.46*n.y),z+.56*rise*n.z+sin(a)*offset,
            0,-3,0xb3b840,.22+v*(.54+.29*cos(a)));
        });
      }
    }
  }
}
