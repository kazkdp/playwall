// Rail distance is signed and continuous across joins. +Z is forward.
// All centres and pin distances are in metres. No frame-time integration here.
export const RADIUS=.034, THROW=.012, ROD=.051, HALF_BASE=.043;
export const REV=2*Math.PI*RADIUS;
export function fitRunningGear(root) {
  function need(name) {
    const p=root.getObjectByName(name);
    if(!p) throw Error('Missing engine part '+name);
    return p;
  }
  const front=need('FrontAxle'), rear=need('RearAxle');
  const gear=['R','L'].map(side=>({
    offset:side==='R'?0:Math.PI/2,
    coupling:need('Coupling'+side), main:need('MainRod'+side), slider:need('Slider'+side),
    frontBrake:need('Brake'+side+'F'),rearBrake:need('Brake'+side+'B')
  }));
  return function drive(distance,release=1) {
    const a=(distance%REV)/RADIUS;
    front.rotation.x=rear.rotation.x=a;
    const lift=.085*Math.max(0,Math.min(1,release));
    for(const g of gear) {
      const pinY=THROW*Math.cos(a+g.offset),z=HALF_BASE+THROW*Math.sin(a+g.offset);
      g.coupling.position.y=g.main.position.y=RADIUS+pinY;
      g.coupling.position.z=g.main.position.z=z;
      g.main.rotation.x=Math.asin(pinY/ROD);
      g.slider.position.z=z+Math.sqrt(ROD*ROD-pinY*pinY);
      g.frontBrake.rotation.x=-lift;
      g.rearBrake.rotation.x=lift;
    }
  };
}

// The centre of a rigid chassis travels just inside the rail centreline.
// Place its two axle centres on the circle, including during reverse motion.
export function onTestBend(engine, distance, radius=.36) {
  const a=distance/radius, h=Math.sqrt(radius*radius-HALF_BASE*HALF_BASE);
  engine.position.set(h*Math.cos(a)-radius,0,h*Math.sin(a));
  engine.rotation.y=-a;
}
