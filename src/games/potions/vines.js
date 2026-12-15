// Shared centre lines for the growing wood, the butterfly perches and pollen.
// The first centimetres stay flush with the frame until clear of the rack.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';

import { BRUSH, brush } from './proximity.js';
import { WINDOW_LIGHT } from './lighting.js';

const { sin, cos, PI, min, max } = Math;
const view = new Vector3(), offset = new Vector3();
const fade = d => min(1,max(0,d));

// In wall space, the Home ring sits just beyond the right edge and is
// clamped to 0.85–1.40 m above the floor by PlayWall. Use its existing lane.
export function homeLane(w,space) {
  const centre = -(space?.floorY ?? -1.4);
  return new Vector3(w*.5+.045,min(1.4,max(.85,centre))-centre,0);
}

function clearance(target, eye, distance) {
  if (target.z===10) return 1;
  offset.subVectors(target,eye);
  const along = min(distance,max(0,offset.dot(view)));
  return fade((offset.addScaledVector(view,-along).length()-.093)/.14);
}

// Fade room effects on the sight line to either held bottle, even if the
// butterfly or light passes well in front of the pouring hand.
export function clearView(p, {head,left,right,home,wallSize}) {
  // Fade before an airborne object behind the frame could appear outside
  // the portal on a sideways lean. Use one head-centred scale for both eyes.
  let aperture = 1;
  if (p.z<0 && wallSize) {
    const eye=head.value;
    if (eye.z<=0) return 0;
    const k=eye.z/(eye.z-p.z);
    const x=eye.x+(p.x-eye.x)*k, y=eye.y+(p.y-eye.y)*k;
    const gap=min(wallSize.value.x*.5-Math.abs(x),wallSize.value.y*.5-Math.abs(y));
    aperture=fade((gap-.012)/.042);
    if (!aperture) return 0;
  }
  const distance = p.distanceTo(head.value);
  if (distance < .23) return 0;
  view.subVectors(p,head.value).divideScalar(distance);
  const lane = home && p.z>0 ? fade((Math.hypot(p.x-home.value.x,p.y-home.value.y)-.10)/.09) : 1;
  return aperture * lane * fade((distance-.23)/.29) * clearance(left.value,head.value,distance)
    * clearance(right.value,head.value,distance);
}

const tau = 2*PI;

export function gardenPaths(w, h, space) {
  const reach = space?.scanned ? min(.64, space.z1*.34) : .49;
  const home = homeLane(w,space);
  const paths = [];
  for (const side of [-1,1]) {
    const edge = max(.41,w*.5);
    const outside = side < 0 ? -space?.x0 : space?.x1;
    const spread = space?.scanned ? max(.19,min(.44,outside-edge-.06)) : .29;
    const high = max(.21, h*.34, side>0 ? home.y+.29 : 0);
    const low = min(-.21, -h*.37, side>0 ? home.y-.27 : 0);
    const top = min(max(h*.46+.16,high+.12), (space?.ceilY ?? 1.2)-.045);
    const bottom = max(min(-h*.45-.15,low-.13), (space?.floorY ?? -1.4)+.12);
    const a = side < 0 ? -.046 : .02;
    // An asymmetric coil, an offshoot carrying a pendant flower, and a sill runner.
    const curve = points => new CatmullRomCurve3(points.map(([x,y,z]) =>
      new Vector3(side*(edge+x*spread), y, z*reach)));
    const crown = curve([
      [(.455*w-edge)/spread,.38*h,.028], [-.03,high+.02,.078],
      [.19,high+a,.19],[.46,high+.037+a,.31],[.65,top-.04,.47],
      [.91,top,.61],[1,top-.068,.77],[.85,top-.133,.85],
      [.66,top-.10,.89],[.71,top-.052,.92],
    ]);
    const fork = crown.getPointAt(.33);
    const tassel = curve([
      [(Math.abs(fork.x)-edge)/spread,fork.y,fork.z/reach],
      [.40,high+.005+a,.48],[.32,high-.046+a,.71],
      [.18,high-.018+a,.85],[.03,high-.068+a,.96],[.05,high-.105+a,1],
    ]);
    const sill = curve([
      [(.39*w-edge)/spread,-.438*h,.037],[0,low,.063],[.31,low-.019,.19],
      [.58,bottom+.025,.26],[.84,bottom+.085,.36],[.79,bottom+.134,.51],
      [.61,bottom+.102,.62],[.66,bottom+.058,.65],
    ]);
    paths.push({ side, crown, tassel, sill });
  }
  return paths;
}

// Evaluate the same wind at a leaf, its branch and a resting insect.
export function sway(point, time, amount, magic) {
  const wind = point.x < 0 ? magic.lean.value.x : magic.lean.value.y;
  point.x += amount*(.029*wind+.004*sin(time*1.27+point.y*7));
  point.y += amount*(.009*wind+.003*sin(time*1.65+point.z*6));
  brush(point,magic,.045*amount);
  return point;
}

export function growGarden(room, paths, magic) {
  const xyz = [], centres = [], rgb = [], motion = [], veins = [], indices = [];
  const shade = new Color();
  // Motion delays in the second and third ranges use the same joints as
  // the original growth, gated by a completed emerald or magenta bottle.
  let channel=0;
  // Position is the fully open vertex. Each leaf and petal expands from its
  // own joint, while stem rings expand from a continuous moving tip.
  function vertex(p, base, hex, light, start, span, wind, glow=0, s=0, t=-1) {
    veins.push(s,t);
    xyz.push(p.x,p.y,p.z);
    centres.push(base.x,base.y,base.z);
    shade.setHex(hex).multiplyScalar(light);
    rgb.push(shade.r,shade.g,shade.b);
    motion.push(start+channel,span,wind,glow);
  }
  function surface(cols, rows, write) {
    const offset = xyz.length/3;
    for (let j=0; j<=rows; j++) for (let i=0; i<=cols; i++) {
      write(i/cols,j/rows);
      if (i && j) {
        const p=offset+j*(cols+1)+i, a=p-cols-2;
        indices.push(a,a+1,p,a,p,p-1);
      }
    }
  }
  function leaf(base, dir, size, delay, wind, seed) {
    const across = new Vector3(-dir.y,dir.x,0).normalize();
    const hue = [0x8fbd32,0x4a9938,0xb3c945,0x318457][seed%4];
    surface(4,6,(u,t)=>{
      const s = u*2-1;
      const breadth = (.31+.12*(1-t))*Math.pow(sin(t*PI),.8);
      const p = base.clone().addScaledVector(dir,t*size).addScaledVector(across,s*breadth*size);
      p.z += size*(.2*sin(t*PI)-.095*Math.abs(s)*sin(t*PI));
      p.y -= .16*size*t*t;
      const l = (.46+.48*t)*(s===0 ? 1.32 : 1+.22*s);
      vertex(p,base,hue,l,delay,.064,wind,0,s,t);
    });
  }
  function bell(base, size, delay, wind, hue) {
    // Swept fluted corolla with five turned-out points and gold stamens.
    surface(15,5,(u,t)=>{
      const a=tau*u, fold=cos(a*5);
      const rad = size*(.09+.33*sin(PI*t*.86)+.20*t**6)*(1+.13*fold);
      const p = base.clone();
      p.x += rad*cos(a);
      p.y -= size*t*(.91+.18*fold*t*t);
      p.z += rad*sin(a)+size*.18*t;
      vertex(p,base,t>.96 ? 0xffdaac : hue,.5+.54*t+.19*fold,delay,.09,wind,.28+t*.44);
    });
    for (let i=-1; i<=1; i++) {
      surface(3,3,(u,t)=>{
        const p = base.clone(), radius = size*(t===2/3 ? .074 : .024);
        p.x += size*t*i*.17+radius*cos(u*tau);
        p.y -= size*(t===2/3 ? 1.14 : 1.28*t)*(1-.07*Math.abs(i));
        p.z += size*.31*t+radius*sin(u*tau);
        vertex(p,base,0xffbc43,1.4,delay+.025,.065,wind,1);
      });
    }
  }
  for (const {side,crown,tassel,sill} of paths) {
    const fork=crown.getPointAt(.55);
    const shoot=new CatmullRomCurve3([[0,0,0],[.03,.04,.075],[-.026,.086,.17],
      [-.057,.047,.237],[-.023,.015,.28],[.011,.042,.27]].map(([x,y,z])=>
        new Vector3(fork.x+x*side,fork.y+y,fork.z+z)));
    for (const [path,begin,end,radius,count] of [
      [crown,0,.66,.009,17],[tassel,.25,.89,.005,10],[sill,.12,.79,.007,13],
      [shoot,.40,.86,.004,8],
    ]) {
      channel=path===shoot ? 2 : 0;
      const growth = t => begin+(end-begin)*t;
      const wind = t => path===shoot ? .55+.45*t : path===tassel ? .33+.67*t : t;
      const frames = path.computeFrenetFrames(64,false);
      surface(5,64,(u,t)=>{
        const i=Math.round(t*64), base=path.getPointAt(t);
        const a=tau*u, r=radius*(1-.89*t)*(1+.09*sin(3*a+19*t));
        const p=base.clone().addScaledVector(frames.normals[i],r*cos(a))
          .addScaledVector(frames.binormals[i],r*sin(a));
        vertex(p,base,0x83a234,.6+.36*(p.y-base.y)/r+.15*(p.z-base.z)/r,
          growth(t),.046,wind(t));
      });
      for (let j=1; j<=count; j++) {
        const t=j/(count+1), p=path.getPointAt(t), tangent=path.getTangentAt(t);
        const sign=j%2 ? -side : side;
        const dir=new Vector3(-tangent.y*sign,tangent.x*sign,.4*sin(j*5)).normalize();
        leaf(p,dir,(.061+.022*sin(j*4.2))*(1-.4*t),growth(t)+.013,wind(t),j);
        if (path!==shoot && j%5===1) {
          channel=4;
          bell(p,.043,growth(t)+.024,wind(t),0xf83286);
          channel=0;
        }
        if (j%5===3 && path!==tassel) {
          bell(p,.032,growth(t)+.035,wind(t),j%2 ? 0xff4579 : 0x9261ff);
        }
      }
      if (path!==crown) {
        bell(path.getPointAt(1),path===sill ? .038 : .056,end+.025,1,side<0 ? 0xff3582 : 0x9265ff);
      }
    }
  }
  const geometry = new BufferGeometry();
  for (const [key,data,size] of [['position',xyz,3],['vein',veins,2],['joint',centres,3],['tint',rgb,3],['motion',motion,4]]) {
    geometry.setAttribute(key,new Float32BufferAttribute(data,size));
  }
  geometry.setIndex(indices);
  const mat = new ShaderMaterial({
    uniforms:magic, side:DoubleSide,
    vertexShader:`
      attribute vec3 joint, tint;
      attribute vec2 vein;
      attribute vec4 motion;
      ${WINDOW_LIGHT}
      ${BRUSH}
      uniform float growth, pulse, bloom, sprout;
      uniform vec2 lean;
      uniform vec3 enchant, head;
      varying vec3 colour;
      varying float opened;
      varying vec2 leafUV;
      void main() {
        leafUV=vein;
        float start=mod(motion.x,2.);
        opened = smoothstep(start,start+motion.y,growth);
        if(motion.x>=4.) opened*=smoothstep(start,start+motion.y,bloom);
        else if(motion.x>=2.) opened*=smoothstep(start-.38,start-.15,sprout);
        vec3 p = mix(joint, position, opened);
        float flex = motion.z;
        // Hidden branches still have zero radius. Keep every ring on its
        // moving centre line, including the first opening of each offshoot.
        float breeze=joint.x<0. ? lean.x : lean.y;
        p.xy += flex*vec2(.029*breeze+.004*sin(time*1.27+joint.y*7.),
                          .009*breeze+.003*sin(time*1.65+joint.z*6.));
        p = brushed(p,.045*flex);
        p.z += opened*flex*(position.y-joint.y)*breeze*.28;

        float wave = exp(-110.*pow(abs(start-1.2*(1.-pulse)),2.))*pulse;
        colour = tint*windowLight(joint) + (motion.w*.23+wave*.34)*enchant + motion.w*vec3(.15,.047,.012);
        opened *= smoothstep(.17,.31,distance(head,p));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float frost;
      varying vec3 colour;
      varying float opened;
      varying vec2 leafUV;
      void main() {
        if (opened < .03) discard;
        vec3 c=colour;
        if(leafUV.y>=0.) {
          float rib=abs(leafUV.x);
          float vein=abs(fract(5.*leafUV.y-1.2*rib)-.5);
          float line=1.-smoothstep(.01,.09,min(rib,vein+.024));
          c*=.71+.26*leafUV.y;
          c+=vec3(.26,.23,.033)*line*(1.-rib);
          float rim=smoothstep(.65,1.,rib+.08*sin(57.*leafUV.y));
          c=mix(c,vec3(.50,.91,1.),frost*(.11+.49*rim+.23*line));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const vines = new Mesh(geometry,mat);
  vines.name = 'Bellflower vines';
  room.add(vines);
}
