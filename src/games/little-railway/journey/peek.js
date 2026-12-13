import {Group,Vector3} from 'three';
import {centre,aperture,cavern} from './cavern.js';
import {yaw} from './mine.js';

// Shared by both eyes. Require an approach through the front aperture.
// Pulling back, moving out of the collar or exceeding a short lean exits.
export function threshold(){
 let armed=false,inside=false;
 return (p,scale)=>{
   const r=p?Math.hypot(p.x,p.y-centre):Infinity;
   if(!p||!Number.isFinite(r+p.z)||scale<.56||p.z<-.22||r>aperture-.045/scale){
     armed=inside=false;
   }else if(inside){
     if(p.z>.026)inside=false;
   }else if(p.z>.035)armed=true;
   else if(armed&&p.z<-.012){
     inside=r<aperture-.079/scale&&p.z>-.13;
     armed=false;
   }
   return inside;
 };
}

export function createPeek(stage,root,tray,state,sfx){
 const hall=new Group(),eye=new Vector3(),cross=threshold();
 hall.name='Hidden geode';hall.rotation.y=yaw;hall.visible=false;stage.add(hall);
 const animate=cavern(hall,true);
 let elapsed=0,next=2,note=0;
 state.inside=false;
 function sound(f,peak,d){
   sfx.tone({f,peak,d,type:'sine'});
   sfx.tone({f:f*2.003,peak:peak*.35,d:d*.73,at:.088,type:'sine'});
 }
 function update(head,dt,allowed){
   const was=state.inside;
   if(!was){
     hall.scale.copy(root.scale);
     hall.position.copy(tray).multiply(root.scale).add(root.position);
   }
   if(head&&allowed)hall.worldToLocal(head.getWorldPosition(eye));
   state.inside=cross(head&&allowed?eye:null,hall.scale.x);
   if(was!==state.inside){
     hall.visible=state.inside;root.visible=!state.inside;
     elapsed=note=0;next=1.6;
     sound(state.inside?523:392,.045,.87);
     sfx.tone({f:state.inside?784:262,peak:.034,d:1.1,at:.15,type:'sine'});
   }
   if(state.inside){
     elapsed+=dt;
     if(elapsed>=next){
       sound([659,784,988,1175,784,523][note++%6],.023,1.7);
       next+=1.45+.58*Math.sin(note*8);
     }
     animate(dt);
   }
   return state.inside;
 }
 return {update,hall};
}
