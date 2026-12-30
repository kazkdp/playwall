import { Matrix4 } from 'three';
import { audioOut,disposeGame } from '../kit.js';
import { group } from './craft.js';
import { V,survey,furnitureInGlass,clamp,ease } from './layout.js';
import { simulation,advance } from './simulation.js';
import { construction } from './pieces.js';
import { woodland } from './woodland.js';
import { travellers } from './travellers.js';
import { bird } from './bird.js';
import { effects } from './effects.js';
import { cutout } from './cutout.js';
import { audio } from './audio.js';

export default {
  create({group:parent,room,PW,PH,world,head,space}){
    room?.setPortal?.(false);
    const z=room?.glassZ??0,root=group(parent,0,0,z);
    root.name='Sporeway';
    root.updateWorldMatrix(true,false);
    const inverse=new Matrix4().copy(root.matrixWorld).invert();
    const eye=head?head.getWorldPosition(V()).applyMatrix4(inverse):V(0,.19,.97);
    const boxes=furnitureInGlass(room?.furniture?.()??[],inverse);
    const layout=survey(PW,PH,eye,space?.()??{},boxes,z);
    const uniforms={clock:{value:0},night:{value:0},harvest:{value:0},welcome:{value:0}};
    const audioBus=audio(audioOut),mask=cutout(world),fx=effects(root);
    const state=simulation(layout,(event,p,type)=>{
      audioBus.play(event,p,type);fx.emit(event,p);
      if(event==='snap')for(const a of state.folk)
        if(a.mode==='walk'&&a.wait>.05&&a.id)a.cheerAt=state.clock+.12+a.id*.081;
    });
    const groves=woodland(root,layout,uniforms),bridge=construction(root,uniforms);
    const crowd=travellers(root,uniforms),robin=bird(root,uniforms);
    let playing=false,quality=1;
    function draw(dt){
      const s=state;
      quality=clamp(quality+(dt>.017?-.017:.004),.35,1);
      uniforms.clock.value=s.clock;
      uniforms.night.value+=((s.def.mood==='night'?1:s.def.mood==='rain'?.46:0)-uniforms.night.value)*dt*2;
      uniforms.harvest.value+=((s.def.mood==='autumn'?1:0)-uniforms.harvest.value)*dt*2;
      uniforms.welcome.value=.08+.92*ease(s.arrived*.22+s.door*.34+(s.lit?.55:0));
      s.detail=.155+.405*quality;
      groves(s,quality);bridge(s);crowd(s);robin(s);fx.update(s,dt,quality);
    }
    draw(0);
    return {
      state,
      opened(){
        if(playing||state.phase==='disposed')return;
        playing=true;audioBus.open();
      },
      update(dt,time,touches,hands){
        if(!playing)return;
        if(head)root.worldToLocal(head.getWorldPosition(state.eye));
        mask.update();audioBus.update(state,root,head);
        advance(state,dt,hands,touches);draw(dt);
      },
      dispose(){
        if(state.phase==='disposed')return;
        playing=false;state.phase='disposed';mask.dispose();audioBus.dispose();
        root.removeFromParent();disposeGame(root);
      },
    };
  },
};
