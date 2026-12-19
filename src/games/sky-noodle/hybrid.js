import { Vector3 } from '@iwsdk/core';

const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
function ease(t){
  t=clamp(t,0,1);
  return t*t*(3-2*t);
}

// The room belongs to the palm. In the sky, steer a point on the
// window, so moving the hand sideways or down never cancels a dive.
export function hybrid(width,height,glass=-.018){
  const perch=new Vector3();
  const w=Math.min(width*.43,.5),h=Math.min(height*.41,.28);
  let owner,homeX=0,homeY=-.31;
  function align(palm,eye,id){
    // Take a relaxed starting pose once per hand. An extended arm
    // coming out of the launcher is not a useful aiming reference.
    if(owner===id)return;
    owner=id;
    const rest=eye.z-palm.z<.34;
    homeX=rest?clamp(palm.x-eye.x,-.16,.16):0;
    homeY=rest?clamp(palm.y-eye.y,-.49,-.22):-.31;
  }
  function destination(palm,eye,out){
    perch.set(palm.x,palm.y+.07,palm.z-.14);
    out.copy(perch);
    // Use the same fixed eye as the course. Leaning with a slow push
    // used to subtract that lean from the stroke. All four room gates
    // fit within the first 30 cm, irrespective of wall distance.
    const reach=eye.z-palm.z;
    if(reach<=.30)return out;
    const wall=eye.z-glass, stroke=clamp(wall-.30-.09,.075,.18);
    const u=(reach-.30)/stroke;
    const dx=palm.x-eye.x-homeX, dy=palm.y-eye.y-homeY;
    // Keep a deliberate wide arm sweep in AR. Measure in hand space
    // so standing farther away cannot shrink the usable opening.
    const launch=1-ease((Math.abs(dx)-.33)/.17);
    const extra=Math.max(0,u-1);
    const curve=u<.32?u*u/.64:Math.min(1,u)-.16+extra/(1+8*extra);
    // Cover the extra distance to a far window early in the stroke.
    // The deepest bank then needs the same reach at every wall.
    const gap=Math.max(0,wall-.44-stroke);
    out.z-=launch*(gap*ease(u/.80)+2.69*curve/.84);
    out.z+=(1-launch)*Math.max(0,glass+.026-perch.z);

    // Blend out of the perch onto the sight line of the opening pair.
    // One steady push holds that line all the way to the far sky.
    const f=(eye.z-out.z)/wall, blend=launch*ease(u/.32);
    out.x+=blend*(eye.x+(w*dx/.33-eye.x)*f-perch.x);
    out.y+=blend*(eye.y+(h*(.25+dy/.18)-eye.y)*f-perch.y);
    return out;
  }
  return {perch,align,destination};
}
