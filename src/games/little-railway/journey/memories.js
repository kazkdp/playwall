// Keep only finished events. Closing the game midway through a stop
// must never deliver the post or light an empty cottage.
const key='playwall.little-railway.stories.v1';
export function memories(storage){
 let home=false,post=0,tracks=0;
 try{
   storage??=globalThis.localStorage;
   const saved=JSON.parse(storage?.getItem(key)??'null');
   home=saved?.home===true;
   if(saved?.post===1||saved?.post===2)post=saved.post;
   if(saved?.tracks===1||saved?.tracks===-1)tracks=saved.tracks;
 }catch{/* A private browser can still remember the current session. */}
 function save(){
   try{storage?.setItem(key,JSON.stringify({home,post,tracks}))}catch{/* Storage unavailable or full. */}
 }
 return {
   plan(world,round,moment){
     const {call}=moment;
     if(world==='Windroot')moment.gardenHome=home;
     if(world==='Lantern Marsh'&&round%2===0&&!post)call.mail='send';
     if(world==='Honeywind Hills'&&post)call.mail=post===1?'receive':'shelf';
     if(world==='Starfall Summit')moment.tracks=tracks;
   },
   complete(moment){
     const {call}=moment;
     if(!home&&call.kind==='home'&&call.light===1){home=true;save()}
     if(post===0&&call.mail==='send'&&call.age>=1.62){post=1;save()}
     if(post===1&&call.mail==='receive'&&call.age>=5.64){post=2;save()}
     if(moment.crossed&&tracks!==moment.side){tracks=moment.side;save()}
   }
 };
}
