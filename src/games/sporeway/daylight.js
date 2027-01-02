import { Vector4 } from 'three';
import { ease } from './layout.js';
import { levels } from './levels.js';

// Six stops per valley. However many visits a valley gets, together they pass
// through all of them. Coordinates are slopes toward a sky at z = -1, then
// amber, darkness and ground mist. One row for each entry of `maps`.
const skies=[
  // The ocean opens at dusk, sinks into a starry night and wakes at dawn.
  [[-.16,.045,.88,.24,.34],[-.12,.030,1,.52,.46],[-.08,.012,.55,.92,.58],
   [-.04,.05,.20,1,.50],[.04,.03,.55,.68,.70],[.12,.075,1,.18,.30]],
  [[-.64,.59,.22,0,.17],[-.5,.42,.39,.06,.18],[-.39,.32,.49,.12,.38],
   [-.29,.17,.96,.17,.24],[-.2,.011,.74,.63,.41],[-.13,-.17,.04,1,.31]],
  // A great moon climbs out of the flowers and over the hollow.
  [[-.50,.11,.85,.34,.40],[-.44,.20,.45,.62,.45],[-.36,.33,.12,.90,.50],
   [-.27,.42,.04,.92,.85],[-.18,.47,.08,.88,.60],[-.06,.53,.02,1,.34]],
  // The sun stays low behind the clocks all day and sets at the last one.
  [[-.46,.12,.72,.10,.55],[-.40,.24,.25,0,.30],[-.33,.33,.10,0,.20],
   [-.25,.24,.42,.02,.24],[-.17,.13,.88,.14,.34],[-.09,.035,1,.62,.44]],
  // The sun goes down behind the village at once, and the lamps take over.
  [[-.17,.285,.92,.10,.22],[-.165,.215,1,.44,.34],[-.13,.07,.62,.80,.46],
   [-.02,-.10,.10,1,.52],[.05,.02,.50,.72,.66],[.16,.20,.70,.14,.34]],
  // Last embers, then the long night of the northern lights, then a rose dawn.
  [[-.46,.02,1,.72,.30],[-.40,-.02,.45,.92,.24],[-.20,-.09,.10,1,.20],
   [.14,-.07,.20,.97,.30],[.30,.0,.85,.66,.36],[.40,.05,1,.20,.30]],
];

// Between which two stops it rains in each valley. The meadow and the
// lake stay dry, over the ice it always snows a little.
const showers=[3,1,2,-1,2,-1];
const visits=map=>Math.ceil((levels.length-map)/skies.length);

export function daylight(){
  return {x:0,y:0,amber:0,dark:0,mist:0,rain:0,homes:0,festival:0,phase:0};
}

export function advanceLight(s,dt){
  const {world,level,arrived,folk,clock}=s;
  const {light:d,map,time}=world,v=world.villages[map];
  const count=visits(map),visit=Math.floor(level/skies.length)%count;
  // Drift while building, then follow the last travellers to the next
  // stop. On a fast finish the celebration completes the transition.
  const t=Math.min(1,clock/35);
  const goal=.55*t+.45*arrived/folk.length;
  const follow=dt?Math.min(goal,d.phase+.17*dt):0;
  d.phase=Math.max(follow,ease(s.cheer/2.8));
  const day=ease(d.phase),stops=skies[map],at=(visit+day)*(stops.length-1)/count;
  const i=Math.min(stops.length-2,Math.floor(at)),a=stops[i],b=stops[i+1],f=at-i,r=1-f;
  d.x=a[0]*r+b[0]*f;
  d.y=a[1]*r+b[1]*f;
  d.amber=a[2]*r+b[2]*f;
  d.dark=a[3]*r+b[3]*f;
  const wet=Math.floor((showers[map]+.5)*count/(stops.length-1));
  const shower=visit===wet?ease(day/.26)*ease((1-day)/.32):0;
  d.rain=shower*(.81+.16*Math.sin(.71*time)+.03*Math.sin(time*2.3));
  d.mist=Math.min(1,(a[4]*r+b[4]*f)*(.92+.08*Math.cos(.24*time))+.29*d.rain);
  const step=1-Math.exp(-dt*3.7);
  d.homes+=(Math.min(12,v.count)-d.homes)*step;
  d.festival+=(+v.celebrated-d.festival)*step;
}

export function skyUniforms(){
  return {sunPath:{value:new Vector4()},weather:{value:new Vector4()}};
}

export function lightScene(s,u){
  const d=s.world.light;
  u.sunPath.value.set(d.x,d.y,d.amber,d.dark);
  u.weather.value.set(d.rain,d.mist,d.homes,d.festival);
  u.night.value=d.dark+(1-d.dark)*d.rain*.48;
  u.harvest.value=d.amber*(1-.72*d.rain);
}
