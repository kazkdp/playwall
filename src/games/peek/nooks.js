import { Vector3 } from 'three';

// Metres in the landscape. The same footprint drives the mesh, its shadow,
// the hand volume and the tucked pose. Leave space in front at full lean.
export const floor=-.345;
function bed(style,x,z,width,height,depth){
  return Object.assign(new Vector3(x,floor+height/2,z),{style,width,height,depth});
}
export const nooks=[
  [bed('palm',-.146,-.256,.156,.345,.093),bed('conch',.139,-.181,.13,.262,.073)],
  [bed('bells',-.203,-.245,.103,.31,.081),bed('pad',.027,-.174,.108,.266,.061),bed('reed',.217,-.266,.099,.34,.078)],
  [bed('meteor',-.16,-.199,.139,.241,.086),bed('quartz',.116,-.272,.157,.319,.11)],
  [bed('daisy',-.217,-.246,.098,.294,.078),bed('grass',-.012,-.177,.106,.256,.067),bed('poppy',.194,-.256,.113,.323,.086)],
  [bed('cumulus',-.137,-.26,.172,.328,.106),bed('cirrus',.152,-.193,.128,.223,.083)],
  [bed('fir',-.208,-.269,.114,.347,.094),bed('drift',.013,-.183,.103,.265,.072),bed('pine',.215,-.241,.096,.302,.09)],
  [bed('fern',-.213,-.194,.106,.264,.078),bed('cap',-.008,-.272,.117,.329,.091),bed('bramble',.215,-.215,.096,.261,.079)],
  [bed('prickly',-.155,-.189,.135,.25,.078),bed('strata',.123,-.269,.16,.323,.099)],
  [bed('fan',-.21,-.251,.108,.324,.085),bed('anemone',-.004,-.175,.099,.258,.063),bed('kelp',.201,-.262,.112,.302,.089)],
  [bed('tower',-.136,-.269,.167,.327,.104),bed('rose',.152,-.195,.125,.249,.083)]
];

const lift={cap:.033,strata:.033,cumulus:.047,quartz:.007,reed:-.011,bells:-.016,
  daisy:-.015,poppy:-.016,bramble:-.012,rose:-.013,kelp:-.009};
export function tucked(out,p){
  // The head sits just under the crest. A sideways lean reveals a cheek.
  return out.set(p.x*1.19,Math.max(-.244,floor+p.height-.176)+(lift[p.style]||0),p.z-p.depth-.076);
}
