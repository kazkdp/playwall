// One stationary, ridged trunk. The shelf envelope, liquid rim, jewel
// sockets and crown meet in wall coordinates irrespective of floor height.
import { CatmullRomCurve3, Vector3 } from 'three';
import { BACK_Z, TIER_DROP } from './layout.js';
import { heartSeat } from './room-garden.js';
import { boughY, trunkRadius } from './tree-shape.js';

const {min,max,cos,sin,PI}=Math, tau=2*PI;
function ease(t) {
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

export function growOak(w,h,space,xyz,uv,index,tint) {
  const r=trunkRadius(w), floor=space?.floorY??-1.4;
  const [cx,cy,cz]=heartSeat(w,h);
  const top=.47*h;
  // At the lowest legal eye height the back bottle centre is two
  // drops + 40 mm above the sill. Reserve the glass and a join margin.
  const glassBottom=-h/2+2*TIER_DROP+.04-.114;
  const frontLimit=y=>BACK_Z-.044+.164*ease((glassBottom-y-.085)/.20);
  function point(x,y,z,u,v,k) {
    xyz.push(x,max(floor,y),z);
    uv.push(u,v);
    tint.push(k,.93*k,.84*k);
  }
  function surface(cols,rows,write) {
    const base=xyz.length/3;
    for(let j=0;j<=rows;j++) for(let i=0;i<=cols;i++) {
      write(i/cols,j/rows);
      if(!i || !j) continue;
      const n=base+j*(cols+1)+i;
      index.push(n-cols-2,n-cols-1,n,n-cols-2,n,n-1);
    }
  }
  // The rear half rounds away into the opening. Below the sill the root
  // flare turns out into the room instead of ending at the wall's bottom.
  surface(64,50,(u,t)=>{
    const y=floor+t*(top-floor);
    const rise=y-floor;
    const foot=Math.exp(-rise*5.7);
    const shoulder=ease((y/h-.16)*3.6);
    const spread=ease((-y-h*.34)/.26);
    const twist=.32*sin(7*t+.58)+.64*t;
    const a=tau*(u-.5)+twist;
    const flute=.55*cos(7*a-3*twist)+.32*cos(11*a+2*twist)+.13*cos(19*a);
    const radius=(.75+.78*foot+.23*shoulder+.058*sin(16*t))*(1+.139*flute);
    const x=r*(sin(a)*radius+.081*sin(9*t+.44)-.046);
    const front=.049+.064*spread+.074*foot-.070*shoulder;
    const z=front-(1-cos(a))*(.129-.069*spread)+.012*flute;
    const light=(.56+.30*cos(a)-.13*sin(a)+.24*flute)*(.38+.62*ease(rise/.16));
    const split=.127*h*shoulder*ease(1-Math.abs(x)/(.69*r));
    point(x,y-split,min(z,frontLimit(y)),1.27*rise+.039*sin(a*3),2*u+.11*sin(a+twist),light);
  });

  // Tapering buttresses, including a pair which peel around the basin.
  const p=new Vector3();
  function root(knots,size,id) {
    const path=new CatmullRomCurve3(knots.map(k=>new Vector3(...k)));
    const rolls=26, frames=path.computeFrenetFrames(rolls,false);
    const length=path.getLength();
    surface(12,rolls,(u,t)=>{
      const j=Math.round(t*rolls), a=tau*u;
      const groove=.11*cos(4*a+4*t+id)+.08*cos(7*a-5*t);
      const radius=size*(.29+.71*sin(PI*t)**.6)*(1+groove)*(.99-.46*t);
      path.getPointAt(t,p);
      p.addScaledVector(frames.normals[j],radius*cos(a)).addScaledVector(frames.binormals[j],radius*sin(a));
      const k=(.73+.24*sin(a)+groove)*(.45+.55*ease((p.y-floor)/.09));
      point(p.x,p.y,min(frontLimit(p.y),p.z),length*t*1.7+id,u,k);
    });
  }
  for(let j=0;j<7;j++) {
    const f=(j-3)/3, a=f*1.37;
    const land=f*min(.43*w,.68);
    const z=.039+.14*cos(a);
    root([[r*f*.53,-.083*h,0],[r*f*.74,-h*.33,.032],
      [r*f*.8+.041*sin(j*1.8),cy-.12,.079+.021*cos(a)],
      [r*f*1.04+.023*sin(8*j),floor+.22,z*.66],
      [land*.83,floor+.062,z],[land,floor-.024,z+.047]],r*(.245+.074*cos(2*j)),j);
  }
  for(const side of [-1,1]) {
    // Two different sections of exposed root run down and over the talus.
    const mid=(cy+floor)*.5;
    root([[side*r*.25,cy+.06,-.02],[side*r*.7,cy-.14,.052],
      [side*w*.20,mid+.084,.119],[side*w*(side<0?.27:.306),mid-.098,.157],
      [side*w*.337,floor+.094,.172],[side*w*.388,floor-.029,.135]],.084,side+13);
    root([[r*-.37,-.064*h,-.042],[cx*.68+side*.061,cy+.136,.032],
      [cx+side*.096,cy+.014,cz-.079],[cx+side*.093,cy-.067,cz-.018],
      [cx*.86+side*.034,cy-.19,.109],[cx*.67,cy-.24,.026]],.055,9+side);
  }
  // The neck flares out of the left buttress. The two innermost rings
  // overlap the 78 x 60 mm elliptical liquid seal even at grazing angles.
  const profile=[[.38,-.21,-.142],[.82,-.119,-.054],[1.31,-.064,-.018],
    [1.37,-.021,-.004],[1.22,.004,0],[1.03,.003,0],[.93,-.024,0],[.78,-.058,0],[0,-.078,0]];
  surface(48,profile.length-1,(u,t)=>{
    const a=u*tau, [radius,y,offset]=profile[Math.round(t*(profile.length-1))];
    const outer=1-ease((t-.44)/.24);
    const flute=.064*cos(7*a+2*t)+.042*sin(3*a);
    const shape=radius*(1+outer*flute);
    const curl=(.044*max(0,-sin(a))**2+.008*cos(3*a))*outer;
    point(cx+.078*shape*cos(a)-offset*.56,cy+y+curl,cz+.060*shape*sin(a)+offset,
      t*.48,2*u,.62+.23*cos(a)+flute);
  });
  // Low curved branch for the six hanging crystals.
  surface(10,30,(u,t)=>{
    const x=r*(2*t-1)*1.1, a=tau*u;
    point(x,boughY(x,w,h)+.016*cos(a),.065+.016*sin(a),t*w*.71,u,.69+.17*sin(a));
  });
}
