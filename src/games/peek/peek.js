import * as T from 'three';
import { ease } from './hunt.js';
import { buildFlyer, UNIT } from './aviator.js';

// One skin and one material for the whole character. Wrist coordinates
// double as moving gameplay targets, even when the portal is rotated.
export function earFlyer(parent){
  const {mesh,bones,sides,base,head,tail}=buildFlyer();
  parent.add(mesh);
  const paw=new T.Vector3(),wrist=new T.Vector3(),inverse=new T.Quaternion();
  const {face,night}=mesh.material.uniforms;
  function pose(t,lookX,lookY,cover,wave,joy,fold,dark=false,side=1,invite=0,mood={}){
    const {tug=0,tongue=0,inhale=0,achoo=0,flight=0,talk=null}=mood;
    const breath=Math.sin(t*4),laugh=Math.sin(t*17)*joy;
    const blink=ease((Math.sin(t*2.38)-.967)/.033);
    const surprise=inhale>.35;
    // While he speaks, the mouth follows the loudness of his voice.
    const expression=tongue>.24?3:surprise?2:talk!==null?(talk>.3?0:1):(cover>.57||tug>.52||achoo>.34)?1:0;
    face.value.set((expression%2)*.5,Math.floor(expression/2)*.5);
    night.value=dark?1:0;
    bones[base].rotation.x=flight*.34;
    bones[base].position.y=(-104+2*breath+5*laugh)*UNIT;
    bones[head].rotation.set(-lookY*.23-(talk||0)*.09-.32*inhale+.53*achoo-flight*.32,
      lookX*.4,Math.sin(t*2.2)*.061+wave*.104*side-joy*.125);
    bones[tail].rotation.set(.14*Math.sin(t*4)+.26*flight,.82*Math.sin(t*3.2)+.28*joy,.12*breath);
    for(const {s,arm,elbow,paw:hand,eye,ear,foot,star} of sides){
      const lid=Math.max(.056,(1-blink)*(1-.64*joy)*(1-achoo));
      bones[eye].scale.y=lid;
      bones[eye].position.x=(s*43+lookX*4.1)*UNIT;
      bones[eye].position.y=(78-12+lookY*3)*UNIT;
      // The ear root leads each wingbeat. The tip follows, with less
      // amplitude during a hide so it folds behind the head.
      const tuck=Math.max(tug,fold);
      for(let j=0;j<ear.length;j++){
        const beat=Math.sin(t*(8+6*flight)-.52*j+s*.16);
        const twitch=ease((Math.sin(2.1*t+s*1.52)-.88)/.12);
        const reach=j===0?1:.18;
        bones[ear[j]].rotation.set(
          reach*(.42*tuck+.086*beat+.17*achoo),
          s*reach*(.62*tuck+.06*beat+.09*flight),
          s*reach*(.057*Math.sin(t*3-.31*j+s)+beat*(.27*flight+.15*joy)
            +.119*twitch-.71*tug+.21*fold+.18*inhale-.33*achoo));
      }
      bones[foot].rotation.set(.16*joy*s+.63*flight+.061*Math.sin(t*4+s),.17*s,s*(.12*joy-.05));
      const hello=s===side?wave:0;
      const hide=s===side?cover*(1-invite):cover;
      const offer=invite*hello;
      const lift=Math.max(hello,joy*.86);
      wrist.set(s*(112+7*flight-11*lift+13*hello*Math.sin(t*14)),
        -56+119*lift+44*flight+12*hello*Math.sin(t*14)+2*breath,
        9+36*lift+72*offer);
      wrist.x+=(s*43-wrist.x)*hide;wrist.y+=(77-wrist.y)*hide;wrist.z+=(94-wrist.z)*hide;
      wrist.x+=(s*104-wrist.x)*tug;wrist.y+=(96-wrist.y)*tug;wrist.z+=(46-wrist.z)*tug;
      // Bend at the elbow instead of collapsing the sleeve as the
      // wrist rotates past a right angle to cover an eye.
      const bend=Math.max(hide,lift,tug);
      const mid=bones[elbow];
      mid.position.set((wrist.x-s*36)*.5+s*(18*bend+10*hide),
        (wrist.y+12)*.5-13*bend,wrist.z*.46+19*hide).multiplyScalar(UNIT);
      mid.rotation.z=s*(.94*lift+1.33*hide+.33*flight+.75*tug);
      const joint=bones[hand];
      joint.position.set(wrist.x-s*36,wrist.y+12,wrist.z).multiplyScalar(UNIT);
      joint.rotation.z=s*(1.63*lift+1.98*hide+.33*flight+1.05*tug);
      const spark=s===side?ease((invite-.7)/.3):0;
      bones[star].scale.setScalar(.001+spark*(1+.14*Math.sin(t*10)));
      // Compensate for the rotating wrist to keep the invitation just above it.
      bones[star].position.set(0,35*UNIT,0);
      bones[star].position.applyQuaternion(inverse.copy(joint.quaternion).invert());
      if(s===side){
        paw.set(s*7*UNIT,0,5*UNIT).applyQuaternion(joint.quaternion)
          .add(joint.position).add(bones[arm].position)
          .applyQuaternion(bones[base].quaternion).add(bones[base].position);
      }
    }
  }
  pose(0,0,0,0,0,0,0);
  return {mesh,pose,paw,dispose(){mesh.skeleton.dispose();}};
}
