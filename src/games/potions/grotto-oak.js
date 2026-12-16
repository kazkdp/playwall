// One stationary, ridged trunk. The shelf envelope, liquid rim, jewel
// sockets and crown meet in wall coordinates irrespective of floor height.
import { CatmullRomCurve3, Vector3 } from 'three';
import { rackFit, wallFit } from './wall-fit.js';
import { boughY } from './tree-shape.js';

const {min,max,cos,sin,PI}=Math, tau=2*PI;
function ease(t) {
  t=min(1,max(0,t));
  return t*t*(3-2*t);
}

export function growOak(w,h,space,xyz,uv,index,tint) {
  const {radius:r,sill:floor,heart:[cx,cy,cz]}=wallFit(w,h);
  const top=.47*h;
  const {lowest,back}=rackFit(w,h);
  // Reserve the back glass on the lowest possible rack. A socket very
  // near the sill has a shorter return, but the lip always stays 1:1.
  const glassBottom=lowest-.114;
  const frontLimit=y=>min(.245,back-.044+.164*ease((glassBottom-y-.065)/.15));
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
  // The broad lobes twist with the bole. A point at fixed u follows
  // one strip of cambium from the foot to the crotch of the tree.
  const span=top-floor;
  const axis=t=>r*(.095*sin(8.4*t+.36)+.052*sin(15*t+.1)-.035);
  surface(76,58,(u,t)=>{
    const y=floor+t*span, rise=y-floor;
    const foot=Math.exp(-rise*6.3/h);
    const fork=ease((y/h-.12)*3.6);
    const twist=.38*sin(7*t+.58)+.18*sin(13*t+1.8)+.52*t;
    const a=tau*(u-.5)+twist;
    const seam=7*a-4*twist+.74*sin(3*a+rise*5);
    const flute=.53*cos(seam)+.33*cos(11*a+2*twist)+.14*cos(19*a-5*t);
    const grain=sin(17*a+4*twist+2*sin(seam));
    const ridge=.043*grain+.128*flute;
    const waist=.75+.75*foot+.28*fork+.042*sin(18*t);
    const buttress=foot*max(0,cos(6*a+2.3))**3;
    const radius=waist*(1+ridge)+.28*buttress;
    const x=r*(sin(a)*radius)+axis(t);
    const spread=ease((-y-h*.24)/.36);
    const front=.046+.049*spread+.073*foot-.077*fork;
    const z=front-(1-cos(a))*(.137-.052*spread)+ridge*.103+.045*buttress;
    const light=(.79+.14*cos(a)+.18*flute+.09*grain)*(.34+.66*ease(rise/min(.145,.19*h)));
    const split=.147*h*fork*ease(1-Math.abs(x-.04*r)/(.7*r));
    point(x,y-split,min(z,frontLimit(y)),rise*.89+.031*cos(3*a),1+2*u+.03*sin(seam)+.073*twist,light);
  });

  // Wide shoulders at the trunk, narrow toes at the rock. Carry the
  // normal around each bend to avoid flipping the longitudinal grain.
  const p=new Vector3();
  function root(knots,size,id) {
    const path=new CatmullRomCurve3(knots.map(k=>new Vector3(...k)));
    const rolls=26, frames=path.computeFrenetFrames(rolls,false);
    const length=path.getLength();
    surface(14,rolls,(u,t)=>{
      const j=Math.round(t*rolls),a=tau*u+.75*sin(t*4+id);
      const groove=.135*cos(4*a+4*t+id)+.063*cos(7*a-5*t);
      const flare=.28+.88*ease(t*4);
      const radius=min(size,(cy-floor)*.37)*flare*(1+groove)*(1-.29*t-.70*t**3);
      path.getPointAt(t,p);
      p.addScaledVector(frames.normals[j],radius*cos(a)).addScaledVector(frames.binormals[j],radius*sin(a));
      const k=(.79+groove)*(.46+.54*ease((p.y-floor)/.075));
      point(p.x,p.y,min(frontLimit(p.y),p.z),length*t*.97+id*.148,1+u+.04*sin(4*t+id),k);
    });
  }
  const base=cy-floor;
  const toe=.391*w;
  const yAt=t=>floor+t*base;
  const weld=min(1,base/.29);
  const at=(x,t,z)=>[x*r,yAt(t),z];
  // Instead of a ring of evenly spaced roots, two opposing sweeps
  // unwrap below the heart. The smaller toes fork off those sweeps.
  root([[.11*r,-.15*h,-.069],at(.26,1,.004),at(.60,.74,.051),
    at(.83,.44,.08),at(1.07,.26,.092),[toe*.83,yAt(.155),.141],
    [toe,yAt(.11),.109],[toe*1.08,yAt(.05),.032]],r*.39,5);
  root([at(.69,.60,.014),at(.8,.38,.064),at(.74,.21,.165),
    at(.93,.10,.19),[toe*.84,floor+.024,.172],[toe*.92,floor-.022,.123]],r*.202,7);
  root([[cx*.24,cy+.094,-.043],[cx*.63,cy-.038,.027],at(-.63,.71,.052),
    at(-.78,.51,.063),at(-.85,.29,.117),[-toe*.77,yAt(.15),.141],
    [-toe*.96,floor+.04,.117],[-toe,floor-.026,.039]],r*.398,3);
  root([at(-.63,.67,.018),at(-.83,.46,.067),at(-1.1,.37,.087),
    [-toe*.84,yAt(.34),.123],[-toe*.94,yAt(.25),.04]],r*.174,9);
  root([[r*.35,-.16*h,-.05],at(.23,.88,.038),at(.29,.61,.052),
    at(.03,.37,.113),at(-.12,.21,.154),at(-.38,.065,.193),at(-.64,-.02,.201)],r*.278,1);
  root([at(.16,.45,.054),at(.07,.22,.121),at(.26,.08,.20),at(.57,-.03,.214)],r*.174,12);

  // The basin is a scoop in a fork, with two raised shoulders at the
  // back. Its low front lip exposes the surface to a seated player.
  for(const side of [-1,1]) {
    root([[r*-.37,-.064*h,-.042],[cx*.68+side*.061,cy+.136,.019],
      [cx+side*.096,cy+.014,cz-.085],[cx+side*.093,cy-.061,cz-.019],
      [cx*.76+side*.043,cy-.18*weld,.125],[cx*.56,cy-.26*weld,.036]],.058,9+side);
  }
  // radius, vertical offset, depth of weld, freedom to curl.
  // Keep the last three rings inside the 78 x 60 mm liquid seal.
  const profile=[[.34,-.245,-.161,1],[1.05,-.149,-.071,1],[1.44,-.091,-.048,1],
    [1.52,-.053,-.023,1],[1.46,-.024,-.009,.91],[1.31,-.005,-.002,.73],
    [1.21,.003,0,.54],[1.105,.006,0,.32],[1.035,.002,0,.14],
    [.981,-.008,0,0],[.902,-.025,0,0],[.76,-.058,0,0],[0,-.082,0,0]];
  surface(56,profile.length-1,(u,t)=>{
    const a=u*tau,[radius,y,offset,k]=profile[Math.round(t*(profile.length-1))];
    const flute=.069*cos(7*a+3*t)+.042*sin(3*a)+.026*cos(15*a-t);
    const shape=radius*(1+k*flute);
    const back=max(0,-sin(a));
    const curl=k*(.094*back**2+.016*cos(3*a+.54)-.018*max(0,sin(a))+.052*flute);
    const x=cx+.078*shape*cos(a)-offset*.73;
    const drop=y<-.058 ? -.058+(y+.058)*min(1,(base-.065)/.187) : y;
    point(x,cy+drop+curl,cz+.060*shape*sin(a)+offset-.054*back*k,
      t*.41+.006*sin(3*a),1+u,.75+.16*cos(a)+flute);
  });
  // Low curved branch for the six hanging crystals.
  surface(10,30,(u,t)=>{
    const x=r*(2*t-1)*1.1, a=tau*u;
    point(x,boughY(x,w,h)+.016*cos(a),.065+.016*sin(a),t*w*.71,u,.69+.17*sin(a));
  });
}
