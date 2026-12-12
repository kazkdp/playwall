import * as T from 'three';

// Rosebank sits on a small, tree-lined headland beyond the viaduct.
// Bake the stone courses, firs and bushes into the dock's static mesh.
export function headland(k,z){
 const {box,cyl}=k;
 for(let i=-3;i<=3;i++){
   const x=.171+i*.061;
   box(i%2?0x998376:0xaf9481,x,-.085,z-.247,.06,.15,.279);
   if(Math.abs(i)===3)k.add(new T.DodecahedronGeometry(.055),0x96b749,x,.011,z-.239);
 }
}
