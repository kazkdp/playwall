import {Vector3} from 'three';

// Only the fixed line beyond the glass. Keep every sleeper and every
// wheel contact. Combine at most four adjoining lengths of steel when
// the chord stays within 0.35 mm of both rails at every original joint.
export function rails(path,start,steps,emit){
 const interval=(path.length-start)/steps;
 const edges=[[],[]];
 for(let i=0;i<=steps;i++){
   const s=start+interval*i,p=path.at(s);
   const v=path.at(s+.001).sub(path.at(s-.001));
   const normal=new Vector3(v.z,0,-v.x).setLength(.04);
   edges[0].push(p.clone().sub(normal));
   edges[1].push(p.add(normal));
 }
 const delta=new Vector3(),offset=new Vector3(),mid=new Vector3();
 function fits(i,j){
   for(const edge of edges){
     delta.subVectors(edge[j],edge[i]);
     const lengthSq=delta.lengthSq();
     for(let k=i+1;k<j;k++){
       offset.subVectors(edge[k],edge[i]);
       const t=offset.dot(delta)/lengthSq;
       if(offset.addScaledVector(delta,-t).lengthSq()>.00035**2)return false;
     }
   }
   return true;
 }
 for(let i=0;i<steps;){
   let j=i+1;
   while(j<steps&&j<i+4&&fits(i,j+1))j++;
   for(const edge of edges){
     delta.subVectors(edge[j],edge[i]);
     const len=delta.length();
     emit(mid.lerpVectors(edge[i],edge[j],.5),len+.0015,Math.atan2(delta.x,delta.z),-Math.asin(delta.y/len));
   }
   i=j;
 }
}
