import {buildRoute,builds} from '../../journey/builds.js';
import {Object3D,Vector3} from 'three';
const vehicle=new Object3D();
let reach=0,top=-1,bottom=1;
for(let i=0;i<builds.length;i++){
 for(const ctx of [{scale:.8,y:0,glass:0,boxes:[]},{space:{scanned:true,x0:-4,x1:4,z1:4},eye:{z:3.5},scale:1,y:0,glass:0,boxes:[]}]){
  const {path}=buildRoute(i,ctx);
  for(const start of [path.room,path.length])for(let j=-350;j<=350;j++){
   for(const [base,width,height,length] of [[.086,.069,.173,.155],[.156,.061,.171,.151],[.115,.064,.171,.108]]){
    path.pose(vehicle,(start+j*.001+path.length)%path.length,base);
    vehicle.updateMatrix();
    for(const x of [-width,width])for(const y of [-.03,height])for(const z of [-length,length]){
     const p=new Vector3(x,y,z).applyMatrix4(vehicle.matrix);
     if(p.z<-.105||p.z>.085)continue;
     reach=Math.max(reach,Math.abs(Math.abs(p.x)-.36));top=Math.max(top,p.y);bottom=Math.min(bottom,p.y);
    }
   }
  }
 }
}
console.log({reach,top,bottom});
