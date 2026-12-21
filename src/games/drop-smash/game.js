import * as T from 'three';
import { plan, clamp, benchYaw } from './layout.js';
import { finish, stage } from './stage.js';
import { courtyard } from './courtyard.js';
import { simulation } from './dynamics.js';
import { objectView } from './objects.js';
import { fluidsView } from './optics.js';
import { machinery } from './machinery.js';
import { controls, handsInFront } from './controls.js';
import { courtyardSound } from './audio.js';

export default {
  create({PW, PH, room, group, head, space, world, listener}) {
    room.setPortal(false);
    group.updateWorldMatrix(true,false);
    const inverse=group.matrixWorld.clone().invert();
    const eye=head.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
    const boxes=(room.furniture?.()??[]).map(b=>new T.Box3(
      new T.Vector3(...b.min),new T.Vector3(...b.max)).applyMatrix4(inverse));
    const L=plan({PW,PH,eye,glassZ:room.glassZ,space:space?.(),boxes});
    const root=new T.Group();
    root.name='Drop & Smash';
    group.add(root);
    const court=new T.Group(), dock=new T.Group();
    court.name='Overhead court';
    court.matrixAutoUpdate=false;
    court.matrix.copy(L.matrix);
    dock.name='Reachable controls';
    dock.scale.setScalar(L.scale);
    root.add(court,dock);
    const wall=finish(), courtyardStage=stage(court,L,wall,root);
    const sky=courtyard(court,L,wall);
    const sound=courtyardSound(root,listener,dock,court);
    const s=simulation(L,sound.play);
    const drawBodies=objectView(court,s,dock), drawLiquids=fluidsView(court,s);
    const mechanisms=machinery(dock,s);
    const input=controls(s,dock,world), hands=handsInFront(world);
    const toWall=p=>p.clone().applyMatrix4(dock.matrix).toArray();
    let elapsed=0, mean=.014, disposed=false;
    const place=workbench(dock,L);
    function draw(dt) {
      courtyardStage.update(s.lift,eye);
      sky(s.clock);
      mechanisms(dt);
      drawBodies(input.rack);
      drawLiquids();
    }
    place(eye,0,false);
    draw(0);
    return {
      // Every instanced variant and effect is attached before prewarming.
      state:{
        stats:s.stats,
        get targets(){ return Object.fromEntries(input.targets.map(t=>[t.key,toWall(t.p)])); },
        get held(){ return Array.from(input.grips.values(),g=>g.t.key); },
        get motion(){ return {lift:s.lift,slow:s.slow,speed:s.speed,gate:s.gate,tip:s.tip,wash:s.wash}; },
        get counts(){ return {bodies:s.pool.filter(b=>b.mode!=='idle').length,
          ...Object.fromEntries(['marks','bits','waves','cargo'].map(k=>[k,s.fx[k].filter(a=>a.active).length]))}; },
        get view(){ return {eye:eye.toArray(),origin:{...dock.position},scale:L.scale,
          dock:dock.matrix.toArray(),court:court.matrix.toArray(),steps:L.steps.length}; },
      },
      update(dt,t,touches,tracked) {
        if (disposed) return;
        elapsed+=dt;
        mean+=(dt-mean)*.028;
        if(elapsed>1.4) s.budget=clamp(1-(mean-.014)*65,.46,1);
        root.worldToLocal(head.getWorldPosition(eye));
        place(eye,dt,input.grips.size>0 || s.pool.some(b=>b.mode==='free' && b.age<b.flight));
        input.update(dt,tracked);
        hands.update();
        s.update(dt);
        draw(dt);
      },
      dispose(){
        if(disposed) return;
        disposed=true;
        input.dispose(); hands.dispose(); sound.dispose();
        // PlaySystem.disposeTree releases geometry and materials. Instanced
        // attributes have their own WebGL buffers outside of that traversal.
        root.traverse(o=>{ if(o.isInstancedMesh) o.dispose(); });
      },
    };
  },
};

// Keep a stable workbench while playing. A sustained step away from the
// launch hex can bring the tools back within reach. Leaning, turning the
// head and reaching mid-grab never drag the playfield along with the user.
function workbench(dock,L) {
  const anchor=new T.Vector3(), goal=new T.Vector3();
  let away=0;
  return (eye,dt,busy)=>{
    if (!dt) { anchor.copy(eye); goal.copy(eye); }
    if(busy) { away=0; return; }
    if(eye.distanceTo(goal)>.16) {
      away+=dt;
      if(away>.36) { goal.copy(eye); away=0; }
    } else away=0;
    anchor.lerp(goal,1-Math.exp(-5*dt));
    dock.position.copy(anchor);
    dock.rotation.set(0,benchYaw(anchor,L.glassZ),0);
    dock.updateMatrix();
  };
}
