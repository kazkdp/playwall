import { BoxGeometry, Color, InstancedMesh, MeshBasicMaterial, Object3D } from 'three';

export function speedLines(road) {
  // Two banks of parallax streaks outside the driving lanes. No view motion.
  const mesh=new InstancedMesh(new BoxGeometry(),new MeshBasicMaterial({toneMapped:false}),48);
  const pose=new Object3D(), tint=new Color();
  mesh.frustumCulled=false;
  road.add(mesh);
  for (let i=0;i<48;i++) mesh.setColorAt(i,tint.setHex(i%3?0xfffae0:0x6fffff));
  return s=>{
    const car=s.cars[0], speed=Math.max(0,car.speed/s.speed-1.1);
    mesh.visible=speed>.015 && s.phase==='racing';
    if (!mesh.visible) return;
    mesh.material.color.setHex(car.super>0?0xffba48:0xa5faff);
    mesh.count=0;
    for (let i=0;i<48;i++) {
      const u=(i*.618+car.d*(.55+.09*(i%5)))%1;
      const k=Math.sin(u*Math.PI)*speed;
      const side=i%2?1:-1;
      pose.position.set(side*(.373+.022*(i%6)),.094+.027*((i*7)%9),-3.19+2.88*u);
      pose.scale.set(.005*k,.009*k,.015+k*(.24+.05*(i%4)));
      pose.rotation.x=-.045;
      pose.updateMatrix();
      mesh.setMatrixAt(mesh.count++,pose.matrix);
    }
    mesh.instanceMatrix.needsUpdate=true;
  };
}
