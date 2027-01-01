import { Vector4 } from 'three';
import { ease } from './layout.js';

// Six stops per valley, shared by the five adjoining crossings. Coordinates
// are slopes toward a sky at z = -1, then amber, darkness and ground mist.
const skies=[
  // The ocean opens at dusk, sinks into a starry night and wakes at dawn.
  [[-.16,.045,.88,.24,.34],[-.12,.030,1,.52,.46],[-.08,.012,.55,.92,.58],
   [-.04,.05,.20,1,.50],[.04,.03,.55,.68,.70],[.12,.075,1,.18,.30]],
  [[-.64,.59,.22,0,.17],[-.5,.42,.39,.06,.18],[-.39,.32,.49,.12,.38],
   [-.29,.17,.96,.17,.24],[-.2,.011,.74,.63,.41],[-.13,-.17,.04,1,.31]],
  // A great moon climbs out of the flowers and over the hollow.
  [[-.50,.11,.85,.34,.40],[-.44,.20,.45,.62,.45],[-.36,.33,.12,.90,.50],
   [-.27,.42,.04,.92,.85],[-.18,.47,.08,.88,.60],[-.06,.53,.02,1,.34]],
  [[-.63,.16,.54,.11,.51],[-.51,.37,.18,0,.23],[-.41,.65,.06,0,.1],
   [-.29,.5,.23,0,.14],[-.21,.29,.73,.08,.17],[-.14,.073,1,.35,.36]],
];

export function daylight(){
  return {x:0,y:0,amber:0,dark:0,mist:0,rain:0,homes:0,festival:0,phase:0};
}

export function advanceLight(s,dt){
  const {world,level,arrived,folk,clock}=s;
  const {light:d,map,time}=world,v=world.villages[map];
  const i=level%5,a=skies[map][i],b=skies[map][i+1];
  // Drift while building, then follow the last travellers to the next
  // stop. On a fast finish the celebration completes the transition.
  const t=Math.min(1,clock/35);
  const goal=.55*t+.45*arrived/folk.length;
  const follow=dt?Math.min(goal,d.phase+.17*dt):0;
  d.phase=Math.max(follow,ease(s.cheer/2.8));
  const f=ease(d.phase),r=1-f;
  d.x=a[0]*r+b[0]*f;
  d.y=a[1]*r+b[1]*f;
  d.amber=a[2]*r+b[2]*f;
  d.dark=a[3]*r+b[3]*f;
  const shower=s.def.mood==='rain'?ease(f/.26)*ease((1-f)/.32):0;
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

// Applied to sky pixels only. Distant pinpricks are filtered to avoid
// subpixel flicker when the player's head moves.
export const skyLight=`
  vec3 skyColour(vec3 sky,vec3 ray,vec3 source,float moon){
    float arc=max(0.,dot(ray,source));
    float horizon=1.-smoothstep(.01,.54,abs(ray.y));
    float warm=sunPath.z*(1.-weather.x);
    vec3 dusk=mix(vec3(.23,.097,.265),vec3(1.36,.49,.123),horizon);
    sky=mix(sky,dusk,warm*(.31+.38*horizon));
    float stars=smoothstep(.48,.97,sunPath.w);
    sky=mix(sky,vec3(.008,.014,.073)+vec3(.104,.068,.163)*horizon,.77*stars);
    if(stars>.001){
      vec2 uv=ray.xy*32.;
      vec2 cell=floor(uv);
      float k=fract(52.982*fract(dot(cell,vec2(.06711,.00584))));
      float radius=length(fract(uv)-.5);
      float aa=clamp(fwidth(uv.x),.038,.29);
      sky+=vec3(.74,.91,1.)*stars*step(.83,k)*smoothstep(0.,.14,ray.y)*(.8+.2*cos(clock*1.7+94.*k))
        *(.045/aa)*(1.-smoothstep(.0,aa*1.3,radius));
    }
    vec3 glow=mix(vec3(1.2,.71,.23),vec3(.38,.55,1.),moon);
    sky+=glow*pow(arc,38.)*(.65+.3*warm);
    sky+=mix(vec3(2.,1.5,.62),vec3(1.1,1.3,1.6),moon)*smoothstep(.997,.9976,arc);
    float cloud=.5+.5*sin(13.*ray.x+7.*ray.y+.15*clock+sin(19.*ray.y));
    return mix(sky,vec3(.22,.32,.44)*(.68+.34*cloud)*(1.-.63*night),weather.x*.79);
  }
`;

// Mist hugs terrain, never a full-screen transparent layer.
export const groundMist=`
  vec3 lowMist(vec3 c,vec3 p,float base){
    float roll=.5+.5*sin(4.*p.x+2.8*p.z+.31*clock+sin(5.*p.z+.15*clock));
    float density=weather.y*smoothstep(.24,1.84,-p.z)*
      (1.-smoothstep(.0,.35+.29*roll,abs(p.y-base)));
    return mix(c,mix(vec3(.76,.85,.73),vec3(.23,.31,.61),night),density*(.18+.35*roll));
  }
`;
