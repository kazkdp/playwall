import { Group, Vector3 } from 'three';
import { plan, clamp } from './layout.js';
import { stage } from './stage.js';
import { simulation } from './dynamics.js';
import { loadHavok } from './physics.js';
import { objectView } from './objects.js';
import { fluidsView } from './optics.js';
import { gpuSpray } from './gpu-spray.js';
import { machinery } from './machinery.js';
import { controls, handsInFront } from './controls.js';
import { courtyardSound } from './audio.js';

const empty=[];
export default {
  create({PW,PH,room,group,head,space,world,listener}) {
    room.setPortal(false);
    const eye=group.worldToLocal(head.getWorldPosition(new Vector3()));
    const L=plan({PW,PH,eye:eye.clone(),glassZ:room.glassZ,space:space?.()});
    const root=new Group(),dock=new Group(),court=new Group();
    root.name='Drop & Smash';dock.name='Balcony';court.name='Sunlit court';
    dock.matrixAutoUpdate=court.matrixAutoUpdate=false;
    dock.matrix.copy(L.dock);court.matrix.copy(L.matrix);
    group.add(root);root.add(dock,court);
    const sound=courtyardSound(root,listener,L);
    const s=simulation(L,sound.play);
    const scenery=stage(root,court,s), fixtures=machinery(root,dock,s);
    const input=controls(s,root,world,eye), hands=handsInFront(world);
    const bodies=objectView(root,court,s), liquids=fluidsView(court,s);
    s.spray=gpuSpray(court,s);
    let disposed=false, started=false, mean=.014;
    function draw(){
      fixtures();scenery();bodies(input.rack);liquids();s.spray.update();
    }
    draw();
    // Prewarm traverses synchronously. No geometry or shaders are created
    // by the async dependency; gate updates even on a host warm-up timeout.
    const ready=Promise.all([loadHavok(),sound.ready]).then(([H])=>{
      if(!disposed){s.init(H);started=true;}
    });
    return {
      get ready(){return ready;},
      state:{
        stats:s.stats,
        get targets(){return Object.fromEntries(input.targets.map(t=>[t.key,t.p.toArray()]));},
        get held(){return input.grips.filter(g=>g.t).map(g=>g.t.key);},
        get motion(){return {slow:s.slow,speed:s.speed,bars:Array.from(s.bars),wash:s.wash,clock:s.clock,budget:s.budget};},
        get counts(){return {bodies:s.pool.filter(b=>b.live).length,rows:s.pool.filter(b=>b.mode==='row').length,
          marbles:s.marbles.count,marks:s.fx.marks.filter(a=>a.active).length,
          foam:s.fx.foam.life.filter(x=>x>0).length};},
        get view(){return {eye:eye.toArray(),origin:L.origin.toArray(),scale:L.size,dock:L.dock.toArray(),
          court:L.matrix.toArray(),steps:L.steps.length,ready:started&&!disposed};},
        get pitTarget(){return s.pitTarget;},
        get stairMode(){return s.stairMode;},
        get waveType(){return s.waveType;},
      },
      update(dt,t,touches,tracked=empty){
        if(disposed||!started)return;
        mean+=(dt-mean)*.032;
        s.budget=clamp(1-(mean-.014)*67,.4,1);
        root.worldToLocal(head.getWorldPosition(eye));
        sound.ensure();input.update(dt,tracked);hands.update();s.update(dt);draw();
      },
      dispose(){
        if(disposed)return;
        disposed=true;
        input.dispose();hands.dispose();sound.dispose();s.dispose();
        root.traverse(o=>{if(o.isInstancedMesh)o.dispose();});
        // Host disposeTree owns all attached geometries and materials.
      },
    };
  },
};
