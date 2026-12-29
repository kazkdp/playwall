import { brokenParts, profiles } from './remains.js';

// Sizes in metres. Half is the axial half-length. `limit` is the blow, in
// m/s straight into the surface, that breaks a prop at once. `fate` is the
// range of steps it can reach before an ordinary knock finishes it.
function prop(r,half,mass,bounce,color,material='glass',extra={}) {
  return {r,half,mass,bounce,color,material,neck:0,limit:Infinity,...extra};
}
export const matter={
  'paint-bottle':prop(.066,.155,.87,.3,0xff067d,'glass',{neck:.032,limit:3.9,fate:[2,14]}),
  jug:prop(.112,.172,3.9,.2,0x35c9d6,'glass',{neck:.05,limit:3.4,fate:[1,8]}),
  'marble-jar':prop(.087,.128,1.6,.22,0x14aeae,'glass',{neck:.072,limit:3.4,fate:[2,9]}),
  mug:prop(.052,.056,.36,.24,0xff785d,'ceramic',{limit:3.6,fate:[2,10]}),
  'sweets-jar':prop(.09,.118,1.3,.22,0xff5aa5,'glass',{neck:.066,limit:3.4,fate:[2,10]}),
  egg:prop(.031,.038,.07,.12,0xffd23c,'shell',{limit:2.9,fate:[1,7]}),
  // The tray only exists in the hand and on the rack. On the ledge it leaves
  // six loose eggs behind.
  eggs:prop(.1,.031,.5,.1,0xb9a68c,'card'),
  balloon:prop(.1,.1,1.1,.5,0x057cff,'balloon',{limit:3.6,fate:[2,10]}),
  melon:prop(.121,.121,3.8,.14,0x53b839,'rind',{limit:4.2,fate:[3,11]}),
  fruit:prop(.064,.064,3.8/7,.08,0xeb2d31,'rind'),
};
export const pieces={};
for(const type of [...Object.keys(profiles),'mug']){
  pieces[type]=brokenParts(type,matter[type]).map(part=>{
    const key=type+'-'+part.name, {size,material,color}=part;
    matter[key]={...prop(Math.min(size.x,size.z)/2,size.y/2,part.mass,.16,color,material),part};
    return key;
  });
}
export const brittle=m=>m.material==='glass'||m.material==='ceramic';
export const secondary=type=>type==='fruit'||!!matter[type].part;
export const rainbow=type=>type==='paint-bottle'||type==='jug'||type==='balloon'||type==='mug';
