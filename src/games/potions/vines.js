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
    // Roots stay on the original vines. New growth travels down the sides
    // of the play area, above and below the Home ring and outside the rack.
    const far = space?.scanned ? min(1.22,space.z1*.58) : .83;
    const limit = space?.scanned ? outside : edge+.69;
    const outer = min(edge+.58,limit-.15);
    const inner = min(outer,max(.51,edge+.085));
    const shoot = (parent,upper) => {
      const root = parent.getPointAt(.5);
      const end = far*(upper ? .89 : 1)*(side<0 ? 1 : .94);
      const yMin = upper ? max(.21,home.y+.25) : (space?.floorY ?? -1.4)+.15;
      const yMax = upper ? (space?.ceilY ?? 1.2)-.15 : min(-.21,home.y-.25);
      if (yMin>yMax || outer<.49 || end-root.z<.23) return null;
      const points=[root];
      for (let i=1;i<=8;i++) {
        const t=i/8, phase=t*tau+.51*side;
        const x=inner+(outer-inner)*(.5-.44*cos(phase*1.37));
        const rise=upper ? .095*sin(phase)-.12*t : .093*cos(phase)-.20*t;
        points.push(new Vector3(side*x,min(yMax,max(yMin,root.y+rise)),root.z+(end-root.z)*t));
      }
      return new CatmullRomCurve3(points);
    };
    // Start at floor level below the side roots. The centre stays bare
    // even in the narrowest play box. The far end turns up into a fern.
    const floor=space?.floorY ?? -1.4;
    const deep=space?.scanned ? min(1.96,space.z1-.18) : 1.14;
    const near=max(.51,w*.5-.16);
    const farX=min(limit-.13,edge+.48);
    const ground=[];
    if(farX>=near && floor<-.32) for(let i=0;i<=18;i++) {
      const t=i/18;
      const curl=.5-.45*cos(t*tau*1.9+.48*side);
      const x=near+(farX-near)*curl;
      const y=floor+.019+.016*sin(PI*t*5)**2+.24*t**12;
      ground.push(new Vector3(side*x,y,.17+(deep-.17)*t));
    }
    const root=ground.length ? new CatmullRomCurve3(ground) : null;
    paths.push({ side, crown, tassel, sill, root, runner:shoot(sill,false), garland:shoot(crown,true) });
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

export function growGarden(room, paths, magic, atlas) {
  const xyz = [], centres = [], rgb = [], motion = [], veins = [], indices = [];
  const shade = new Color();
  // Delay bands select the growth driver. Base, emerald, magenta and
  // level-earned growth share the same joints and wind.
  let channel=0, flower=-1;
  // Position is the fully open vertex. Each leaf and petal expands from its
  // own joint, while stem rings expand from a continuous moving tip.
  function vertex(p, base, hex, light, start, span, wind, glow=0, s=0, t=-1) {
    veins.push(s,t);
    xyz.push(p.x,channel===8 ? max(magic.floorY.value+.002,p.y) : p.y,p.z);
    centres.push(base.x,base.y,base.z);
    shade.setHex(hex).multiplyScalar(light);
    rgb.push(shade.r,shade.g,shade.b);
    motion.push(start+channel,span,wind,flower>=0 ? 2+flower : glow);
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
  // Fold a tuft around its stem. Negative vein Y below -1 selects the
  // botanical atlas so the new shoots share the frame's painted species.
  function tuft(base,tile,size,angle,yaw,delay,wind) {
    surface(4,4,(u,v)=>{
      const x=(u-.5)*size, y=(v-.29)*size;
      const z=size*(.19*sin(PI*u)*sin(PI*v)-.15*(v-.29));
      const dx=x*cos(angle)-y*sin(angle);
      const p=base.clone();
      p.x+=dx*cos(yaw)+z*sin(yaw);
      p.y+=x*sin(angle)+y*cos(angle);
      p.z+=z*cos(yaw)-dx*sin(yaw);
      const s=(tile%2+.014+u*.972)/2;
      const t=(1-Math.floor(tile/2)+.014+v*.972)/2;
      vertex(p,base,0xffffff,.61+.38*v,delay,.058,wind,0,s,-2-t);
    });
  }
  for (const {side,crown,tassel,sill,runner,garland,root} of paths) {
    const fork=crown.getPointAt(.55);
    const shoot=new CatmullRomCurve3([[0,0,0],[.03,.04,.075],[-.026,.086,.17],
      [-.057,.047,.237],[-.023,.015,.28],[.011,.042,.27]].map(([x,y,z])=>
        new Vector3(fork.x+x*side,fork.y+y,fork.z+z)));
    for (const [path,begin,end,radius,count] of [
      [crown,0,.66,.009,17],[tassel,.25,.89,.005,10],[sill,.12,.79,.007,13],
      [shoot,.40,.86,.004,8],
      [root,0,.87,.011,21],
      [runner,side<0 ? 0 : .032,.82,.008,15],
      [garland,side>0 ? .14 : .20,.88,.006,13],
    ]) {
      if (!path) continue;
      const floor=path===root, earned=floor || path===runner || path===garland;
      channel=floor ? 8 : earned ? 6 : path===shoot ? 2 : 0;
      const growth = t => begin+(end-begin)*t;
      const wind = t => floor ? .08+.60*t**8 : earned ? .5+.5*t : path===shoot ? .55+.45*t : path===tassel ? .33+.67*t : t;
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
        if (floor) {
          const dir=new Vector3(sign,.60+.34*cos(4*j),.32*sin(j)).normalize();
          leaf(p,dir,.086+.021*cos(j),growth(t)+.01,wind(t),j);
          if(j%2) tuft(p,j%6===5 ? 3 : 2,.13+.036*cos(2*j),.27*sin(j),.84*cos(j),growth(t)+.018,wind(t));
          if(j===2 || j===6 || j===10) {
            // The flower remembers its potion even after the next rack arrives.
            flower=(j-2)/2+Number(side>0);
            const bud=p.clone();
            bud.y+=.093;
            surface(4,3,(u,v)=>{
              const at=p.clone().lerp(bud,v), point=at.clone();
              point.x+=.003*cos(tau*u);
              point.z+=.003*sin(tau*u);
              vertex(point,p,0x90cb46,.8,growth(t)+.02,.062,wind(t));
            });
            bell(bud,.058,growth(t)+.078,wind(t),0xffffff);
            flower=-1;
          }
          continue;
        }
        const dir=new Vector3(-tangent.y*sign,tangent.x*sign,.4*sin(j*5)).normalize();
        leaf(p,dir,(.061+.022*sin(j*4.2))*(1-.4*t),growth(t)+.013,wind(t),j);
        if (earned && j%2===1) {
          const hanging=path===garland;
          const tile=hanging ? (j%6===3 ? 1 : 0) : (j%6===5 ? 3 : 2);
          const angle=(hanging ? PI : 0)+side*.62*sin(3.7*j);
          tuft(p,tile,.119+.026*cos(j*4+side),angle,.91*sin(2*j+side),growth(t)+.027,wind(t));
        }
        if (!earned && path!==shoot && j%5===1) {
          channel=4;
          bell(p,.043,growth(t)+.024,wind(t),0xf83286);
          channel=0;
        }
        if (j%5===3 && path!==tassel) {
          bell(p,.032,growth(t)+.035,wind(t),j%2 ? 0xff4579 : 0x9261ff);
        }
      }
      if (path!==crown && !floor) {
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
    uniforms:{...magic,botanical:{value:atlas}}, side:DoubleSide,
    vertexShader:`
      attribute vec3 joint, tint;
      attribute vec2 vein;
      attribute vec4 motion;
      ${WINDOW_LIGHT}
      ${BRUSH}
      uniform float growth, pulse, bloom, sprout, season, roots, floorY;
      uniform vec3 keepsakes[6];
      uniform vec2 lean;
      uniform vec3 enchant, head, left, right;
      varying vec3 colour;
      varying float opened;
      varying vec2 leafUV;
      float bottleClearance(vec3 p, vec3 bottle) {
        if(bottle.z==10.) return 1.;
        vec3 line=bottle-head;
        float u=clamp(dot(p-head,line)/max(.001,dot(line,line)),0.,1.);
        return smoothstep(.09,.19,length(p-head-u*line));
      }
      void main() {
        leafUV=vein;
        float start=mod(motion.x,2.);
        float progress=motion.x>=8. ? roots : motion.x>=6. ? season : growth;
        opened = smoothstep(start,start+motion.y,progress);
        vec3 dye=vec3(1.);
        if(motion.w>=2.) {
          vec3 flower=keepsakes[int(motion.w-2.)];
          opened*=min(1.,length(flower));
          if(vein.y<0. && tint.b>.3) dye=flower;
        }
        if(motion.x>=6.) {
          opened*=smoothstep(.24,.42,distance(joint,head))
              *bottleClearance(joint,left)*bottleClearance(joint,right);
        }
        else if(motion.x>=4.) opened*=smoothstep(start,start+motion.y,bloom);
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

        if(motion.x>=8.) p.y=max(p.y,floorY+.002);
        float wave = exp(-110.*pow(abs(start-1.2*(1.-pulse)),2.))*pulse;
        float glow=motion.w<2. ? motion.w : .33;
        colour = dye*tint*windowLight(joint) + (glow*.23+wave*.34)*enchant + glow*vec3(.15,.047,.012);
        opened *= smoothstep(.17,.31,distance(head,p));
        gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform float frost;
      uniform sampler2D botanical;
      varying vec3 colour;
      varying float opened;
      varying vec2 leafUV;
      void main() {
        if (opened < .03) discard;
        vec3 c=colour;
        if(leafUV.y < -1.5) {
          vec4 plant=texture2D(botanical,vec2(leafUV.x,-2.-leafUV.y));
          if(plant.a<.46) discard;
          c*=plant.rgb;
        } else if(leafUV.y>=0.) {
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
