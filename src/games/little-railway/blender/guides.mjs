// From little-railway/blender run: node guides.mjs /path/to/kit
import {Group,Vector3,Object3D} from 'three';
import {writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {route} from '../journey/route.js';
import {skyRoute,stationRise} from '../journey/valley-route.js';
import {station} from '../journey/station.js';
import {island,ticketOffice} from './windroot-study.mjs';

const folder=process.argv[2];
if(!folder)throw Error('Specify the output directory');
const world=new Group(),body=island(world);
station(world);
ticketOffice(world);
world.updateMatrixWorld(true);
const anchor=body.parent.position;
const xyz=p=>[p.x-anchor.x,anchor.z-p.z,p.y-stationRise].map(v=>+v.toFixed(6));
function triangles(o){
 const a=o.geometry.attributes.position,points=[];
 for(let i=0;i<a.count;i++)points.push(xyz(new Vector3().fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld)));
 return points;
}
const path=route(),vehicle=new Object3D();
const track=[],envelopes=[];
for(let i=0;i<=Math.ceil(skyRoute.length/.01);i++){
 const s=Math.min(i*.01,skyRoute.length);
 track.push(xyz(skyRoute.at(s)));
 for(const [base,width,height,length] of [[.086,.069,.173,.155],[.115,.064,.11,.108]]){
   path.pose(vehicle,path.room+s,base);
   if(Math.abs(vehicle.position.x)>.8||Math.abs(vehicle.position.z-anchor.z)>.84)continue;
   vehicle.updateMatrix();
   const box=[];
   for(const z of [-length,length])for(const x of [-width,width])for(const y of [-.03,height]){
     box.push(xyz(new Vector3(x,y,z).applyMatrix4(vehicle.matrix)));
   }
   envelopes.push(box);
 }
}
const guides={version:1,unit:'metre',axis:'Blender Z up, viewer on negative Y',
 anchorThree:anchor.toArray(),track,envelopes,
 study:triangles(body),depot:triangles(world.getObjectByName('LR_TicketOfficeStudy')),
 dock:triangles(world.getObjectByName('LR_KeepDock'))};
writeFileSync(join(folder,'guides.json'),JSON.stringify(guides));
