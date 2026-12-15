import {bramble,sunset,poweredBase} from './fleet.js';

// Short synthesised voices use PlayWall's existing mixer, no looped files.
export function trainSound(sfx){
 const bell=(f,at,peak)=>{
   sfx.tone({f,d:1.1,a:.003,at,peak});
   sfx.tone({f:f*2.69,d:.31,a:.003,at,peak:peak*.32});
 };
 function signal(name,short){
   if(name===bramble){
     bell(1047,0,.049);
     if(!short){bell(1319,.16,.039);bell(1568,.38,.029)}
   }else{
     // A breathy, paired country horn, with a short scoop on attack.
     for(const f of [349,440]){
       sfx.tone({type:'triangle',f:f*.972,f2:f,d:short?.28:.65,a:.048,peak:.041});
       sfx.tone({f:f*2,d:short?.17:.42,a:.058,peak:.009});
     }
     sfx.noise({f:810,f2:540,d:.26,a:.039,peak:.013});
   }
 }
 function platform(name){
   if(name===sunset){
     sfx.noise({f:1630,f2:490,d:.43,a:.043,peak:.029});
     for(const [i,f] of [659,784,988,784].entries())bell(f,1.21+i*.16,.024);
     sfx.noise({f:510,f2:1020,d:.36,a:.042,peak:.019,at:2.05});
   }else bell(784,0,.026);
 }
 function roll(name,from,to,z,spatial=false){
   const tram=name===bramble;
   // Two wheelsets crossing the same joint. Vary the spacing with speed
   // and let the small timber clicks recede as the train enters the wall.
   const spacing=tram?.233:.335;
   const volume=.11+.89*Math.max(0,Math.min(1,(z+2.5)/2.7));
   if(spatial){
     // The loose brass bell still catches on the occasional joint.
     const crossing=Math.floor(to/(spacing*7));
     if(tram&&crossing!==Math.floor(from/(spacing*7)))bell([784,988,1175,1319][crossing&3],.06,.017);
     return;
   }
   for(const axle of [0,poweredBase]){
     const i=Math.floor((to-axle)/spacing);
     if(i===Math.floor((from-axle)/spacing))continue;
     const gain=volume*(axle?.68:1);
     const f=tram?(axle?465:328):(axle?212:160);
     sfx.tone({f,f2:f*.55,d:tram?.074:.102,type:'triangle',peak:.038*gain});
     sfx.noise({f:tram?1750:890,f2:370,d:.058,peak:.035*gain});
     if(tram&&!axle){
       sfx.tone({f:655+35*Math.sin(i*5),d:.055,at:.036,peak:.016*gain});
       if(i%7===0)bell([784,988,1175,1319][(i/7)&3],.06,.017*gain);
     }
   }
 }
 function answer(){
   bell(659,.18,.027);
   bell(988,.62,.021);
 }
 function footsteps(count){
   // Brief, muffled wooden footfalls between the door sounds.
   for(let i=0;i<2+count;i++){
     sfx.noise({f:480+i%2*130,f2:185,d:.087,a:.009,at:.51+i*.31,peak:.009});
   }
 }
 return {signal,platform,roll,answer,footsteps};
}
