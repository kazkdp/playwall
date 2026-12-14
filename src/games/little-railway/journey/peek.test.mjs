import test from 'node:test';
import assert from 'node:assert/strict';
import {Group,Vector3,Raycaster} from 'three';
import {createPeek,threshold} from './peek.js';
import {centre} from './cavern.js';

const pose=(z,x=0,y=0)=>new Vector3(x,y+centre,z);

test('only a centred approach from the room enters, with a separate pullback threshold',()=>{
 const cross=threshold();
 for(const z of [-.38,-.1,-.04,0])assert.equal(cross(pose(z),1),false);
 assert.equal(cross(pose(.15),1),false);
 assert.equal(cross(pose(-.03,.21),1),false);
 assert.equal(cross(pose(-.04),1),false);
 cross(pose(.1),1);
 assert.equal(cross(pose(-.025),1),true);
 for(const z of [0,.01,-.06,.022])assert.equal(cross(pose(z),1),true);
 assert.equal(cross(pose(.03),1),false);
 assert.equal(cross(pose(-.02),1),false);
});

test('missing pose, sideways motion, undersized collars and deep travel restore the room',()=>{
 for(const exit of [null,pose(NaN),pose(-.04,.245),pose(-.04,0,-.27),pose(-.24)]){
   const cross=threshold();
   cross(pose(.08),.8);
   assert.equal(cross(pose(-.03),.8),true);
   assert.equal(cross(exit,.8),false);
   assert.equal(cross(pose(-.03),.8),false);
 }
 const cross=threshold();
 cross(pose(.2),.48);
 assert.equal(cross(pose(-.02),.48),false);
});

test('the hall stays fixed on a rotated wall and surrounds both eyes',()=>{
 const stage=new Group(),root=new Group(),head=new Group(),tray=new Vector3(-.35,.46,1.2);
 stage.position.set(1,1,-2);stage.rotation.y=1.1;stage.add(root);
 root.scale.setScalar(.8);root.position.y=-.2;
 const state={},peek=createPeek(stage,root,tray,state,{tone(){}});
 const {hall}=peek;
 peek.update(null,.016,false);
 const move=p=>{head.position.copy(hall.localToWorld(p));return peek.update(head,.016,true)};
 assert.equal(move(pose(.11)),false);
 assert.equal(move(pose(-.035)),true);
 assert.ok(!root.visible&&hall.visible);
 const fixed=hall.matrixWorld.clone();
 head.rotation.y=Math.PI;
 assert.ok(move(pose(-.075,.03)));
 assert.ok(hall.matrixWorld.equals(fixed));
 hall.updateMatrixWorld();
 const mesh=hall.getObjectByName('Sunstone vault');
 const ray=new Raycaster();
 for(const x of [-.041,.041]){
   ray.ray.origin.copy(hall.localToWorld(pose(-.047,x)));
   for(let i=0;i<180;i++){
     const y=(i+.5)/90-1,r=Math.sqrt(1-y*y);
     ray.ray.direction.set(r*Math.sin(i*2.4),y,r*Math.cos(i*2.4));
     assert.ok(ray.intersectObject(mesh).length,'open sightline '+i);
   }
 }
 assert.equal(peek.update(head,.016,false),false);
 assert.ok(root.visible&&!hall.visible);
});

test('a visit pauses loading, then restores the mine and resumes the delivery',async()=>{
 const {GLTFLoader}=await import('three/addons/loaders/GLTFLoader.js');
 const {Texture}=await import('three');
 const {readFile}=await import('node:fs/promises');
 const {railway}=await import('./play.js');
 const bytes=await readFile(new URL('../model/emerald-express.glb',import.meta.url));
 const engine=(await new GLTFLoader().parseAsync(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length),'')).scene;
 const stage=new Group(),head=new Group(),sfx={tone(){},noise(){},success(){}};
 const game=railway({mineStop:true,PW:1.4,PH:.78,group:stage,room:{glassZ:0},painting:new Texture(),previewHead:head},engine,sfx);
 const {root,state,hall}=game;
 function tick(p){game.update(1/60,p?[{id:'test',assist:true,shape:{palm:root.localToWorld(p.clone())}}]:[])}
 for(const p of game.points)tick(p);
 for(let i=0;i<1600&&state.phase!=='loading';i++)tick();
 assert.equal(state.phase,'loading');
 tick();
 const move=z=>{head.position.copy(hall.localToWorld(pose(z)));tick()};
 move(.2);move(-.05);
 assert.ok(state.inside);
 const sweep=i=>tick(game.trayCentre.clone().add(new Vector3(.1*Math.sin(i*.12),0,0)));
 for(let i=0;i<300;i++)sweep(i);
 assert.equal(state.cargo,0);
 assert.equal(state.phase,'loading');
 move(.12);
 assert.ok(!state.inside&&root.visible);
 for(let i=0;i<400&&state.phase==='loading';i++)sweep(i);
 assert.equal(state.cargo,6);
 assert.equal(state.phase,'lap');
 game.dispose();
});
