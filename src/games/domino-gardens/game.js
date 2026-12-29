import { Group, Matrix4, Vector3 } from 'three';
import { readSurfaces } from './scan.js';
import { furnitureBounds, habitat } from './room.js';
import { view } from './renderer.js';
import { sounds } from './audio.js';
import { roundController } from './round.js';

export default {
  create({group, PW, room, head, listener, world, space, origin}){
    // room:true already has an unclipped stage. Its parent handles wall
    // transforms, the pull ring, vacuum and final GPU resource disposal.
    const root=new Group();root.name='Domino Gardens';group.add(root);
    const eye=new Vector3(0,.25,.85),inverse=new Matrix4();
    const portal=new Vector3(origin.x,origin.y,room.glassZ+.027);
    portal.r=room.portal.r;
    function frame(){
      group.updateWorldMatrix(true,false);inverse.copy(group.matrixWorld).invert();
      if(head)head.getWorldPosition(eye).applyMatrix4(inverse);
      if(!Number.isFinite(eye.x+eye.y+eye.z))eye.set(0,.25,.85);
    }
    function scan(){
      const info=space?.();
      return habitat(info,furnitureBounds(room.furniture?.(),inverse,info?.floorY??-1.35),
        readSurfaces(world,inverse),PW,eye);
    }
    const scene=view(root,portal);
    const game=roundController({portal,scan,wallWidth:PW,view:scene,audio:sounds(root,listener)});
    root.visible=false;
    function opened(){frame();root.visible=true;game.opened();}
    return {
      state:game.state,
      opened,
      update(dt,t,touches,hands){
        // A resize while already playing recreates the pod without an
        // opening animation. Warm-up frames always have empty inputs.
        if(!root.visible&&hands.length)opened();
        frame();game.update(dt,hands,eye);
      },
      dispose(){game.dispose();root.visible=false;}
    };
  }
};
