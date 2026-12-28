// Sizes in simulation metres. Half is the axial half-length.
function prop(r,half,mass,bounce,strength,color,material='glass',neck=0) {
  return {r,half,mass,bounce,strength,color,material,neck};
}
export const matter={
  'paint-bottle':prop(.066,.155,.87,.24,4.1,0xff067d,'glass',.032),
  jug:prop(.117,.177,5.25,.21,1.18,0x00dbff,'glass',.052),
  cola:prop(.069,.161,2.05,.26,4.35,0x40150e,'glass',.029),
  balloon:prop(.126,.126,1.32,.42,2.25,0x057cff,'balloon'),
  'marble-jar':prop(.087,.128,1.43,.28,3.3,0x14aeae,'glass',.072),
  melon:prop(.121,.121,3.8,.28,2.14,0x53b839,'rind'),
  'egg-carton':prop(.146,.051,.79,.12,1.24,0xffde93,'paper'),
  mug:prop(.077,.089,.55,.26,2.2,0xff785d,'ceramic'),
  base:prop(.06,.021,.18,.29,Infinity,0xb2faff),
  neck:prop(.031,.052,.086,.31,Infinity,0x8ee8ff),
  china:prop(.046,.039,.11,.23,Infinity,0xfffae0,'ceramic'),
  fruit:prop(.052,.052,.37,.24,Infinity,0xeb2d31,'rind'),
  cluster:prop(.094,.094,.62,.41,.85,0xff0694,'balloon'),
};
export const secondary=type=>matter[type].strength===Infinity;
export const rainbow=type=>type==='paint-bottle'||type==='jug'||type==='balloon'||type==='mug';
