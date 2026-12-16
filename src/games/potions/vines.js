// Shared centre lines for the growing wood, the butterfly perches and pollen.
// The first centimetres stay flush with the frame until clear of the rack.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';

import { VINE_COUNT, homeClearance, sideShoots, HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { VineRoute } from './vine-routes.js';
import { GUST, gustAt } from './breeze.js';
import { BRUSH, brush } from './proximity.js';
import { WINDOW_LIGHT } from './lighting.js';

const { sin, cos, PI, min, max } = Math;
const view = new Vector3(), offset = new Vector3();
const fade = d => min(1,max(0,d));

// In wall space, the Home ring sits just beyond the right edge and is
// clamped to 0.85–1.40 m above the floor by PlayWall. Use its existing lane.
export function homeLane(w,space) {
  const centre = -(space?.floorY ?? -1.4);
  return new Vector3(w*.5+.045,min(1.4,max(.85,centre))-centre,.055);
}

function clearance(target, eye, distance) {
  if (target.z===10) return 1;
  offset.subVectors(target,eye);
  const along = min(distance,max(0,offset.dot(view)));
  return fade((offset.addScaledVector(view,-along).length()-.093)/.14);
}

// Fade room effects on the sight line to either held bottle, even if the
// butterfly or light passes well in front of the pouring hand.
export function clearView(p, {head,left,right,home,homeReach,wallSize}) {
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
  const lane = home ? homeClearance(p,head.value,home.value,homeReach?.value) : 1;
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
    const top = min(max(h*.46+.16,high+.12), (space?.ceilY ?? 1.2)-.065);
    const a = side < 0 ? -.046 : .02;
    // An asymmetric coil, an offshoot carrying a pendant flower, and a hanging side stem.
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
    const trailing = crown.getPointAt(.625);
    const drape = curve([
      [(Math.abs(trailing.x)-edge)/spread,trailing.y,trailing.z/reach],
      [.99,top-.08,.71],[1.22,high,.80],[1.17,high-.025,.91],
      [1.20,max(side>0 ? home.y+.235 : .04,high-.21),1.04],
    ]);
    const shoots=sideShoots(w,space,side,home,crown).map(({points,...spec})=>({
      ...spec,path:new CatmullRomCurve3(points.map(p=>new Vector3(...p))),
    }));
    // If a scan leaves no outward clearance, keep a short pendant
    // inside the existing crown on that side. Never push past the scan.
    if(!shoots.length) {
      const fork=.6875;
      const short=[fork,.79,.91,1].map((v,i)=>{
        const q=crown.getPointAt(v);
        q.y-=.021*i;
        return q;
      });
      shoots.push({slot:Number(side>0),fork,path:new CatmullRomCurve3(short),compact:true});
    }
    for(const shoot of shoots) if(shoot.slot>=0) {
      shoot.route=new VineRoute(w,h,side,crown,shoot);
      shoot.begin=shoot.route.split;
      shoot.end=1;
    }
    paths.push({side,crown,tassel,drape,shoots});
  }
  return paths;
}

// Evaluate the same wind at a leaf, its branch and a resting insect.
export function sway(point, time, amount, magic, joint=point) {
  const wind = (joint.x < 0 ? magic.lean.value.x : magic.lean.value.y)
    +gustAt(magic.front.value,joint.x,joint.z);
  const rise=point.y-joint.y;
  point.x += amount*(.014*wind+.0016*sin(time*1.27+joint.y*7));
  point.y += amount*(.005*wind+.001*sin(time*1.65+joint.z*6));
  brush(point,magic,.045*amount);
  point.z+=amount*rise*wind*.105;
  return point;
}

export function growGarden(room, paths, magic, atlas, bark) {
  const xyz = [], centres = [], rgb = [], motion = [], veins = [], indices = [];
  const shade = new Color(), dew=[];
  // Delay bands select the growth driver. Base, emerald, magenta and
  // level-earned growth share the same joints and wind.
  let channel=0, slot=-1, distance=0, stripe=0, weight=0;
  const pathsUV=[];
  // Base growth, season and eight independently fed shoots. Each surface
  // starts at its first row. All later rows open at the same time or later.
  const queues=Array.from({length:2+VINE_COUNT},()=>[]);
  // Position is the fully open vertex. Each leaf and petal expands from its
  // own joint, while stem rings expand from a continuous moving tip.
  function vertex(p, base, hex, light, start, span, wind, glow=0, s=0, t=-1) {
    veins.push(s,t);
    xyz.push(p.x,p.y,p.z);
    centres.push(base.x,base.y,base.z);
    shade.setHex(hex).multiplyScalar(light);
    rgb.push(shade.r,shade.g,shade.b);
    motion.push(start+channel,span,wind,glow);
    pathsUV.push(slot,distance,stripe,weight);
  }
  function surface(cols, rows, write) {
    const offset = xyz.length/3, first=indices.length;
    for (let j=0; j<=rows; j++) for (let i=0; i<=cols; i++) {
      write(i/cols,j/rows);
      if (i && j) {
        const p=offset+j*(cols+1)+i, a=p-cols-2;
        indices.push(a,a+1,p,a,p,p-1);
      }
    }
    const driver=channel<6 ? 0 : slot<0 ? 1 : slot+2;
    queues[driver].push({start:motion[4*offset]-channel,first,end:indices.length});
  }
  function leaf(base, dir, size, delay, wind, seed, catchDew=false) {
    const across = new Vector3(-dir.y,dir.x,0).normalize();
    const hue = [0x87ae3f,0x39843c,0xa1b946,0x297451][seed%4];
    surface(4,6,(u,t)=>{
      const s = u*2-1;
      const breadth = (.29+.095*(1-t))*Math.pow(sin(t*PI),.8);
      const p = base.clone().addScaledVector(dir,t*size).addScaledVector(across,s*breadth*size);
      p.z += size*sin(t*PI)*(.19-.105*Math.abs(s)+.075*s*sin(seed+t*3));
      p.x += size*.069*sin(PI*t)*sin(seed);
      p.y -= .16*size*t*t;
      if(catchDew && t===1 && s===0) {
        dew.push({tip:p,joint:base,wind,ready:delay+.064,season:channel===6,slot,weight});
      }
      const l = (.46+.48*t)*(s===0 ? 1.32 : 1+.22*s);
      vertex(p,base,hue,l,delay,.064,wind,0,s,t);
    });
  }
  function bell(base, size, delay, wind, hue, sleeping=false) {
    // Swept fluted corolla with five turned-out points and gold stamens.
    surface(15,5,(u,t)=>{
      const a=tau*u, fold=cos(a*5);
      const rad = size*(.09+.33*sin(PI*t*.86)+.20*t**6)*(1+.13*fold);
      const p = base.clone();
      p.x += rad*cos(a);
      p.y -= size*t*(.91+.18*fold*t*t);
      p.z += rad*sin(a)+size*.18*t;
      vertex(p,base,t>.96 ? 0xffdaac : hue,.5+.54*t+.19*fold,delay,.09,wind,.28+t*.44,0,sleeping ? -5-t : -1);
    });
    for (let i=-1; i<=1; i++) {
      surface(3,3,(u,t)=>{
        const p = base.clone(), radius = size*(t===2/3 ? .074 : .024);
        p.x += size*t*i*.17+radius*cos(u*tau);
        p.y -= size*(t===2/3 ? 1.14 : 1.28*t)*(1-.07*Math.abs(i));
        p.z += size*.31*t+radius*sin(u*tau);
        vertex(p,base,0xffbc43,1.4,delay+.025,.065,wind,1,1,sleeping ? -5-t : -1);
      });
    }
  }
  // Fold a tuft around its stem. Negative vein Y below -1 selects the
  // botanical atlas so the new shoots share the frame's painted species.
  function tuft(base,tile,size,angle,yaw,delay,wind) {
    surface(4,4,(u,v)=>{
      const x=(u-.5)*size*(.56+.44*min(1,v*4)), y=(v-.055)*size;
      const z=size*(.19*sin(PI*u)*sin(PI*v)-.15*(v-.055));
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
  for (const {side,crown,tassel,drape,shoots} of paths) {
    const fork=crown.getPointAt(.55);
    const shoot=new CatmullRomCurve3([[0,0,0],[.03,.04,.075],[-.026,.086,.17],
      [-.057,.047,.237],[-.023,.015,.28],[.011,.042,.27]].map(([x,y,z])=>
        new Vector3(fork.x+x*side,fork.y+y,fork.z+z)));
    for (const [path,begin,end,radius,count,branch] of [
      [crown,0,.66,.021,17],[tassel,.25,.89,.006,10],[drape,.46,.79,.007,13],
      [shoot,.40,.86,.004,8],
      ...shoots.map(b=>[b.path,b.begin,b.end,b.slot>=0 ? .011 : .008,b.compact ? 0 : 15,b]),
    ]) {
      const earned=!!branch;
      const route=branch?.route;
      const stem=route ?? path;
      channel=earned ? 6 : path===shoot ? 2 : 0;
      slot=branch?.slot ?? -1;
      const growth=t=>begin+(end-begin)*t;
      const pivot=branch?.fork ?? (path===shoot ? .55 : path===tassel ? .33 : path===drape ? .625 : 0);
      const wind=t=>pivot+(1-pivot)*t;
      const rings=route ? 128 : 64;
      const frames=stem.computeFrenetFrames(rings,false);
      // Continuous rings from socket to tip. Cache the centre and
      // tangent frame per row instead of resampling for each vertex.
      const centre=new Vector3();
      surface(route ? 7 : 6,rings,(u,t)=>{
        const i=Math.round(t*rings);
        if(!u) stem.getPointAt(t,centre);
        const local=route ? route.roomFraction(t) : t;
        distance=t;
        weight=route ? local*local : 0;
        const trunk=route && t<route.split;
        const a=tau*u+(route ? 1.3*sin(7*t+.47*slot)+5*t : 0);
        stripe=1.05+.89*cos(a*2+8*t+1.6*sin(5*t));
        // A small knot and a changing cross-section keep the exposed wood
        // from looking like a bundle of parallel tubes.
        const knot=route ? .22*max(0,cos(38*t+slot*3.7))**6 : 0;
        const girth=route ? .95+.10*sin(18*t+slot*4)+knot-.035*(slot%3) : 1;
        const r=radius*girth*(route ? 1-.29*t-.46*local : 1-.96*t)
          *(1+.13*sin(3*a+19*t)+.07*cos(a+13*t));
        const p=centre.clone().addScaledVector(frames.normals[i],r*cos(a))
          .addScaledVector(frames.binormals[i],r*sin(a));
        const colour=trunk ? 0x916140 : local<.25 ? 0x674527 : local<.53 ? 0x55612b : 0x668637;
        vertex(p,centre,colour,.69+.31*(p.y-centre.y)/r+.18*(p.z-centre.z)/r+.065*sin(4*a+13*t),
          route ? t : growth(t),route ? .015 : .046,route ? route.flex(t) : wind(t),0,
          route ? u : 0,route ? -7-t : -1);
      });
      stripe=0;
      if(route) {
        weight=0;
        // Sprout two small leaves from one joint just below the fork.
        // Both inherit the joint's growth and flex, including during a gust.
        const d=route.split*(.54+.13*sin(2.2*slot));
        distance=d;
        const p=route.getPointAt(d);
        for(let j=0;j<2;j++) {
          const dir=new Vector3(side*(j?.82:.24),j?-.42:.91,.45).normalize();
          leaf(p,dir,j?.038:.053,d+.013,route.flex(d),slot+j);
        }
      }
      for (let j=1; j<=count; j++) {
        const t=j/(count+1), p=path.getPointAt(t), tangent=path.getTangentAt(t);
        const sign=j%2 ? -side : side;
        distance=growth(t);
        weight=route ? t*t : 0;
        const dir=new Vector3(-tangent.y*sign,tangent.x*sign,.4*sin(j*5)).normalize();
        const catchDew=(branch?.upper || path===tassel) && (j===5 || j===9);
        leaf(p,dir,(.061+.022*sin(j*4.2))*(1-.4*t),growth(t)+.013,wind(t),j,catchDew);
        if (earned && j%2===1) {
          const hanging=branch.upper;
          const accent=(j+Math.round(16*branch.fork))%6===0;
          const tile=hanging ? (accent ? 1 : 0) : (accent ? 3 : 2);
          const angle=(hanging && tile===0 ? PI : 0)+side*.62*sin(3.7*j);
          tuft(p,tile,.089+.022*cos(j*4+side),angle,.91*sin(2*j+side),growth(t)+.027,wind(t));
        }
        if (!earned && path!==shoot && j%5===1) {
          channel=4;
          bell(p,.043,growth(t)+.024,wind(t),0xf83286);
          channel=0;
        }
        if (j%5===3 && path!==tassel) {
          bell(p,.032,growth(t)+.035,wind(t),j%2 ? 0xff4579 : 0x9261ff,true);
        }
      }
      distance=1;
      weight=route ? 1 : 0;
      if(branch?.slot>=0) {
        // A growing bud caps the hanging stem when the harvest has gone.
        const tip=path.getPointAt(1);
        for(const s of [-1,1]) leaf(tip,new Vector3(.74*s,-.72,-.33).normalize(),
          s<0?.029:.021,end+.012,wind(1),s+2);
        continue;
      }
      if(path===crown) {
        const tip=path.getPointAt(1);
        for(const s of [-1,1]) leaf(tip,new Vector3(.47*s,1,.31*s).normalize(),
          s<0?.032:.022,end+.016,wind(1),s+2);
      } else {
        bell(path.getPointAt(1),path===drape ? .038 : .056,end+.025,1,side<0 ? 0xff3582 : 0x9265ff);
      }
    }
  }
  const geometry = new BufferGeometry();
  for (const [key,data,size] of [['position',xyz,3],['vein',veins,2],['joint',centres,3],['tint',rgb,3],['motion',motion,4],['routeUV',pathsUV,4]]) {
    geometry.setAttribute(key,new Float32BufferAttribute(data,size));
  }
  geometry.setIndex(indices);
  // Growth is permanent for this visit. Append only newly opening parts
  // to one draw. The shader still handles each hinge, spell and fade.
  const buffer=geometry.index;
  let original=buffer.array.slice(), used=0;
  for(const q of queues) q.sort((a,b)=>b.start-a.start);
  function reveal() {
    if(!original) return;
    const before=used;
    for(let i=0;i<queues.length;i++) {
      const q=queues[i];
      const progress=i===0 ? magic.growth.value : i===1 ? magic.season.value
        : magic.unfurled.value[i-2];
      // The first stem ring has delay zero. A dormant vine must not
      // submit its entire tube just because that ring exists.
      if(progress<=0) continue;
      while(q.length && q.at(-1).start<=progress+.00001) {
        const {first,end}=q.pop();
        buffer.array.set(original.subarray(first,end),used);
        used+=end-first;
      }
    }
    if(used===before) return;
    geometry.setDrawRange(0,used);
    buffer.addUpdateRange(before,used-before);
    buffer.needsUpdate=true;
    if(used===original.length) original=null;
  }
  geometry.setDrawRange(0,0);
  reveal();
  const mat = new ShaderMaterial({
    uniforms:{...magic,botanical:{value:atlas},bark:{value:bark}}, side:DoubleSide,
    vertexShader:`
      attribute vec3 joint, tint;
      attribute vec2 vein;
      attribute vec4 motion;
      attribute vec4 routeUV;
      uniform vec4 sap[${VINE_COUNT}];
      uniform float sapActive;
      uniform float unfurled[${VINE_COUNT}], load[${VINE_COUNT}];
      ${WINDOW_LIGHT}
      ${BRUSH}
      ${GUST}
      ${HOME_VERTEX}
      uniform float growth, pulse, bloom, sprout, season;
      uniform vec2 lean;
      uniform vec3 enchant, head, left, right;
      uniform float homeReach;
      varying vec3 colour,lightInGrain;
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
        float progress=motion.x>=6. ? season : growth;
        int slot=int(routeUV.x);
        if(slot>=0) progress=unfurled[slot];
        opened = smoothstep(start,start+motion.y,progress);
        // A single indexed lookup keeps even neighbouring streams
        // independent. The bright core leads a slower coloured afterglow.
        vec3 sapLight=vec3(0.);
        if(slot>=0) {
          vec4 packet=sap[slot];
          float fibre=smoothstep(1.16,1.87,routeUV.z);
          float stain=(.009+.109*fibre)*(1.-smoothstep(.23,.68,routeUV.y));
          sapLight=packet.rgb*stain;
          if(sapActive>.5 && packet.w>=0.) {
            float delta=packet.w-routeUV.y;
            float lit=smoothstep(-.015,.016,delta);
            float front=1.-smoothstep(.006,.054,abs(delta));
            float trail=lit*(1.-smoothstep(.05,.36,delta));
            float thread=lit*(1.-smoothstep(1.,1.64,packet.w));
            float glint=.82+.18*sin(33.*routeUV.y-5.*time+float(slot));
            sapLight+=packet.rgb*(front*(.52+.89*fibre)+trail*(.17+.52*fibre)
              +thread*(.089+.31*fibre*glint));
            sapLight+=vec3(.64,.54,.31)*fibre*front*front;
          }
        }
        if(motion.x>=6.) {
          opened*=smoothstep(.24,.42,distance(joint,head))
              *bottleClearance(joint,left)*bottleClearance(joint,right);
        }
        else if(motion.x>=4.) opened*=smoothstep(start,start+motion.y,bloom);
        else if(motion.x>=2.) opened*=smoothstep(start-.38,start-.15,sprout);
        // Reserve the approach to Home even when the hand pushes a leaf.
        float lane=length(vec3(joint.xy-home.xy,max(0.,joint.z-.36)));
        float gap=.146+.17*homeReach;
        opened*=smoothstep(gap,gap+.096,lane);
        vec3 p = mix(joint, position, opened);
        float flex = motion.z;
        // Hidden branches still have zero radius. Keep every ring on its
        // moving centre line, including the first opening of each offshoot.
        float gust=gustAt(joint);
        float breeze=(joint.x<0. ? lean.x : lean.y)+gust;
        // The lip folds in first. Stamens tuck up inside the cup and
        // the bases stay fixed, including while a flower is still opening.
        float ember=0.;
        if(vein.y<=-5. && vein.y>-7.) {
          leafUV=vec2(0.,-1.);
          float v=-vein.y-5.;
          float phase=dot(joint,vec3(5.1,3.8,2.6));
          float rest=smoothstep(.35,.96,sin(.41*time+phase));
          rest*=1.-.76*abs(gust);
          vec3 local=p-joint;
          local.xz*=1.-rest*smoothstep(.12,1.,v)*.84;
          local.y*=1.-rest*(.09+.41*vein.x);
          local.x+=gust*.16*local.y;
          p=joint+local;
          ember=(.12+.88*rest)*sin(3.14159*v)*(.83+.17*sin(time*2.+phase));
        }
        p.xy += flex*vec2(.014*breeze+.0016*sin(time*1.27+joint.y*7.),
                          .005*breeze+.001*sin(time*1.65+joint.z*6.));
        p = brushed(p,.045*flex);
        if(slot>=0) p.y-=.026*load[slot]*routeUV.w;

        float wave = exp(-110.*pow(abs(start-1.2*(1.-pulse)),2.))*pulse;
        float glow=motion.w;
        lightInGrain=sapLight;
        colour = tint*windowLight(joint) + glow*vec3(.15,.047,.012);
        if(slot<0) colour+=(glow*.23+wave*.34)*enchant;
        else colour*=1.-.46*min(1.,max(max(sapLight.r,sapLight.g),sapLight.b));
        colour+=vec3(.72,.24,.056)*ember;
        opened *= smoothstep(.17,.31,distance(head,p));
        gl_Position = gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform float frost;
      uniform sampler2D botanical,bark;
      varying vec3 colour,lightInGrain;
      varying float opened;
      varying vec2 leafUV;
      void main() {
        if (opened < .03 || inHomeView()) discard;
        vec3 c=colour;
        if(leafUV.y<=-7.) {
          float v=-7.-leafUV.y;
          vec3 grain=texture2D(bark,vec2(leafUV.x+.064*sin(24.*v),v*2.8)).rgb;
          c*=mix(.14+grain*1.44,vec3(.88),smoothstep(.29,.64,v));
        } else if(leafUV.y < -1.5) {
          vec4 plant=texture2D(botanical,vec2(leafUV.x,-2.-leafUV.y));
          if(plant.a<.46) discard;
          c*=plant.rgb;
        } else if(leafUV.y>=0.) {
          float rib=abs(leafUV.x);
          float vein=abs(fract(5.*leafUV.y-1.2*rib)-.5);
          float line=1.-smoothstep(.01,.09,min(rib,vein+.024));
          c*=.67+.25*leafUV.y+.068*sin(leafUV.y*29.+rib*11.);
          c+=vec3(.062,.048,.009)*smoothstep(.67,1.,rib);
          c+=vec3(.14,.115,.02)*line*(1.-rib);
          float rim=smoothstep(.65,1.,rib+.08*sin(57.*leafUV.y));
          c=mix(c,vec3(.50,.91,1.),frost*(.068+.28*rim+.12*line));
        }
        gl_FragColor=vec4(c+lightInGrain,1.);
        #include <colorspace_fragment>
      }`,
  });
  const vines = new Mesh(geometry,mat);
  vines.name = 'Bellflower vines';
  room.add(vines);
  return {dew,reveal};
}
