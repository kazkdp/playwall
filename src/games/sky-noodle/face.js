import { Vector3 } from '@iwsdk/core';
import { Sculpt, GOLD, GLASS, HAIR } from './sculpt.js';
import { TAU } from './flight.js';

// A single continuous skull, with the muzzle, two cheeks, chin and eye
// domes pushed out along its forward axis. Sample the same surface on both
// sides of each vertex to carry smooth normals across the bridge of the nose.
function profile(a,b,p) {
  const y = Math.sin(b), ring = Math.cos(b), front = Math.cos(a);
  const cheek = Math.exp(-((y+.28)**2)*8);
  const x = Math.sin(a)*ring*(.966+.098*cheek);
  const h = .836*y, dx = Math.abs(x);
  const dome = ((dx-.45)/.344)**2 + ((h-.04)/.371)**2;
  const cheeks = Math.exp(-((dx-.57)**2*10+(h+.29)**2*21));
  const muzzle = Math.exp(-(x*x*5.8+(h+.33)**2*9.4));
  const mouth = Math.exp(-(x*x*7.7+(h+.52)**2*27));
  const z = .818*ring*front + Math.min(1,Math.max(0,front)*3)*
    (.133*cheeks+.296*muzzle+.091*mouth+.132*Math.exp(-1.42*dome));
  p.set(x,h,z);
  return p;
}

export function skull(head,mat) {
  const b = new Sculpt(), p = new Vector3(), a = new Vector3(), c = new Vector3(), v = new Vector3();
  b.grid(80,40,(u,h)=>{
    // More meridians across the face than the back of the skull.
    const t = (u-.5)*TAU, lon = t-.52*Math.sin(t), lat = (h-.5)*Math.PI;
    profile(lon,lat,p);
    profile(lon+.002,lat,a).sub(profile(lon-.002,lat,v));
    profile(lon,lat+.002,c).sub(profile(lon,lat-.002,v));
    a.cross(c).normalize();
    if(h===0 || h===1) a.set(0,h===0?-1:1,0);
    b.vertex(p,a,0x60e5c9,7,p.x,p.y);
  },true);
  for(const s of [-1,1]) {
    // Antlers sweep back from gold collars; one slightly taller tine.
    const tip = 1.282+.029*s;
    b.oval([s*.529,.655,-.039],[.151,.112,.142],0xffab42,GOLD,[0,0,-s*.45],12);
    b.sweep([[s*.496,.579,-.046,.141],[s*.585,.926,-.03,.113],
      [s*.826,1.023,-.147,.09],[s*.724,tip,-.236,.057]],0xffbf43,GOLD,12,14);
    b.oval([s*.724,tip,-.236],[.057,.057,.057],0xffc345,GOLD);
    b.sweep([[s*.637,.918,-.098,.082],[s*.825,1.029,-.168,.089],
      [s*.999,.889,-.144,.057],[s*1.039,1.118,-.143,.041]],0xffb733,GOLD,10);
    b.oval([s*1.039,1.118,-.143],[.041,.041,.041],0xffbf36,GOLD);
    for (let i=0;i<4;i++) {
      const h = .37 - i*.194;
      b.sweep([[s*.733,h,-.24,.147],[s*1.14,h+.13,-.361,.215],
        [s*.975,h-.228,-.534,.157],[s*(1.225-i*.065),h-.197,-.785,.003]],
        i%2?0xff936f:0xed5261,HAIR,8,9,.68);
    }
  }
  b.mesh(head,mat).name = 'Pip · cheeks, eyes and antlers';
  const nose = new Sculpt();
  nose.oval([0,0,0],[.145,.083,.063],0xff827c,GLASS,[0,0,0],18);
  nose.oval([0,-.053,-.003],[.086,.055,.052],0xf37768,0);
  for (const s of [-1,1]) {
    nose.oval([s*.068,-.016,.054],[.025,.013,.008],0x8a3847,0,[0,s*.32,s*.48],8);
  }
  const snout = nose.mesh(head,mat);
  snout.position.set(0,-.277,1.061);
  return snout;
}
