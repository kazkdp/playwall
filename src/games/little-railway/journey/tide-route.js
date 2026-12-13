import {Vector3} from 'three';
import {radius} from './valley-route.js';

// The rendered straights vanish before the hidden reversing loop.
// Keep continuous wheel travel and coupling even while out of view.
export const horizon=3.32,straight=3.58;
export const crossing={
 length:2*straight+Math.PI*radius,
 berth:straight-.08,
 at(s){
   if(s<=straight)return new Vector3(radius,0,-s);
   if(s>=straight+Math.PI*radius)return new Vector3(-radius,0,s-this.length);
   const a=(s-straight)/radius;
   return new Vector3(radius*Math.cos(a),0,-straight-radius*Math.sin(a));
 }
};
