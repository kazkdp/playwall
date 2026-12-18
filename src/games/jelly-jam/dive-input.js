// Coordinates are stage-local. The signs and their touch volumes use the
// same layout, even while a button is springing back from a press.
export const keys=[
  {x:-.702,y:.032,z:.661,w:1.31,h:.422,menu:'play',results:'next'},
  {x: .702,y:.032,z:.661,w:1.31,h:.422,menu:'free',results:'again'},
  {x:-1.29,y:1.88,z:.216,w:.61,h:.285,play:'menu',free:'menu',concert:'menu',results:'menu'},
];

export function buttons(layout) {
  let latched=false, away=0;
  return (dt,screen,tips,hands,sdk=[])=>{
    let action='', hover=-1;
    for (let k=0;k<keys.length;k++) {
      const key=keys[k];
      if (!key[screen]) continue;
      const {x,y,z,s}=layout;
      const near=(p,ray=false)=>{
        if (!p) return;
        let u=(p.x-x)/s-key.x,v=(p.y-y)/s-key.y,d=((p.z??p.d)-z)/s-key.z;
        if (ray) {
          if (!p.active || !(p.dir?.z<-.05) || d<=.2 || d*s>-3*p.dir.z) return;
          u-=d*p.dir.x/p.dir.z;
          v-=d*p.dir.y/p.dir.z;
          d=0;
        }
        if (Math.abs(u)>key.w/2+.026 || Math.abs(v)>key.h/2+.026) return;
        if (d>-.26 && d<.54) hover=k;
        return d>-.24 && d<.09;
      };
      // SDK's binary poke is complemented by an inside-volume check for
      // controllers, and for a finger already inside when tracking resumes.
      const hit=tips.some(p=>near(p)) ||
        hands.some(h=>!h.hand && (near(h)||near(h,true))) ||
        (sdk[k] && (tips.length || hands.length));
      if (hit) {
        away=0;
        hover=k;
        if (!latched) action=key[screen];
        latched=true;
        break;
      }
    }
    if (hover<0 && (away+=dt)>.12) latched=false;
    return {action,hover};
  };
}

// The star rail, the passenger, and the singer all count as the same
// tap. Matched contacts are still edge-triggered by the dive simulation.
export function extendTarget(control,layout,dive,tips,hands) {
  const i=dive.phase==='flight' ? dive.next : dive.target;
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
