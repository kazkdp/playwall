// A speed test for Kas (2027-01-01), only with ?worlds=1: the arrival world is
// gone and its home floats in the room. Keeps the door, the ledge and every
// piece of the world that lies wholly within reach of the door.
const KEEP=/ (shelf|lip|door|door left|door right)$/;
const WIDE=.50,LOW=-.55,HIGH=1.15,DEEP=-1.0;
export function lonely(bank,front,l,mask){
  mask.visible=false;
  const x=Math.abs(l.x),gone=[];
  for(const part of [bank,front])part.traverse(m=>{
    if(!m.isMesh||KEEP.test(m.name))return;
    if(part===front||/ (opening|sky|surface|lake|reflection|bluebells|clocks)$/.test(m.name)||m.isInstancedMesh||!near(m.geometry,x))gone.push(m);
  });
  for(const m of gone)m.removeFromParent();
}
// Keep what hangs together only if all of it is close. False when nothing is.
function near(geometry,x){
  const {index}=geometry,p=geometry.attributes.position,up=new Uint32Array(p.count).map((_,i)=>i);
  if(!index)return false;
  const root=i=>{while(up[i]!==i)i=up[i]=up[up[i]];return i},a=index.array;
  for(let i=0;i<a.length;i+=3){const r=root(a[i]);up[root(a[i+1])]=r;up[root(a[i+2])]=r}
  const out=new Uint8Array(p.count);
  for(let i=0;i<p.count;i++){
    const X=p.getX(i)-x,y=p.getY(i),z=p.getZ(i);
    if(Math.abs(X)>WIDE||y<LOW||y>HIGH||z<DEEP)out[root(i)]=1;
  }
  const kept=[];
  for(let i=0;i<a.length;i+=3)if(!out[root(a[i])])kept.push(a[i],a[i+1],a[i+2]);
  geometry.setIndex(kept);
  return kept.length>0;
}
