import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {Box3,Vector3} from 'three';
import {fitRunningGear,REV,onTestBend} from './motion.js';
const data=readFileSync(new URL('./emerald-express.glb',import.meta.url));
const {scene}=await new GLTFLoader().parseAsync(data.buffer.slice(data.byteOffset,data.byteOffset+data.length),'');
const drive=fitRunningGear(scene);
const get=n=>scene.getObjectByName(n);
const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' vs '+b);
test('GLB scale, sockets and triangle budget',()=>{
  const bounds=new Box3().setFromObject(scene,true).getSize(new Vector3());
  near(bounds.z,.310);
  assert.ok(bounds.x<=.14 && bounds.y<.175);
  let triangles=0;
  scene.traverse(o=>{if(o.isMesh)triangles+=o.geometry.index.count/3});
  assert.ok(triangles<45000);
  for(const n of ['Whistle','Headlamp','Exhaust','FrontHitch','RearHitch'])assert.ok(get(n));
});
test('quartering, pin alignment, guide travel and rod length through two turns',()=>{
  for(let i=-360;i<=360;i++){
    drive(i*REV/360,1);scene.updateMatrixWorld(true);
    for(const side of ['R','L']){
      const pin=side==='R'?new Vector3(0,.012,0):new Vector3(0,0,.012);
      const front=pin.clone().applyMatrix4(get('FrontAxle').matrixWorld);
      const rear=pin.clone().applyMatrix4(get('RearAxle').matrixWorld);
      const rod=get('MainRod'+side),link=get('Coupling'+side),slider=get('Slider'+side);
      const end=new Vector3(0,0,.051).applyMatrix4(rod.matrixWorld);
      const back=new Vector3(0,0,-.086).applyMatrix4(link.matrixWorld);
      for(const axis of ['y','z']){
        near(front[axis],rod.position[axis]);near(front[axis],link.position[axis]);near(back[axis],rear[axis]);
      }
      near(end.distanceTo(slider.position),0);near(end.distanceTo(rod.position),.051);
      near(end.y,.034);assert.ok(end.z>.081999&&end.z<.106001);
    }
  }
});
test('both axle centres follow the 360 mm test bend',()=>{
 for(let i=-360;i<=360;i++){
   onTestBend(scene,i*Math.PI/180*.36);
   scene.updateMatrixWorld(true);
   for(const name of ['FrontAxle','RearAxle']){
     const axle=get(name).getWorldPosition(new Vector3());
     near(Math.hypot(axle.x+.36,axle.z),.36);
     near(axle.y,.034);
   }
 }
});
