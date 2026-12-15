// Headless GLB acceptance checks for the three Mk II train shells. No texture decode.
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {Box3,Vector3,Texture,Raycaster} from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';

import {cabSeats,coachSeats,tramSeats,operator} from '../../journey/occupants.js';

const {trains}=JSON.parse(readFileSync(new URL('interiors.json',import.meta.url)));
const seating={SunsetCab:cabSeats,SunsetTrailer:coachSeats,Bramble:tramSeats};

// Compare the runtime's compact seating plan to the authoring guide and
// test the exported openings all the way through the thickness of the wall.
function checkCabin(name,scene){
  const guide=trains[name],layout=seating[name];
  const mm=point=>new Vector3(...point).multiplyScalar(.001);
  for(const [x,z] of layout.places){
    assert.ok(guide.passenger_seats.some(({seat_center_mm:[a,b,c]})=>
      x===a&&layout.y===b&&z===c),name+' seat outside the seating plan');
  }
  if(layout.door!==undefined)assert.equal(layout.door,guide.door.opening_center_z_mm);
  for(const w of guide.windows){
    const centre=mm(w.center_mm);
    const axis=w.side==='left'||w.side==='right'?'x':'z';
    const inward=new Vector3();
    inward[axis]=-Math.sign(centre[axis]);
    const ray=new Raycaster(centre.addScaledVector(inward,-.019),inward,0,.029);
    assert.equal(ray.intersectObject(scene).length,0,name+' blocked '+w.id);
  }
  if(guide.driver){
    const {x,y,z}=operator(name==='Bramble');
    assert.deepEqual([x,y,z],guide.driver.seat_center_mm);
    const head=mm(guide.driver.head_center_mm);
    const ray=new Raycaster(new Vector3(head.x,head.y,.18),new Vector3(0,0,-1),0,.18-head.z);
    assert.equal(ray.intersectObject(scene).length,0,name+' blocked driver');
  }
}

// [maxAbsZ_mm, maxTris, axleZ_mm, hasRoofHandoff]
const limits={
  Bramble:[142,8000,78,true],
  SunsetCab:[136,6000,78,false],
  SunsetTrailer:[100,4000,57.5,true],
};
const names=process.argv.slice(2);
for(const name of names.length?names:Object.keys(limits)){
  const [length,budget,axle,hasRoof]=limits[name];
  const buf=readFileSync(new URL('../../model/'+name+'.glb',import.meta.url));
  const json=JSON.parse(buf.toString('utf8',20,20+buf.readUInt32LE(12)));
  assert.ok(!json.animations&&!json.skins&&!json.cameras,'Only static shells');
  assert.ok((json.images?.length??0)<=1&&!json.images?.some(im=>im.uri),'One embedded atlas at most');
  assert.ok(!json.buffers.some(b=>b.uri),'Self-contained GLB');
  assert.ok(!json.extensionsUsed?.includes('KHR_draco_mesh_compression'),'No Draco compression');
  const loader=new GLTFLoader();
  loader.register(()=>({name:'EXT_texture_webp',loadTexture:()=>Promise.resolve(new Texture())}));
  const {scene}=await loader.parseAsync(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.length),'');
  checkCabin(name,scene);
  const hull=new Box3().setFromObject(scene,true);
  const lo=hull.min.multiplyScalar(1000),hi=hull.max.multiplyScalar(1000);
  const size=hull.getSize(new Vector3());
  console.log(name,'bounds (mm)',lo.toArray().map(v=>+v.toFixed(2)),hi.toArray().map(v=>+v.toFixed(2)));
  assert.ok(lo.x>=-60.01&&hi.x<=60.01&&Math.abs(lo.x+hi.x)<4&&size.x>=100,'Width or lateral pivot');
  assert.ok(lo.z>=-length-.01&&hi.z<=length+.01&&size.z>=length*1.8,'Length or longitudinal pivot');
  // Mk II sculpted lower trim exception: main floor datum at Y=50 mm, integral trim down to Y>=40 mm.
  assert.ok(lo.y>=39.99&&hi.y<=170.01&&hi.y>=140,'Lower trim or roof height');

  let tris=0,calls=0,floorVerts=0,subfloorVerts=0;
  for(const o of scene.children){
    assert.ok(o.isMesh&&o.children.length===0&&[name,name+'Lights'].includes(o.name),'Flat named meshes only');
    assert.ok(o.position.length()<1e-6&&o.quaternion.angleTo(scene.quaternion)<1e-6&&
      o.scale.distanceTo(scene.scale)<1e-6,'Apply transforms');
    assert.ok(o.material.opacity===1&&!o.material.transparent&&!o.material.transmission,'Opaque surfaces only');
    const pos=o.geometry.attributes.position;
    for(let i=0;i<pos.count;i++){
      const rx=pos.getX(i)*1000,ry=pos.getY(i)*1000,rz=pos.getZ(i)*1000;
      if(ry>=49.5&&ry<=51.0)floorVerts++;
      if(ry<49.95){
        subfloorVerts++;
        const ax=Math.abs(rx),dz=Math.min(Math.abs(rz-axle),Math.abs(rz+axle));
        if(ax>=33&&ax<=49&&dz<=24)assert.ok(ry>=45.99,`${name} wheel footprint trim violation at (${rx.toFixed(1)},${ry.toFixed(1)},${rz.toFixed(1)})`);
        for(const s of [-1,1]){
          const ang=s*0.014,c=Math.cos(ang),sn=Math.sin(ang);
          const wx=rx*c-ry*sn,wy=rx*sn+ry*c-0.55;
          if(Math.abs(wx)>=34&&Math.abs(wx)<=48){
            assert.ok(Math.hypot(wy-21,dz)>=22.49,`${name} swept wheel clearance violation at (${rx.toFixed(1)},${ry.toFixed(1)},${rz.toFixed(1)})`);
          }
        }
      }
      if(hasRoof&&Math.abs(rx)<=26&&Math.abs(rz)<=26){
        assert.ok(ry<=154.05,`${name} roof handoff obstruction at (${rx.toFixed(1)},${ry.toFixed(1)},${rz.toFixed(1)})`);
      }
    }
    tris+=(o.geometry.index?.count??pos.count)/3;
    calls++;
  }
  assert.ok(floorVerts>=20,`${name} missing main floor datum at Y=50 mm`);
  assert.ok(scene.getObjectByName(name)&&calls<=2&&tris<=budget,'Mesh name, batch or triangle budget');
  console.log('OK',calls,'draws',tris,'triangles',buf.length,'bytes','floorVerts='+floorVerts,'subfloorVerts='+subfloorVerts);
}
