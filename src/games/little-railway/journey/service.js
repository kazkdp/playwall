import {MathUtils} from 'three';

const ease=MathUtils.smoothstep;
export const colours=[0xc96c39,0x419b91,0xd09737,0xb85e6b,0x6889ac,0xb69075];

// A shuffled cast shared by every destination this session. Don't repeat
// a costume or profile on adjoining calls, even across the bag boundary.
export function bookings(random=Math.random){
 let cast=[],previous;
 function next(){
   if(!cast.length)cast=Array.from({length:24},(_,i)=>i);
   const choices=cast.filter(i=>Math.floor(i/6)!==previous?.role&&i%6!==previous?.coat);
   const pool=choices.length?choices:cast;
   const i=pool[Math.floor(random()*pool.length)];
   cast.splice(cast.indexOf(i),1);
   return previous={role:Math.floor(i/6),coat:i%6,size:.83+.17*random()};
 }
 function dress(seat){
   const profile=next();
   seat.role=profile.role;
   seat.size=profile.size;
   seat.colour.setHex(colours[profile.coat]).multiplyScalar(.51);
   return profile;
 }
 return (riders,world,round)=>{
   if(!riders)return {kind:'quiet'};
   const home=world==='Windroot'&&(round===2||round>2&&random()<.38);
   const fresh=!riders.assigned;
   if(fresh){
     // Assign both possible travellers behind the shutter. The second
     // can step off next time without changing costume between laps.
     for(const s of riders.seats)s.profile=dress(s);
     riders.assigned=true;
   }
   // A person who just boarded gets to travel on the following circuit.
   const seat=riders.seats.find(s=>!s.booked&&(!home||fresh||s.occupied));
   if(!seat||(!home&&round!==1&&random()<.29))return {kind:'quiet'};
   const leaving=home||(fresh?random()<.52:seat.occupied);
   const profile=seat.profile;
   seat.booked=true;
   seat.occupied=leaving;
   seat.leave=leaving?0:1;
   const companion=home?{coat:(profile.coat+3)%6,role:(profile.role+1)%4,size:.81+random()*.16}:null;
   return {kind:home?'home':leaving?'alight':'board',seat,profile,companion};
 };
}

// Same clock as the train doors. The guest is out of the window before
// stepping onto the platform and seated again before departure.
export function exchange(call,age){
 if(!call?.seat)return;
 if(call.party)for(const other of call.party)exchange(other,age);
 age-=call.delay??0;
 const {seat,kind}=call;
 seat.leave=kind==='board'?1-ease(age,1.32,2.02):ease(age,-.68,.38);
 seat.occupied=seat.leave<1;
 if(kind==='home')call.light=ease(age,8.3,8.78);
}

// Reserve the other aisle seat for the next stop on two-trip services.
// Windroot's first train changes behind the shutter, so both can be used.
export function company(riders,{call,tide},round,random=Math.random){
 if(!riders||tide||round%8===7||round%8===0||call.kind==='home'||call.kind==='quiet'||
    call.mail==='send'||call.mail==='receive')return;
 const rush=round===1||random()<.62;
 if(!rush)return;
 call.waiting=1+Math.floor(random()*3);
 call.party=[];
 const candidates=[riders.spare];
 if(round===1||round%2===0)candidates.push(...riders.seats);
 for(const seat of candidates){
   if(!seat||seat.booked)continue;
   seat.booked=true;
   const profile=seat.profile??seat;
   call.party.push({seat,profile,kind:seat.occupied?'alight':'board'});
 }
 // Outbound walkers clear the doorway before the queue moves in.
 const line=[call,...call.party].sort((a,b)=>Number(a.kind==='board')-Number(b.kind==='board'));
 line.forEach((guest,i)=>{
   const crossing=.43+i*(1.42/Math.max(1,line.length-1));
   guest.delay=crossing-(guest.kind==='board'?1.36:.37);
 });
}
