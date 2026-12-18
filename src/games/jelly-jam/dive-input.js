// The star rail, the passenger, and the singer all count as the same
// tap. Matched contacts are still edge-triggered by the dive simulation.
export function extendTarget(control,layout,dive,tips,hands) {
  const i=dive.phase==='pass' ? dive.next : dive.target;
  if (dive.screen!=='play' || i<0 || control.pressed[i]) return;
  const {x,y,z,s}=layout;
  const inside=p=>{
    let u=(p.x-x)/s-(i-1),v=(p.y-y)/s,d=((p.z??p.d)-z)/s;
    if (p.dir?.z<-.05 && p.active && d>.75 && d*s<-3*p.dir.z) {
      u-=(d-.28)*p.dir.x/p.dir.z;
      v-=(d-.28)*p.dir.y/p.dir.z;
      d=.28;
    }
    if (Math.abs(u)>.43 || d<-.29 || d>.57) return false;
    return v>.04 && v<[1.4,1.68,1.24][i];
  };
  if(tips.some(inside) || hands.some(h=>!h.hand && inside(h))) {
    control.pressed[i]={depth:.17,dx:0};
  }
}
