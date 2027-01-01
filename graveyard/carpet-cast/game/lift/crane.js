import {Group} from 'three';
import {tau} from '../geometry.js';
import {knob} from './layout.js';
import {drumRadius,sheaveRadius} from './mechanism.js';
import {V,stock,oak,heart,brass,bronze,teal,cord} from './workshop.js';

function pedestal(l,g){
  const {base:b,pivot:p,top}=l;
  function disc(low,high,r,c){
    g.bar(V(b.x,b.y+low,b.z),V(b.x,b.y+high,b.z),r,c,0,undefined,32);
  }
  disc(0,.021,.155,bronze);disc(.018,.083,.149,oak);
  disc(.029,.071,.151,teal);disc(.023,.033,.154,brass);disc(.068,.076,.154,brass);
  disc(.08,.101,.139,oak);disc(.094,.132,.099,bronze);disc(.121,.138,.101,brass);
  for(let i=0;i<14;i++){
    const a=i*tau/14;
    g.oval(b.x+.152*Math.sin(a),b.y+.051,b.z+.152*Math.cos(a),.006,.006,.006,brass,1,4,7);
  }
  const joint=top-.42;
  g.bar(V(b.x,b.y+.13,b.z),V(b.x,joint,b.z),.068,oak,.062);
  disc(joint-b.y-.035,joint-b.y,.094,bronze);
  g.bar(p.clone().setY(p.y-.096),p.clone().setY(p.y+.096),.096,heart);
  g.bar(p.clone().setY(p.y-.081),p.clone().setY(p.y+.081),.098,brass);
  g.bar(p.clone().setY(p.y-.073),p.clone().setY(p.y+.073),.099,teal);
  // Metal quadrant with a dogleg track and an inset latch at the far end.
  const at=(u,t,k)=>knob(V(),l,u,t).lerp(p,k);
  for(let i=0;i<12;i++){
    const a=at(Math.min(1,i/8),Math.max(0,(i-8)/4),.49);
    const b=at(Math.min(1,(i+1)/8),Math.max(0,(i-7)/4),.49);
    g.bar(a,b,.012,bronze,0,1,8);
    g.bar(a.lerp(p,-.062),b.lerp(p,-.062),.005,i>=8?brass:teal,0,i>=8?5:3,7);
    if(i===0||i===8||i===11)g.bar(a,p,.009,brass,0,1,8);
  }
  g.oval(...at(1,1,.46).toArray(),.018,.018,.018,brass,5);
}

function jib(l,g){
  const a=l.arm;
  g.bar(V(0,-.42,0),V(0,-.354,0),.092,teal);
  g.bar(V(0,-.411,0),V(0,-.395,0),.095,brass);
  g.bar(V(0,-.364,0),V(0,-.35,0),.094,brass);
  g.bar(V(0,-.355,0),V(0,-.135,0),.065,oak,.058);
  g.bar(V(.025,-.34,0),V(a*.39,-.119,0),.031,heart,.033);
  g.bar(V(-.036,-.19,0),V(a-.03,0,0),.038,oak,.034);
  for(const sign of [-1,1]){
    const z=sign*.041;
    g.bar(V(a-.09,-.024,z),V(a-.039,.003,z),.031,oak,.012);
    g.bar(V(-.02,-.182,z),V(.076,-.151,z),.031,heart,.021);
    for(const [x,y] of [[.002,-.173],[.028,-.311],[a-.039,0]]){
      g.bar(V(x,y,0),V(x,y,sign*.067),.019,bronze);
      g.bar(V(x,y,sign*.064),V(x,y,sign*.074),.013,brass,0,1,8);
    }
    g.bar(V(-.013,-.304,sign*.054),V(-.114,-.28,sign*.054),.029,heart,.011);
  }
  // Line leaves the outside of the barrel, passes the brass fairlead,
  // runs above the timber and wraps over the grooved sheave.
  g.bar(V(-.105,-.13,-.046),V(-.105,-.13,.046),.025,brass);
  g.bar(V(-.105,-.13,.026),V(.005,-.19,.026),.012,bronze);
  g.bar(V(-.114-drumRadius,-.28,0),V(-.129,-.12,0),.006,cord);
  g.bar(V(-.129,-.12,0),V(-.108,-.104,0),.006,cord);
  g.bar(V(-.108,-.104,0),V(a-.039,.041,0),.006,cord);
  g.patch(9,8,(u,v)=>{
    const b=(1-u)*1.61,r=.041+.0056*Math.cos(tau*v);
    return [a-.039+r*Math.cos(b),r*Math.sin(b),.0056*Math.sin(tau*v),cord,.065*u,v,2];
  });
}

function wheel(g,r,w,drum){
  g.bar(V(0,0,-w),V(0,0,w),r-.005,heart,0,0,22);
  for(const side of [-1,1]){
    const z=side*w;
    g.bar(V(0,0,z),V(0,0,z+side*.011),r+.009,bronze,0,1,24);
    g.bar(V(0,0,z+side*.009),V(0,0,z+side*.014),r+.005,brass,0,1,24);
    g.bar(V(0,0,z+side*.013),V(0,0,z+side*.017),r-.002,heart);
    for(let i=0;i<5;i++){
      const a=tau*i/5;
      g.oval(.7*r*Math.cos(a),.7*r*Math.sin(a),z+side*.018,.004,.004,.003,brass,1,3,6);
    }
  }
  if(drum)g.patch(168,7,(u,v)=>{
    const a=tau*u*8,d=r+.005*Math.cos(v*tau);
    return [d*Math.cos(a),d*Math.sin(a),(2*u-1)*w+.005*Math.sin(v*tau),cord,2.47*u,v,2];
  });
}

export function crane(root,l,mat){
  const g=stock(),j=stock(),d=stock(),pul=stock(),lever=stock(),hook=stock();
  pedestal(l,g);g.mesh(root,mat,'Oak pedestal and ratchet');
  const turret=new Group();
  turret.position.copy(l.base).y=l.top;root.add(turret);
  jib(l,j);j.mesh(turret,mat,'Swivelling derrick');
  wheel(d,drumRadius,.041,true);wheel(pul,sheaveRadius,.009,false);
  const drum=d.mesh(turret,mat,'Rope drum'),sheave=pul.mesh(turret,mat,'Head block');
  drum.position.set(-.114,-.28,0);sheave.position.set(l.arm-.039,0,0);
  const along=(a,b,r,c,k)=>lever.bar(V(0,0,a),V(0,0,b),r,c,0,k,20);
  along(0,.137,.036,bronze);along(.118,.149,.031,brass);
  along(.137,.269,.015,oak);along(.225,.27,.02,brass);
  along(.257,.383,.031,teal,4);
  along(.255,.267,.033,brass);along(.371,.386,.033,brass);
  along(.382,.391,.024,heart);along(.389,.395,.014,brass);
  const stick=lever.mesh(root,mat,'Turquoise grip');
  stick.position.copy(l.pivot);
  hook.bar(V(0,.034,0),V(0,.07,0),.013,bronze);
  hook.bar(V(0,.057,0),V(0,.066,0),.016,brass);
  for(let ring=0;ring<2;ring++)hook.patch(20,8,(u,v)=>{
    const a=tau*u*(ring?1:.85),r=.023+.006*Math.sin(tau*v),b=.006*Math.cos(tau*v);
    return ring?[b,r*Math.cos(a),r*Math.sin(a),brass,u,v,1]:
      [r*Math.cos(a),.032+r*Math.sin(a),b,brass,u,v,1];
  });
  const clevis=hook.mesh(root,mat,'Hook and swivel');
  const forward=V(0,0,1),dir=V();
  return (s,rope)=>{
    turret.rotation.y=(l.side*(l.close?-1:1)>0?Math.PI:0)+s.angle;
    drum.rotation.z=s.drum;sheave.rotation.z=s.pulley;
    stick.quaternion.setFromUnitVectors(forward,knob(dir,l,s.lift,s.turn).sub(l.pivot).normalize());
    clevis.position.copy(s.net).y+=l.sling;
    rope(0,dir.copy(s.net).setY(l.top),clevis.position,.0057);
    mat.uniforms.invite.value=s.tracked?.37:s.near*.66+.15*(1+Math.sin(s.time*3));
    mat.uniforms.gate.value=s.phase==='raised'||s.phase==='swinging'?.6+.44*Math.cos(s.time*7):0;
    mat.uniforms.wet.value=s.wet;
  };
}
