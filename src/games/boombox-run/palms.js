import { NoBlending, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { clamp, ramp, hold } from './chart.js';
import { greet, separation } from './score.js';
import { popLight } from './encounters.js';

// The SDK hand rig is the only reliable silhouette available in passthrough.
// Clear colour and alpha at the actual, depth-tested hand surface, just
// inside its outline. The borrowed skin and skeleton remain SDK-owned.
export function passthrough(world){
  const shader=new ShaderMaterial({
    transparent:true,blending:NoBlending,depthWrite:false,
    vertexShader:`
      #include <common>
      #include <skinning_pars_vertex>
      void main(){
        #include <skinbase_vertex>
        vec3 transformed=position-.0012*normal;
        #include <skinning_vertex>
        gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      }`,
    fragmentShader:'void main(){gl_FragColor=vec4(0.);}',
  });
  const slots=[{id:'left'},{id:'right'}];
  return {
    tick(active){
      for(const slot of slots){
        const model=world?.input?.xr?.visualAdapters?.hand?.[slot.id]?.visual?.model;
        if(slot.model!==model||!slot.skin?.parent){
          slot.mask?.removeFromParent();
          slot.skin=slot.mask=null;slot.model=model;
          model?.traverse(node=>{
            if(node.isSkinnedMesh&&node.renderOrder<998&&!slot.skin)slot.skin=node;
          });
          if(!slot.skin?.parent)continue;
          const mask=slot.mask=slot.skin.clone(false);
          mask.material=shader;mask.renderOrder=998;mask.frustumCulled=false;
          slot.skin.parent.add(mask);
        }
        slot.mask.visible=active&&slot.skin.visible;
      }
    },
    dispose(){for(const slot of slots)slot.mask?.removeFromParent();shader.dispose();},
  };
}

export function invitation(level,target){
  const {flash,phase}=popLight(level,true);
  const point=new Vector3(),offset=new Vector3(),front=new Vector3(0,0,1);
  const five={point:new Vector3(),reach:0,attention:0,recoil:0,joy:0};
  let impact=-10,release=-10,who=null;
  const shown=new Vector3();
  function present(hero,side,inverse){
    const glove=hero.sides[side>0?1:0].hand;
    glove.localToWorld(shown.set(0,28,22)).applyMatrix4(inverse);
  }
  function check(hands,dt,enabled,wave){
    return greet(hands,shown,target,point,dt,enabled&&five.reach>=.84,enabled&&wave);
  }
  function begin(age,hand){
    release=age;who=hand;impact=hand?age:-10;
    if(!hand)return;

    flash.position.copy(point);flash.scale.setScalar(.145);
    if(hand.controller)hand.buzz?.(.23,36);
  }
  function update(age,elapsed,offering,eye,hands){
    const t=age-impact;
    let nearest=null;
    if(offering)for(const h of hands){
      if(h.valid&&!h.missingPalm&&(!nearest||separation(h,target)<separation(nearest,target)))nearest=h;
    }
    five.attention=offering&&nearest?1-ramp(separation(nearest,target),.085,.32):0;
    five.reach=offering&&t>.48?ramp(elapsed,.16,.85):1-ramp(age-release,who?.145:0,.76);
    five.recoil=hold(t,0,.074,.115,.35);
    five.joy=hold(t,.03,.16,.41,.89);
    five.point.copy(target);
    if(five.attention){
      offset.subVectors(nearest,target).clampLength(0,.016);
      offset.z=0;five.point.addScaledVector(offset,five.attention);
    }
    flash.visible=t>=0&&t<.46;
    if(flash.visible){
      flash.quaternion.setFromUnitVectors(front,offset.subVectors(eye,point).normalize());
      phase.value=clamp(t/.46);
      five.point.lerp(point,1-ramp(t,.13,.33));
      if(who?.linked&&separation(who,point)<.125&&t<.17){
        // Follow a gentle press away from the eye. Never pull the hand.
        five.point.z=Math.min(five.point.z,who.z);
      }
      five.point.z-=.016*five.recoil-.007*hold(t,.14,.205,.23,.32);
    }
    return five;
  }
  function cancel(){
    impact=release=-10;who=null;five.reach=0;flash.visible=false;
  }
  return {five,point,shown,present,check,begin,update,cancel};
}
