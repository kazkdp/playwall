import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { clamp, far, near } from './layout.js';
import { instances, wet } from './optics.js';

// A few small birds on the railings. A big smash sends them off over the
// trees, and once it is quiet they come back one by one. When nothing has
// broken for a while, butterflies visit the flower beds.
const calm={birds:9,butterflies:7};
const ease=t=>t*t*(3-2*t), up=new T.Vector3(0,1,0);

function part(geometry,color,wing=null){
  const g=geometry.index?geometry.toNonIndexed():geometry, n=g.attributes.position.count, c=new T.Color(color);
  g.deleteAttribute('uv');
  g.setAttribute('uv',new T.Float32BufferAttribute(new Float32Array(2*n),2));
  g.setAttribute('color',new T.Float32BufferAttribute(Array.from({length:n},()=>[c.r,c.g,c.b]).flat(),3));
  // How far a point sits out along the wing. Zero for the body.
  g.setAttribute('wing',new T.Float32BufferAttribute(Array.from({length:n},(_,i)=>wing?wing(g.attributes.position.getX(i)):0),1));
  return g;
}
const ball=(x,y,z,a,b,c)=>new T.IcosahedronGeometry(1,2).scale(a,b,c).translate(x,y,z);
function leaf(points){
  const g=new T.ShapeGeometry(new T.Shape(points.map(p=>new T.Vector2(...p))),4);
  // Drawn lying flat, nose toward +Z.
  return g.rotateX(Math.PI/2);
}
function merge(parts){const g=mergeGeometries(parts);for(const p of parts)p.dispose();return g;}
// Metres. Nose toward +Z, feet at zero.
function bird(){
  const parts=[part(ball(0,.043,0,.031,.034,.046),0x7f9fb8),part(ball(0,.036,.012,.0275,.029,.04),0xf2dcc0),
    part(ball(0,.079,.033,.0245,.024,.0245),0x6d8fab),part(ball(0,.058,.036,.019,.017,.018),0xe99a62),
    part(new T.ConeGeometry(.006,.018,6).rotateX(Math.PI/2).translate(0,.077,.064),0x5a4a3c),
    part(new T.BoxGeometry(.022,.005,.055).rotateX(.25).translate(0,.043,-.063),0x5f7f9a)];
  for(const s of [-1,1]){
    parts.push(part(ball(s*.0165,.084,.049,.0042,.0042,.0042),0x201a18));
    parts.push(part(leaf([[0,.03],[s*.05,.022],[s*.086,-.012],[s*.05,-.034],[0,-.034]]).translate(s*.024,.056,0),0x5f7f9a,x=>x-s*.024));
    parts.push(part(new T.CylinderGeometry(.0016,.0016,.014,4).translate(s*.01,.006,.004),0x8a6a4e));
  }
  return merge(parts);
}
function butterfly(){
  const parts=[part(ball(0,0,0,.0035,.0035,.016),0x4a3a30)];
  // Dark rims with a bright wing on either side of them.
  for(const s of [-1,1])for(const [shape,color,h] of [-1,1].flatMap(o=>[
    [[[0,.012],[s*.03,.03],[s*.042,.014],[s*.026,-.003],[0,0]],0x7a4a2c,0],[[[0,0],[s*.028,-.004],[s*.025,-.026],[s*.008,-.025]],0x7a4a2c,0],
    [[[0,.01],[s*.028,.025],[s*.036,.014],[s*.023,0],[0,.001]],0xffc43a,.0008*o],[[[0,-.002],[s*.023,-.006],[s*.021,-.021],[s*.008,-.021]],0xffdc6e,.0008*o]]))
    parts.push(part(leaf(shape).translate(0,h,0),color,x=>x||s*1e-5));
  return merge(parts);
}
// `data.x` is how far the wings are lifted, in radians.
const flap=`tint=color*instanceColor;
  if(wing!=0.){
    float w=abs(wing), root=p.x-wing;
    p.x=root+sign(wing)*w*cos(data.x);p.y+=w*sin(data.x);
    localNormal=vec3(-sign(wing)*sin(data.x),cos(data.x),0.);
  }`;
const feather='c=tint*(.6+.5*max(light,0.));';

export function wildlife(court,s,beds){
  const {L}=s, look=()=>wet(flap,feather,1,true,true,'attribute vec3 color;attribute float wing;');
  const rail=[[1,.95],[1,1.24],[1,2.5],[-1,1.9],[-1,2.15]];
  const flock=instances(court,bird(),look(),rail.length,'Birds'), visitors=instances(court,butterfly(),look(),2,'Butterflies');
  // The flight is tipped, the animals are not.
  const level=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),-L.angle), q=new T.Quaternion(), turn=new T.Quaternion();
  const p=new T.Vector3(), before=new T.Vector3(), ahead=new T.Vector3();
  const random=Math.random;
  const birds=rail.map(([side,d],i)=>({side,home:beds.rail(side,d),face:side*-1.1+(i%2?.7:-.4),aim:0,state:'perch',t:0,wait:0,
    out:new T.Vector3(side*(2.5+i),3.4+.4*i,-far-5),bend:new T.Vector3()}));
  const flutter=[0,1].map(i=>({at:new T.Vector3(),from:new T.Vector3(),to:new T.Vector3(),state:'away',t:0,wait:2+5*i,span:1,face:0}));
  let clock=0, bangs=s.bangs||0, breaks=s.stats.breaks, noisy=-99, broken=-99;
  const curve=(b,k,o)=>o.copy(b.home).lerp(b.out,k*k).addScaledVector(b.bend,4*k*(1-k));
  function pose(face,bank=0){return q.copy(level).multiply(turn.setFromAxisAngle(up,face)).multiply(turn.setFromAxisAngle(ahead.set(0,0,1),bank));}
  return dt=>{
    clock+=dt;
    if(s.stats.breaks!==breaks){breaks=s.stats.breaks;broken=clock;}
    if((s.bangs||0)!==bangs){
      bangs=s.bangs;noisy=clock;
      for(const b of birds)if(b.state==='perch'||b.state==='back'&&b.t<.5){b.state='alarm';b.wait=.05+.3*random();}
    }
    flock.m.count=visitors.m.count=0;
    birds.forEach((b,i)=>{
      b.wait-=dt;
      if(b.state==='away'){
        if(clock-noisy<calm.birds+2.3*i)return;
        b.state='back';b.t=1;
      }
      if(b.state==='perch'||b.state==='alarm'){
        // Now and then a small hop and a look the other way.
        if(b.state==='alarm'&&b.wait<=0){b.state='off';b.t=0;b.bend.set(b.side*(.2+.5*random()),.5+.5*random(),0);}
        else if(b.state==='perch'&&b.wait<=0){b.wait=1.2+4*random();b.aim=(random()-.5)*1.5;b.hop=clock;}
        b.turned=(b.turned??0)+(b.aim-(b.turned??0))*Math.min(1,dt*14);
        const hop=clamp((clock-(b.hop??-9))/.16);
        p.copy(b.home);p.y+=.022*Math.sin(Math.PI*hop);
        flock.put(p,pose(b.face+b.turned),1,1,1,0xffffff,b.state==='alarm'?-.7:-1.42);
        return;
      }
      const leaving=b.state==='off';
      b.t+=leaving?dt/2.3:-dt/3.4;
      if(b.t>=1){b.state='away';return;}
      if(b.t<=0){b.state='perch';b.wait=.6;b.turned=b.aim=0;}
      const k=leaving?b.t:ease(clamp(b.t));
      curve(b,k,p);curve(b,Math.min(1,k+.02),ahead);curve(b,Math.max(0,k-.02),before);ahead.sub(before);
      const face=Math.atan2(ahead.x,ahead.z)+(leaving?0:Math.PI), settle=clamp(k/.06);
      flock.put(p,pose(b.face+(((face-b.face+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI)*settle),1,1,1,0xffffff,
        leaving||b.t<.35?.15+.95*Math.sin(clock*46+i):.25+.2*Math.sin(clock*9+i));
    });
    flutter.forEach((b,i)=>{
      b.wait-=dt;
      const quiet=clock-broken>calm.butterflies;
      const fly=to=>{b.from.copy(b.at);b.to.copy(to);b.span=Math.max(.9,b.from.distanceTo(to)/.55);b.t=0;b.state='fly';};
      if(b.state==='away'){
        if(!quiet||b.wait>0)return;
        b.at.set(2.6,1.3,-near-.5);b.leaving=false;fly(beds.flower(random,i));
      }
      if(b.leaving===false&&!quiet&&b.state!=='away'){b.leaving=true;fly(p.set(2.8,1.5,-near));}
      if(b.state==='sit'&&b.wait<=0)fly(beds.flower(random,i));
      if(b.state==='fly'){
        b.t+=dt/b.span;
        const k=ease(clamp(b.t)), wide=Math.sin(Math.PI*k);
        before.copy(b.at);b.at.lerpVectors(b.from,b.to,k);
        b.at.y+=wide*(.16+.05*Math.sin(clock*7.3+i))+.022*wide*Math.sin(clock*19);b.at.x+=.07*wide*Math.sin(clock*4.1+2*i);
        before.sub(b.at);if(before.lengthSq()>1e-8){const f=Math.atan2(-before.x,-before.z);b.face+=(((f-b.face+Math.PI)%(2*Math.PI)+2*Math.PI)%(2*Math.PI)-Math.PI)*Math.min(1,dt*5);}
        if(b.t>=1){if(b.leaving){b.state='away';b.wait=3+4*random();return;}b.state='sit';b.wait=2.5+4*random();b.at.copy(b.to);}
      }
      const lift=b.state==='sit'?.75+.6*Math.sin(clock*2.2+i):.35+.95*Math.sin(clock*27+i);
      visitors.put(b.at,pose(b.face),1.6,1.6,1.6,i?0xffd9e6:0xffffff,lift);
    });
    flock.finish();visitors.finish();
  };
}
