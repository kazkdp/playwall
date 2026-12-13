import {Vector3} from 'three';

// Reuse the wall-local fragment coordinate supplied by the portal clip.
// Light both sets of rails when connected. No extra scene light, shadow
// pass, or transparent cone over the player's real room.
export function headlight(receivers,source,continuous=false){
  const direction=new Vector3(),gain={value:0};
  for(const o of receivers){
    const mat=o.material,clip=mat.onBeforeCompile;
    mat.customProgramCacheKey=()=>'little-railway-beam-v1';
    mat.onBeforeCompile=shader=>{
      clip(shader);
      Object.assign(shader.uniforms,{
        lampOrigin:{value:source},lampDirection:{value:direction},lampPower:gain
      });
      shader.fragmentShader='uniform vec3 lampOrigin,lampDirection; uniform float lampPower;\n'+
        shader.fragmentShader.replace('#include <opaque_fragment>',`
          vec3 offsetFromLamp=railPos-lampOrigin;
          float along=dot(offsetFromLamp,lampDirection);
          vec3 lateral=offsetFromLamp-along*lampDirection;
          float width=.04+.41*max(0.,along);
          float pool=1.-smoothstep(.02,1.,dot(lateral,lateral)/(width*width));
          pool*=smoothstep(.025,.13,along)*(1.-smoothstep(.21,.58,along));
          outgoingLight+=vec3(1.,.61,.20)*(.29+diffuseColor.rgb)*pool*lampPower;
          #include <opaque_fragment>`);
    };
  }
  return (path,s,dusk)=>{
    // Aim slightly into the next curve and dip onto the sleepers.
    direction.copy(path.at(s+.337)).sub(source).normalize();
    gain.value=(1.38+1.7*dusk)*(continuous?1:Math.min(1,Math.max(0,(s+.14)*10),Math.max(0,(path.room-s-.12)*6)));
  };
}
