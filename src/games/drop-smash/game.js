import * as T from 'three';
import { plan, clamp } from './layout.js';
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
    root.position.copy(eye); root.scale.setScalar(L.scale);
    group.add(root);
    const wall=finish(), courtyardStage=stage(root,L,wall);
    const sky=courtyard(root,L,wall);
    const sound=courtyardSound(root,listener);
    const s=simulation(L,sound.play);
    const drawBodies=objectView(root,s), drawLiquids=fluidsView(root,s);
    const mechanisms=machinery(root,s);
    const input=controls(s,root,world), hands=handsInFront(world);
    const toWall=p=>p.clone().multiplyScalar(L.scale).add(root.position).toArray();
    let elapsed=0, mean=.014, disposed=false;
    function draw(dt) {
      root.worldToLocal(head.getWorldPosition(eye));
      courtyardStage.update(s.lift,eye);
      sky(s.clock);
      mechanisms(dt);
      drawBodies(input.rack);
      drawLiquids();
    }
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
        get view(){ return {eye:eye.toArray(),origin:L.origin,scale:L.scale,steps:L.steps.length}; },
      },
      update(dt,t,touches,tracked) {
        if (disposed) return;
        elapsed+=dt;
        mean+=(dt-mean)*.028;
        if(elapsed>1.4) s.budget=clamp(1-(mean-.014)*65,.46,1);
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
