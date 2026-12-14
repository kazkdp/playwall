import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

// Local origin is a hook or axle. Bake the little colour shapes together;
// a whole row of glowing pendants only needs one instanced draw.
export function model(build){
  const bits=[];
  function add(geometry,color,x,y,z,angle=0){
    const g=geometry.index?geometry.toNonIndexed():geometry;
    g.rotateZ(angle).translate(x,y,z);
    const c=new T.Color(color),rgb=[];
    for(let i=0;i<g.attributes.position.count;i++){
      const n=g.attributes.normal;
      const light=.78+.16*n.getY(i)+.06*n.getX(i);
      rgb.push(c.r*light,c.g*light,c.b*light);
    }
    g.setAttribute('color',new T.Float32BufferAttribute(rgb,3));
    bits.push(g);
  }
  const drum=(c,y,top,bottom,h,n=12)=>add(new T.CylinderGeometry(top,bottom,h,n),c,0,y,0);
  const box=(c,x,y,z,w,h,d,a)=>add(new T.BoxGeometry(w,h,d),c,x,y,z,a);
  build(add,drum,box);
  return mergeGeometries(bits);
}
const ink=0x19485a,gold=0xffba48,cream=0xffefb0,coral=0xe6513e,jade=0x198580;
function pendant(add,drum,box){
  drum(ink,-.014,.0014,.0014,.028,6);
  drum(gold,-.027,.004,.004,.008);
  drum(jade,-.033,.005,.022,.009);
  drum(ink,-.038,.022,.021,.003);
  // Paper ribs, warm core and a little silk tail.
  const radii=[.013,.019,.021,.021,.019,.013];
  for(let i=0;i<5;i++)drum([0xff9840,0xffd85a,0xfff7af,0xffda64,0xff9943][i],-.043-i*.008,radii[i],radii[i+1],.008);
  for(let i=1;i<5;i++)drum(0xffae4a,-.039-i*.008,radii[i]+.0005,radii[i]+.0005,.00085);
  drum(ink,-.081,.014,.012,.005);
  drum(gold,-.085,.007,.004,.005);
  drum(coral,-.097,.002,.005,.019,7);
  box(cream,0,-.096,.004,.001,.016,.001);
}

function mill(add,drum,box){
  drum(ink,.005,.047,.042,.01);
  drum(0xffdb90,.013,.041,.044,.007);
  drum(0xffefc4,.067,.027,.04,.105);
  drum(0xcd6340,.111,.033,.033,.011);
  drum(ink,.12,.042,.043,.007);
  drum(0x198990,.142,.019,.043,.039);
  drum(0x46b9a1,.168,.002,.019,.016);
  drum(gold,.18,.003,.003,.014);
  add(new T.IcosahedronGeometry(.005),gold,0,.188,0);
  for(const side of [-1,1]){
    box(ink,side*.019,.062,.029,.011,.018,.006);
    box(0xffb846,side*.019,.062,.033,.007,.013,.002);
  }
  box(0x854134,0,.033,.038,.018,.033,.005);
  box(ink,0,.108,.034,.012,.012,.027);
  // Tussocks and poppies at the feet of the mill.
  for(let j=0;j<16;j++){
    const a=j*2.4,x=.041*Math.sin(a),z=.041*Math.cos(a);
    add(new T.IcosahedronGeometry(.008+.003*Math.sin(5*j)),[0x4c9755,0x8fbd42,0x458671][j%3],x,.015,z);
    if(j%2)add(new T.IcosahedronGeometry(.004),j%3?coral:cream,x,.024,z);
  }
}
function sails(add){
  for(let i=0;i<4;i++){
    const a=Math.PI*i/2;
    function blade(c,x,y,z,w,h,d){
      add(new T.BoxGeometry(w,h,d),c,x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a),z,a);
    }
    blade(ink,0,.041,0,.004,.082,.004);
    blade(cream,.009,.052,0,.016,.055,.002);
    blade(coral,.009,.075,.001,.017,.009,.003);
    for(let j=0;j<3;j++)blade(0xc59252,.009,.029+.015*j,.001,.017,.0015,.002);
  }
  add(new T.CylinderGeometry(.009,.009,.012,10).rotateX(Math.PI/2),coral,0,0,.003);
  add(new T.IcosahedronGeometry(.006,1),gold,0,0,.01);
}

export function wayside(batch,scenery,skyHooks){
  // Use the local geometry only. The GLB node translations lay out the
  // artist's contact sheet and would move the rotor off its bearing.
  function pool(name,count,make,lit){
    if(scenery){
      const asset=scenery.getObjectByName('LR_'+name);
      const o=batch(asset.geometry.clone(),0xffffff,count,false);
      o.name='Wayside '+name;
      o.material.map=asset.material.map;
      o.material.side=asset.material.side;
      o.count=0;
      return o;
    }
    const o=batch(model(make),0xffffff,count,lit);
    o.count=0;o.material.vertexColors=true;
    return o;
  }
  const lights=pool('Pendant',36,pendant,false),bases=pool('Mill',2,mill,true),wings=pool('Sails',2,sails,true);
  const extras={};
  if(scenery)for(const name of ['Crown','PostLamp','Banner','Bell','Sock','Badge'])extras[name]=pool(name,name==='Bell'?6:4);
  const pools=[lights,bases,wings,...Object.values(extras)];
  const dummy=new T.Object3D(),bulb=new T.Vector3(),pivot=new T.Vector3();
  let phase=0;
  function put(o){
    dummy.updateMatrix();o.setMatrixAt(o.count++,dummy.matrix);
  }
  return function animate(fixtures,starts,now,dt,train,glow){
    for(const o of pools)o.count=0;
    phase+=dt*(1.32+.31*Math.sin(now*.97));
    const n=skyHooks?.length??0;
    for(let j=-n;j<fixtures.length;j++){
      const {i,p,kind,size,yaw=0}=j<0?skyHooks[j+n]:fixtures[j];
      if(j>=0&&starts[i]==null)continue;
      const t=j<0?1:Math.min(1,(now-starts[i]-.22)/.23);
      if(t<=0)continue;
      const scale=size*(1-(1-t)**3);
      const breeze=Math.exp(-train.distanceToSquared(p)*9);
      dummy.position.copy(p);dummy.scale.setScalar(scale);
      if(kind==='mill'){
        dummy.rotation.set(0,0,0);
        put(bases);
        dummy.position.add(pivot.set(0,.108,.049).multiplyScalar(scale));
        dummy.rotation.z=-phase-.24*breeze;
        put(wings);
      }else if(extras[kind]){
        dummy.rotation.set(0,yaw,0);
        if(kind==='Bell')dummy.rotation.z=(.04+.28*breeze)*Math.sin(now*6);
        if(kind==='Banner')dummy.rotation.x=.04*Math.sin(now*2+i);
        if(kind==='Sock'){
          dummy.rotation.y=.23*Math.sin(now*1.8);
          dummy.rotation.z=.08*Math.sin(now*3.2)+.12*breeze;
          dummy.position.x-=.035*scale;
          dummy.position.add(pivot.set(.035*scale,0,0).applyQuaternion(dummy.quaternion));
        }
        put(extras[kind]);
        if(kind==='PostLamp'){
          bulb.set(.011,.099,0).applyMatrix4(dummy.matrix);
          glow(bulb.x,bulb.y,bulb.z,.047*scale);
        }
      }else{
        const sway=.06*Math.sin(2.3*now+i)+.13*breeze*Math.sin(6*now+i);
        dummy.rotation.set(.052*Math.cos(now*1.7+i),0,sway);
        put(lights);
        bulb.set(0,-.059,0).applyMatrix4(dummy.matrix);
        glow(bulb.x,bulb.y,bulb.z,(j<0?.048:.073)*scale*(1+.36*breeze+.038*Math.sin(now*4+i)));
      }
    }
    for(const o of pools)if(o.count)o.instanceMatrix.needsUpdate=true;
  };
}
