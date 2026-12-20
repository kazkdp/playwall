// The wall and tracked eyes stay in their real poses. Only the view
// through the pane advances. Ease the push out before reaching the
// glass, even on a fast recall. Use the same envelope for projections,
// stereo clearance and rendering.
const near=1.35, far=4.8;
function smooth(u){
  u=Math.max(0,Math.min(1,u));
  return u*u*(3-2*u);
}
export const allowance=depth=>smooth((depth-near)/(far-near));

export function advanceView(push,depth,dt){
  const target=smooth((depth-2)/4);
  const delta=target-push;
  // Limit travel in real seconds, ease into a stop and settle exactly.
  const speed=Math.min(delta>0 ? .60 : .95,4*Math.abs(delta)+.06);
  const step=Math.sign(delta)*Math.min(Math.abs(delta),speed*dt);
  return Math.min(push+step,allowance(depth));
}

// Mirror the vertex projection for stereo checks and the time award.
export function inView(p,view,out){
  out.copy(p);
  if(view?.push)out.addScaledVector(view.directionOfTravel,
    Math.min(view.push,allowance(view.glass-p.z)));
  return out;
}

// Work in stage metres before either eye clips to the physical pane.
// toStage is rigid, so multiplying on the left undoes its rotation.
export const projectSky=`
  uniform vec3 aperture, directionOfTravel;
  uniform float push;
  vec4 projectSky(inout vec3 point,vec4 viewPoint,float offset){
    vec3 shift=directionOfTravel*offset;
    point+=shift;
    return projectionMatrix*(viewPoint+viewMatrix*vec4(shift*mat3(toStage),0.));
  }
  float skyOffset(float z){
    return min(push,smoothstep(${near},${far},aperture.z-z));
  }`;
