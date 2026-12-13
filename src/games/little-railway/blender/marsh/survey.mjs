import {marshRoute as line} from '../../journey/valley-route.js';
import {writeFileSync} from 'node:fs';
const p=[];
for(let i=0;i<=Math.ceil(line.length*100);i++){
 const {x,y,z}=line.at(Math.min(line.length,i*.01));
 p.push([x,-z,y].map(v=>+v.toFixed(5)));
}
writeFileSync(new URL('rail.json',import.meta.url),JSON.stringify(p));
import {Object3D,Vector3} from 'three';
import {route} from '../../journey/route.js';
const path=route(0,undefined,line),car=new Object3D(),keep=[];
for(let d=0;d<=line.length;d+=.03){
 path.pose(car,path.room+d,.086);
 car.updateMatrix();
 const box=[];
 for(const x of [-.076,.076])for(const y of [-.027,.189])for(const z of [-.174,.174]){
   const v=new Vector3(x,y,z).applyMatrix4(car.matrix);
   box.push([v.x,-v.z,v.y].map(n=>+n.toFixed(5)));
 }
 keep.push(box);
}
writeFileSync(new URL('clearance.json',import.meta.url),JSON.stringify(keep));
