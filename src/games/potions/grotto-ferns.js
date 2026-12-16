import { Color } from 'three';
import { heartSeat } from './room-garden.js';
import { trunkRadius } from './tree-shape.js';

const {min,max,PI,sin,cos,abs}=Math, tau=2*PI;
const tips=[0x90b941,0xb7c949,0x65aa58,0x50a76c];

// Share the oak's buffers. Negative V keeps the vines seated on the
// actual bark, even under an overhang of fruiting bodies or new fronds.
export function undergrowth(w,h,space,sample,xyz,uv,index,tint) {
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
  function point(x,y,z,u,v,hex,light) {
    const limit=y<-.45*h?.242:.086;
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
  function fern(x,y,size,side,seed) {
    const z=sample(x,y);
    if(z<-.05) return;
    for(let j=0;j<4;j++) {
      const angle=side*(.18+j*.48+.2*cos(seed+j*9));
      const dx=sin(angle),dy=cos(angle);
      const reach=size*(.84+.16*cos(j*3+seed));
      const curl=.48+j*.06;
      function joint(t) {
        return [x+reach*dx*t,y+reach*(dy*t+curl*t*(1-t)-.21*t*t),z-.008+reach*(.52-.19*sin(j*7+seed))*t];
      }
      grid(3,9,(u,t)=>{
        const [px,py,pz]=joint(t),a=tau*u;
        point(px+.0015*cos(a),py+.0015*sin(a),pz+.001*sin(a),0,-3,stem,.35+.64*t);
      });
      for(let i=2;i<=9;i++) for(const sign of [-1,1]) {
        const t=i/9,[px,py,pz]=joint(t);
        const s=reach*(.246-.14*t)*sign;
        const hue=tips[(j+seed)%tips.length];
        grid(2,2,(u,v)=>{
          const l=sin(PI*v)*(u-.5)*reach*.084;
          const tx=v*(s*dy+.084*reach*dx)+l*dx;
          const ty=v*(.084*reach*dy-s*dx)+l*dy;
          point(px+tx,py+ty,pz+reach*v*.046-abs(l)*.61,0,-3,hue,.21+.39*t+.46*v);
        },true);
      }
    }
  }
  // A bracket fungus is fixed at the back and folds out like a fan.
  function shelf(x,y,side,size,seed) {
    const z=sample(x,y);
    if(z<-.044) return;
    const profile=[[0,-.21],[.74,-.15],[1,-.04],[.975,.058],[.88,.091],[.48,.26],[0,.21]];
    grid(14,6,(u,v)=>{
      const a=(u-.5)*3.53, [radius,dy]=profile[Math.round(v*6)];
      const lip=radius*(1+.056*sin(7*a+seed)+.047*cos(3*a));
      const dx=lip*sin(a),rise=dy+.082*dx*side+.043*lip*cos(5*a+seed);
      point(x+size*(dx+.24*side*lip),y+size*rise,z-.007+size*.86*lip*cos(a),
        radius,-6-v,0xffb34b,.63+.22*dx+.16*sin(a*19)*lip);
    },true);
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
    fern(side*.39*w,.427*h,.106*k,-side,seed+2);
  }
  for(const [side,x,t,s] of [[1,.73,.73,.071],[-1,1.03,.39,.043],[1,.56,.215,.038]]) {
    for(let j=0;j<3;j++) shelf(side*(x*r+.018*sin(4*j)),floor+t*foot+j*.036,
      side,(j===0?1:j===1?.71:.47)*k*s,7+j);
  }
  moss(hx*.61,hy-.129,.049,12);
}
