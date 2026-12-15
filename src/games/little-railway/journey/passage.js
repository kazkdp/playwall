import {MathUtils,Vector3} from 'three';

const ease=MathUtils.smoothstep;
// Fly a continuous curve through the centre of the glass. The long leg
// inside the painting gives depth before the shorter, slower room leg.
// The same route works backwards, with the opposite skyline on departure.
export function passage(centre,height){
  const point=new Vector3();
  return function fly(obj,to,u,side=1){
    const q=ease(u,0,1),far=Math.max(0,1-q*2),near=Math.max(0,2*q-1);
    const pane=centre+Math.min(.028,height*.05);
    point.set(side*(1.78*far*far+.43*Math.sin(Math.PI*far)),pane+.43*far+.08*Math.sin(5*far),-far*(1.1+5.7*far));
    if(near>0){
      point.lerp(to,near);
      point.y+=.16*Math.sin(near*Math.PI);
    }
    obj.position.copy(point);
    const size=ease(q,0,.17)*(.61+.39*ease(q,.46,.94));
    obj.scale.setScalar(size);
    return size;
  };
}
