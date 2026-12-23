import { Group, Matrix4, Vector2, Vector3 } from '@iwsdk/core';
import { paint } from './paint.js';
import { layout } from './field.js';
import { newRound } from './round.js';
import { lagoon } from './lagoon.js';
import { tentacles } from './arms.js';
import { effects, hoops } from './rings.js';
import { carnival } from './carnival.js';
import { band } from './audio.js';

export default {
  create({PW,PH,room,group,head,listener,space}) {
    const root=new Group();
    root.name='Kraken Rings';
    group.add(root);
    const eye=new Vector3(0,.24,.79);
    if(head) root.worldToLocal(head.getWorldPosition(eye));
    root.updateWorldMatrix(true,false);
    const z=room.glassZ;
    const u={clock:{value:0},flash:{value:0},wake:{value:new Vector2()},local:{value:new Matrix4().copy(root.matrixWorld).invert()},
      aperture:{value:new Vector2(PW*.5-.004,PH*.5-.004)}};
    const arms=layout(eye,space?.(),room.furniture?.(),root.matrixWorld);
    const mat=paint(u);
    const stage=lagoon(root,PW,PH,z,eye,u);
    const limbs=tentacles(root,u,mat);
    const rings=hoops(root,u,stage.world,stage.hero);
    const frame=carnival(root,mat,PW,PH,z);
    const fx=effects(root,mat,stage.world,paint(u,true));
    let disposed=false,audio;
    const game=newRound(arms,eye,(name,r,h)=>{
      audio?.event(name,s,r,h);
      if(name==='score'|| name==='triple') {
        fx.burst(r.p,true,name==='score'?18:39);
        h?.input?.buzz?.(.28,64);
      }
      if(name==='splash' || name==='wood') fx.burst(r.p);
      if(name==='rise') fx.burst(r.base);
      if(name==='grab'||name==='throw'||name==='prize') h?.input?.buzz?.(.18,31);
      if(name==='reveal') fx.burst(s.prizeStart,true,34);
      if(name==='dance') {
        fx.burst(arms[1].tip,true,31);
      }
    });
    const s=game.state;
    function draw(dt){
      root.updateWorldMatrix(true,false);
      u.local.value.copy(root.matrixWorld).invert();
      u.clock.value=s.clock; u.flash.value=s.flash;
      stage.update(s); limbs(s); rings(s); frame(s); fx.update(s,dt);
    }
    room.setPortal(false);
    draw(0);
    return {
      state:s,
      update(dt,t,touches,hands=[]) {
        if(disposed) return;
        if(audio===undefined) audio=band(root,listener);
        if(head) root.worldToLocal(head.getWorldPosition(eye));
        s.prizeHome.set(eye.x,eye.y-.35,Math.max(.155,eye.z-.382));
        game.update(dt,hands);
        draw(Math.min(.15,dt));
        audio?.update(s);
      },
      dispose(){
        if(disposed) return;
        disposed=true;
        audio?.dispose();
        // PlaySystem owns the attached geometry, materials and texture.
        root.traverse(o=>{ if(o.isInstancedMesh) o.dispose(); });
        room.setPortal(true);
      },
    };
  },
};
