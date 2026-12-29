import { BoxGeometry, CylinderGeometry, ExtrudeGeometry, Group, InstancedMesh, Object3D, Shape, TorusGeometry } from 'three';
import { pine, random } from './landscape.js';
import { GOLD, IVORY, PI, RED, paint } from './paint.js';
import { DEPTH, PATCHES, section, smooth } from './route.js';

const TILE=0xc65639, STONE=0x72536a, BRASS=0xffbf49;
const sides=[-1,1];

// Keep the central view open over the gorge. The two cables hang from
// pairs of red towers. The launch before the bridge has no overhead bar.
function suspension(road) {
  const p=paint(), n=6;
  for(const side of sides) {
    const x=.473*side;
    p.box(0x75394b,x,-.06,-.5,.085,.116,1);
    p.box(0xffb355,x,-.022,-.5,.09,.022,1);
    p.box(TILE,x,.124,0,.063,.75,.069);
    p.box(0xffdf9e,x,.432,0,.067,.025,.073);
    p.box(0x6f3246,x,.497,0,.084,.031,.077);
    p.ball(IVORY,x,.53,0,.022,.026,.021,7,false);
    const height=i=>.126+.34*(i*2/n-1)**2;
    for(let i=0;i<n;i++) {
      const h=height(i), dy=height(i+1)-h;
      p.add(new BoxGeometry(.021,.021,Math.hypot(1/n,dy)).rotateX(Math.atan2(dy,1/n)),
        TILE,x,h+dy*.5,-(i+.5)/n);
      if(i) p.drum(0xf19a62,x,h/2,-i/n,.006,h,0,.006,5);
    }
  }
  const span=p.mesh();
  const end=paint();
  for(const side of sides) {
    end.box(TILE,.473*side,.178,0,.066,.584,.078);
    end.box(BRASS,.473*side,.467,0,.085,.035,.091);
  }
  return crossing(road,span,end.mesh(),PATCHES.bridge,6);
}

// Consecutive modules share a boundary, with no plaques or lines lying on
// the shell. The roof stays well above a jumping car at the outer lanes.
function tunnel(road) {
  const p=paint(), shape=new Shape();
  shape.moveTo(-.505,-.14);
  shape.lineTo(-.505,.302);
  shape.absellipse(0,.302,.505,.26,PI,0,true);
  shape.lineTo(.505,-.14);
  shape.lineTo(.925,-.14);
  shape.lineTo(.925,.486);
  shape.lineTo(.53,.667);
  shape.lineTo(.19,.75);
  shape.lineTo(-.37,.714);
  shape.lineTo(-.811,.584);
  shape.lineTo(-.95,-.14);
  shape.closePath();
  p.add(new ExtrudeGeometry(shape,{depth:1,bevelEnabled:false,curveSegments:10}),0x463251,0,0,-1);
  for(const side of sides) {
    const x=side*.491;
    p.box(STONE,x,.127,0,.07,.356,.09);
    p.box(0xcc896b,x,.272,0,.09,.052,.106);
    p.box(0xf58c38,x,.186,.051,.054,.108,.042,0,false);
    p.box(0xffef9d,x,.186,.075,.035,.086,.012,0,false);
    p.box(0xffb64a,x,.061,-.5,.021,.017,.92,0,false);
  }
  for(let i=0;i<15;i++) {
    const a=(i+.5)*PI/15;
    p.box(i===7?0xffbb70:i%2?0x93636b:0xaf7470,.495*Math.cos(a),.302+.26*Math.sin(a),0,
      i===7?.151:.097,.21*Math.hypot(.495*Math.sin(a),.26*Math.cos(a)),.104,
      Math.atan2(.495*Math.sin(a),.26*Math.cos(a)));
  }
  const gate=paint();
  for(const side of sides) {
    gate.drum(0x716077,.796*side,.081,.051,.31,.674,0,.17,7);
    pine(gate,.819*side,.381,.051,.321,0x417865);
  }
  return crossing(road,p.mesh(),gate.mesh(),PATCHES.tunnel,5);
}

function crossing(road,span,cap,[start,end],count) {
  const parts=[];
  for(let i=0;i<=count;i++) {
    const mesh=i===count?cap:span.clone();
    mesh.userData.span=true;
    mesh.frustumCulled=false;
    road.add(mesh);
    parts.push(mesh);
  }
  return ({d,scale})=>{
    const length=(end-start)*scale/count;
    for(let i=0;i<=count;i++) {
      const mesh=parts[i], depth=DEPTH+(start-d)*scale+i*length;
      mesh.visible=depth<6.54 && depth+(i<count?length:0)>-.1;
      if(!mesh.visible) continue;
      mesh.position.z=-depth;
      mesh.scale.z=length;
    }
  };
}

function viaduct(road) {
  const p=paint();
  for (const side of sides) {
    for(let j=0;j<4;j++) {
      const x=side*(.669+1.26*j);
      p.box(STONE,x,-.122,0,.266,1.137,.293);
      p.box(0xd38970,x,.298,0,.315,.066,.336);
      p.box(0xa85d52,x,.07,0,.302,.153,.309);
      p.box(0xffdf91,x,.262,.173,.091,.056,.029,0,false);
    }
  }
  for(let j=-3;j<=3;j++) {
    p.add(new TorusGeometry(.587,.066,6,24,PI).scale(1,.278,2.6),
      0xb37264,1.26*j,.293,0);
  }
  p.box(0x874758,0,.476,0,8.1,.102,.324);
  p.box(0xffb776,0,.52,0,8.16,.024,.341);
  p.box(0x463353,0,.539,0,8.16,.018,.167);
  const bridge=p.mesh(road), loco=paint();
  for(let i=0;i<4;i++) {
    const x=-i*.414, colour=[RED,0x247f86,0xff852f,0x287584][i];
    loco.box(0x2a2343,x,.044,0,.413,.031,.149);
    if(i===0) {
      loco.add(new CylinderGeometry(.068,.068,.267,12).rotateZ(PI/2),0xb52e35,.056,.113,0);
      loco.drum(0x372642,.13,.192,0,.032,.083,0,.05,8);
      loco.drum(GOLD,.13,.235,0,.052,.019,0,.052,8);
      loco.box(RED,-.122,.131,0,.149,.161,.153);
      loco.box(0xffdd8c,-.122,.152,.078,.085,.075,.008,0,false);
      loco.box(0x202444,-.122,.225,0,.186,.03,.19);
      loco.ball(IVORY,.193,.122,0,.026);
    } else {
      loco.box(colour,x,.122,0,.375,.152,.15);
      loco.box(0x3f294a,x,.199,0,.387,.036,.176);
      for(let j=-2;j<=2;j++) loco.box(0xffdf92,x+j*.066,.131,.077,.048,.059,.009,0,false);
    }
    for(let k=-1;k<=1;k++) {
      loco.drum(0x33203c,x+k*.134,.037,.065,.04,.035,PI/2,.04,10);
      loco.drum(BRASS,x+k*.134,.037,.085,.023,.011,PI/2,.023,8);
    }
  }
  const engine=loco.mesh(road), cloud=paint();
  for(let i=0;i<8;i++) {
    const r=.026+i*.008;
    cloud.ball(0xffdbbf,.123-i*.106,.278+.111*Math.sqrt(i),0,r,r*.81,r,7);
  }
  const steam=cloud.mesh(road);
  return ({d,scale},t)=>{
    const depth=DEPTH+(PATCHES.railway[1]-d)*scale;
    bridge.visible=engine.visible=steam.visible=depth>.18 && depth<6.85;
    if(!bridge.visible) return;
    bridge.position.z=-depth;
    bridge.position.y=-1.55*smooth(5.4,6.85,depth);
    engine.position.set(2.17-depth*.533,.548+bridge.position.y+.005*Math.sin(17*t),-depth);
    steam.position.copy(engine.position);
    steam.scale.set(1+.08*Math.sin(t*4),1+.094*Math.cos(t*5),1);
  };
}

function waterfall(world) {
  const group=new Group(), p=paint(), next=random(742);
  world.add(group);
  for(let j=0;j<8;j++) {
    const x=(j-3)*.102, y=.24+.074*Math.sin(j*3);
    p.drum(0x705571,x,y-.494,-.141,.188,.978,0,.138,6);
    p.drum(0x589862,x,y,-.141,.143,.043,0,.126,6);
    if(j<2 || j>5) pine(p,x,y,-.137,.14+.24*next(),0x1e6761);
  }
  for(let i=0;i<12;i++) {
    const x=(i-5)*.034, y=.179+.021*Math.cos(i*3.7);
    p.box([0x99ecee,0x53cddd,0x4ba9cd][i%3],x,y-.389,.095,.034,.79,.13,0,false);
    p.ball(0xd7ffef,x,y,.116,.036,.022,.049,6,false);
  }
  for(let i=0;i<28;i++) {
    const r=.036+.054*next();
    p.ball(i%2?0xd1ffff:0x8fd5e8,next()*.6-.272,-.468+.085*next(),.15+next()*.17,r,r,r,6,false);
  }
  const spectrum=[0xff9586,0xffc583,0xffe4a4,0x94ead2,0x87c3e8];
  for(let i=0;i<spectrum.length;i++)
    p.add(new TorusGeometry(.268-i*.015,.008,5,24,PI),spectrum[i],.144,-.249,.29,false);
  p.mesh(group);
  const drops=paint(), pose=new Object3D();
  drops.ball(0xe8fff9,0,0,0,1,1,1,5,false);
  const source=drops.mesh(), spray=new InstancedMesh(source.geometry,source.material,54);
  spray.frustumCulled=false;
  group.add(spray);
  const currents=Array.from({length:spray.count},()=>[next(),next(),next()]);
  return ({d,bend},t)=>{
    const k=section(d,PATCHES.falls,2.7);
    group.visible=k>0;
    if(!k) return;
    group.position.set(1.075+.26*Math.max(0,bend),-1.4*(1-k),-1.998+.065*(d-59));
    for(let i=0;i<spray.count;i++) {
      const [a,b,c]=currents[i], u=(t*(1.17+.42*c)+a)%1;
      const r=(.004+.008*c)*Math.sin(u*PI);
      if(i<24) {
        pose.position.set(b*.37-.164,.16-.578*u*u,.166+.017*c);
        pose.scale.set(r*.55,r*(1+u*5),r);
      } else {
        pose.position.set(b*.514-.24,-.405+(.44+c*.33)*u*(1-u),.19+.16*u);
        pose.scale.setScalar(1.6*r);
      }
      pose.updateMatrix();
      spray.setMatrixAt(i,pose.matrix);
    }
    spray.instanceMatrix.needsUpdate=true;
  };
}

export function landmarks(road,world) {
  const sections=[suspension(road),tunnel(road),viaduct(road),waterfall(world)];
  return (shape,t)=>{
    for(const update of sections) update(shape,t);
  };
}
