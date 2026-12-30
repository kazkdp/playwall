import { colors } from './layout.js';
import { brokenParts, profiles } from './remains.js';

// Sizes in metres. Half is the axial half-length. `limit` is the blow, in
// m/s straight into the surface, that breaks a prop at once. `fate` is the
// range of steps it can reach before an ordinary knock finishes it.
// A prop is a vessel (`shape`) and what is in it: `load` names the grains,
// `ml` is liquid and `runny` how thin that is (0 is paint). `slime` is one
// thick blob instead of paint.
function prop(r,half,mass,bounce,color,material='glass',extra={}) {
  return {r,half,mass,bounce,color,material,neck:0,limit:Infinity,shape:null,load:null,ml:0,runny:0,...extra};
}
const jug=(mass,color,extra)=>prop(.112,.172,mass,.2,color,'glass',{shape:'jug',neck:.05,limit:3.4,fate:[1,8],...extra});
const jar=(mass,color,extra)=>prop(.087,.128,mass,.22,color,'glass',{shape:'marble-jar',neck:.072,limit:3.4,fate:[2,9],...extra});
const candyJar=(mass,color,extra)=>prop(.09,.118,mass,.22,color,'glass',{shape:'sweets-jar',neck:.066,limit:3.4,fate:[2,10],...extra});
const balloon=(mass,color,extra)=>prop(.1,.1,mass,.5,color,'balloon',{shape:'balloon',limit:3.6,fate:[2,10],...extra});
export const matter={
  'paint-bottle':prop(.056,.132,.55,.3,0xff067d,'glass',{shape:'paint-bottle',neck:.027,limit:3.9,fate:[2,14],ml:520}),
  jug:jug(3.9,0x35c9d6,{ml:1900}),
  'rainbow-jar':jar(2.1,0xf22b35,{ml:1300,rainbow:true}),
  'marble-jar':jar(1.6,0x14aeae,{load:'marble'}),
  'duck-jug':jug(2.2,0x8fd6e8,{load:'duck'}),
  'ball-jar':candyJar(1.3,0x2ea8ff,{load:'ball'}),
  'coin-jar':jar(2.6,0xe0a21a,{load:'coin'}),
  'slime-jar':candyJar(1.7,0x53e01c,{ml:950,slime:true}),
  // Turns up now and then in the place of a paint bottle. See `golden`.
  'gold-bottle':prop(.056,.132,.6,.3,0xffb91e,'glass',{shape:'paint-bottle',neck:.027,limit:3.9,fate:[5,11]}),
  'sweets-jar':candyJar(1.3,0xff5aa5,{load:'sweet'}),
  balloon:balloon(1.1,0x057cff,{ml:560,runny:1}),
  egg:prop(.031,.038,.07,.12,0xffd23c,'shell',{limit:2.9,fate:[1,7],ml:20,runny:.5}),
  // The tray only exists in the hand and on the rack. On the ledge it leaves
  // six loose eggs behind.
  eggs:prop(.1,.031,.5,.1,0xb9a68c,'card'),
  melon:prop(.121,.121,3.8,.14,0x53b839,'rind',{limit:4.2,fate:[3,11],ml:90,runny:1}),
  fruit:prop(.064,.064,3.8/7,.08,0xeb2d31,'rind'),
};
// Vessels of one shape share their broken pieces.
export const pieces={};
for(const shape of Object.keys(profiles)){
  pieces[shape]=brokenParts(shape,matter[shape]).map(part=>{
    const key=shape+'-'+part.name, {size,material,color}=part;
    matter[key]={...prop(Math.min(size.x,size.z)/2,size.y/2,part.mass,.16,color,material),part};
    return key;
  });
}
export const secondary=type=>type==='fruit'||!!matter[type].part;
// Props that come in a new colour every time.
export const palettes={'paint-bottle':colors,jug:colors,balloon:colors,'slime-jar':[0x53e01c,0xff3fae,0x2ec4ff,0xa04dff]};
