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

// Each world has three authored arrangements. The second brings a tall
// piece forward, the third changes the dominant side and the gaps between
// clusters. Slots stay in reach even when the tallest cover moves sideways.
export const arrangements=nooks.map((beds,id)=>{
  const layouts=[beds];
  for(const version of [1,2]){
    const two=beds.length===2;
    layouts.push(beds.map((p,i)=>{
      const slot=two?1-i:(i+version)%3;
      const x=two?(version===1?[-.156,.134]:[-.124,.162])[slot]
        :(version===1?[-.207,-.014,.216]:[-.217,.014,.211])[slot];
      const z=two?(version===1?[-.264,-.217]:[-.218,-.269])[slot]
        :(version===1?[-.207,-.26,-.224]:[-.257,-.205,-.248])[slot];
      const height=Math.min(.355,p.height*(1+.072*Math.sin(id*4+slot*2+version*2)));
      return bed(p.style,x,Math.min(z,-.116-p.depth),Math.min(p.width,two?.154:.112),height,p.depth);
    }));
  }
  return layouts;
});
export function places(theme,visit){
  return arrangements[theme][visit.layout??0];
}

export const LEAF=0,CLOUD_PUFF=1,POWDER=2,SOLID=3,REEF=4;
export function material(style){
  switch(style){
    case 'cumulus':case 'cirrus':return CLOUD_PUFF;
    case 'pine':case 'fir':case 'drift':return POWDER;
    case 'meteor':case 'quartz':case 'tower':case 'strata':case 'conch':case 'cap':return SOLID;
    case 'anemone':case 'fan':case 'kelp':return REEF;
    default:return LEAF;
  }
}
