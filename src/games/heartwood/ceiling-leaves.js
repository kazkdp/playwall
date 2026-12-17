// Resolve a safe growth volume for every bud, independent of which
// potion reaches the joint. Species are chosen on opening in foliage.js.
import { Vector3 } from 'three';
import { crownDistance } from './crown.js';
import { createFoliage } from './foliage.js';

const {min,max,abs,sin,cos,PI}=Math;

export function ceilingLeaves(stems,h,space,home,fruitDistance) {
  const blades=[],head=(space?.floorY??-1.4)+2.13;
  const ceiling=space?.ceilY??1.2;
  const scan=space?.scanned;
  const low=ceiling<head+.27 || (scan && space.z1<.81);
  for(const stem of stems) {
    const {kind,curve,rings,side,seed}=stem;
    if(kind==='drop') continue;
    const sweep=kind==='sweep',arm=kind==='arm',small=kind==='fan',wing=kind==='wing';
    const arch=kind==='arch';
    const count=arch ? min(24,Math.ceil(curve.getLength()/.18)) : sweep ? min(10,Math.ceil(curve.getLength()/.15)+1) :
      small ? 2 : wing ? 3 : arm ? 7 : kind==='crest' ? 6 : 4;
    const first=stem.parent ? 1 : Math.ceil(rings*.26);
    for(let j=0;j<count;j++) {
      const shift=j>0 && j<count-1 ? .31*sin(seed+2.11*j) : 0;
      const t=Math.round(first+(rings-first)*(j+shift)/(count-1))/rings;
      const joint=curve.getPointAt(t);
      // Keep fans above the two reveal lights. Use only
      // rings beyond the fitted section and above the back row of glass.
      if(joint.y<h*.5+.032) continue;
      const flex=stem.flex(t),margin=.009+.062*flex;
      const available=(min(fruitDistance(joint)-.076,joint.distanceTo(home)-.18)-margin)/1.10;
      const phase=seed+j*2.39;
      const metres=crownDistance(stem,t);
      // Mix compact shaded fans with occasional hand-sized outer blades.
      const size=(arch?.296:sweep?.271:small?.135:arm?.229:.174)*(.94+.29*cos(phase*3));
      const number=arch?6:small?3:wing?4:sweep || arm || low ? 5 : 4;
      for(let k=0;k<number;k++) {
        // Stagger the fans around the axis. Let the lower lip hang
        // deeper while the back pair spread out almost horizontally.
        const id=seed*13+17*j+k,angle=phase+k*2*PI/number+.19*sin(id);
        const fall=.26+.53*(.5+.5*sin(id*1.57))+.22*t;
        const axis=low && joint.z<.23
          ? new Vector3(cos(angle),-.37-.46*sin(angle),.13+.12*cos(id))
          : new Vector3(cos(angle),low ? -.32*fall : -fall,sin(angle));
        axis.normalize();
        const across=new Vector3(.13,-.79,.62).cross(axis).normalize()
          .applyAxisAngle(axis,.57*sin(id*4));
        const up=new Vector3().crossVectors(axis,across);
        // Cover the entire unfurl, including the folded edge, the
        // curling tip and the two-hand brush. Shorten the whole blade.
        let length=min(.398,available,size*(.90+.21*sin(id*1.7)));
        function limit(gap,a,b,c) {
          length=min(length,(gap-margin)/(max(0,a)+.37*abs(b)+.15*abs(c)+.001));
        }
        limit(ceiling-joint.y,axis.y,across.y,up.y);
        if(scan) {
          limit(space.x1-joint.x,axis.x,across.x,up.x);
          limit(joint.x-space.x0,-axis.x,across.x,up.x);
          limit(space.z1-joint.z,axis.z,across.z,up.z);
        }
        limit(joint.z,-axis.z,across.z,up.z);
        const floor=h*.5+.012;
        if(joint.y<head+margin+.04 && joint.z<.23) {
          limit(.23-joint.z,axis.z,across.z,up.z);
          limit(joint.y-floor,-axis.y,across.y,up.y);
        } else {
          limit(joint.y-max(floor,head),-axis.y,across.y,up.y);
        }
        if(length<.044) continue;
        const shade=(1.22-.46*fall)*(1+.23*cos(phase))*(small?.88:1);
        const youth=.1+.13*t+.18*Number(small)+.22*Number(k===0);
        const start=stem.start(t)+.018+.006*k;
        blades.push({joint,axis:axis.multiplyScalar(length),across:across.multiplyScalar(length),
          shade,youth,start,flex,phase:angle,side,metres});
      }
    }
  }
  return blades.sort((a,b)=>a.start-b.start);
}

export function plantCeiling(room,stems,h,space,magic,fruitDistance,trailing) {
  const leaves=ceilingLeaves(stems,h,space,magic.home.value,fruitDistance);
  return createFoliage(room,magic,leaves,trailing);
}
