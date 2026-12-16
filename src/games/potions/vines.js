// Shared centre lines for the growing wood, the butterfly perches and pollen.
// The first centimetres stay flush with the frame until clear of the rack.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';

import { crownPaths, plantCrown } from './crown.js';
import { Curve } from 'three';
import { VINE_COUNT, homeClearance, roomSpread, sideShoots, HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { botany, BLADE } from './vine-botany.js';
import { seatVines, vineBounds, WOOD_RINGS } from './vine-seat.js';
import { VineRoute } from './vine-routes.js';
import { GUST, gustAt, tipWave } from './breeze.js';
import { BRUSH, brush } from './proximity.js';
import { ORCHARD_SPILL } from './oak-material.js';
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
const crownRings=64;
const crownNode=t=>Math.round(t*crownRings)/crownRings;
const tasselFork=crownNode(.33), sproutFork=crownNode(.55);

export function gardenPaths(w, h, space, grotto=true) {
  const depth = space?.scanned ? min(.64,space.z1*.46) : .49;
  const home = homeLane(w,space);
  const paths = [];
  for (const side of [-1,1]) {

    const outside = side < 0 ? -space?.x0 : space?.x1;
    const limit=space?.scanned ? outside-.132 : Infinity;
    const reach=limit<.47 ? min(.155,depth) : depth;
    const edge=min(max(.41,w*.5),limit-.045);
    const spread=space?.scanned ? min(.44,(limit-edge)/1.25) : .29;
    const ceiling=(space?.ceilY??1.2)-.115;
    const high = min(ceiling-.028,max(.21, h*.34, side>0 ? home.y+.29 : 0));
    const top = min(max(h*.46+.16,high+.12), ceiling);
    const a = side < 0 ? -.046 : .02;
    // An asymmetric coil, an offshoot carrying a pendant flower, and a hanging side stem.
    const curve = points => new CatmullRomCurve3(points.map(([x,y,z]) =>
      new Vector3(side*(edge+x*spread), min(ceiling,y), z*reach)));
    const crown = curve([
      [(min(.455*w,limit)-edge)/spread,.38*h,.028], [-.03,high+.02,.078],
      [.19,high+a,.19],[.46,high+.037+a,.31],[.65,top-.04,.47],
      [.91,top,.61],[1,top-.068,.77],[.85,top-.133,.85],
      [.66,top-.10,.89],[.71,top-.052,.92],
    ]);
    const fork = crown.getPointAt(tasselFork);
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
    const shoots=sideShoots(w,space,side,home,crown,grotto).map(({points,...spec})=>({
      ...spec,path:new CatmullRomCurve3(points.map(p=>new Vector3(...p))),
    }));
    // If a scan leaves no outward clearance, keep a short pendant
    // inside the existing crown on that side. Never push past the scan.
    if(!shoots.length) {
      const fork=.6875;
      const short=[fork,.79,.91,1].map((v,i)=>{
        const q=crown.getPointAt(v);
        q.y-=min(.018*i,.038);
        q.z=min(q.z,max(.024,space.z1-.229));
        return q;
      });
      shoots.push({slot:Number(side>0),fork,path:new CatmullRomCurve3(short),compact:true});
    }
    for(const shoot of shoots) if(shoot.slot>=0) {
      shoot.route=new VineRoute(w,h,side,crown,shoot,grotto);
      shoot.begin=shoot.route.split;
      shoot.end=1;
    }
    paths.push({side,crown,tassel,drape,shoots,limit,ceiling});
  }
  return paths;
}

// Evaluate the same wind at a leaf, its branch and a resting insect.
export function sway(point, time, amount, magic, joint=point) {
  let wind = (joint.x < 0 ? magic.lean.value.x : magic.lean.value.y)
    +gustAt(magic.front.value,joint.x,joint.z);
  const grotto=magic.grotto?.value;
  if(grotto) wind=min(1.25,max(-1.25,wind));
  const rise=point.y-joint.y;
  const flutter=grotto && joint!==point ? tipWave(time,joint,wind)*amount : 0;
  point.x += amount*(.014*wind+.0016*sin(time*1.27+joint.y*7));
  point.y += amount*(.005*wind+.001*sin(time*1.65+joint.z*6));
  brush(point,magic,(grotto ? .029 : .045)*amount);
  point.y+=flutter;
  point.z+=amount*rise*wind*.105-.53*flutter;
  return point;
}

export function growGarden(room, paths, magic, bark, space) {
  const xyz = [], centres = [], rgb = [], motion = [], veins = [], indices = [];
  const shade = new Color(), dew=[];
  const grotto=magic.grotto?.value ?? true;
  const barkTint=new Color(grotto?0x845935:0x955437),olive=new Color(0x66672d);
  const green=new Color(0x66903c),blend=new Color();
  const smooth=t=>fade(t)**2*(3-2*fade(t));
  // Delay bands select the growth driver. Base, emerald, magenta and
  // level-earned growth share the same joints and wind.
  let channel=0, slot=-1, distance=0, stripe=0, weight=0;
  const pathsUV=[],bindings=[],roots=[];
  const flora=botany(surface,vertex,grotto);
  const spread=roomSpread(space,magic.home.value);
  function leaf(p,dir,size,delay,wind,...rest) {
    const length=spread(p,size,wind,dir);
    if(length>=.014) return flora.leaf(p,dir,length,delay,wind,...rest);
  }
  function bell(p,size,delay,wind,...rest) {
    const length=spread(p,size,wind);
    if(length>=.015) flora.bell(p,length,delay,wind,...rest);
  }
  function curl(p,dir,size,delay,wind,id) {
    const length=spread(p,size,wind);
    if(length>=.026) flora.curl(p,dir,length,delay,wind,id);
  }
  // Base growth, season and eight independently fed shoots. Each surface
  // starts at its first row. All later rows open at the same time or later.
  const queues=Array.from({length:2+VINE_COUNT},()=>[]);
  // Position is the fully open vertex. Each leaf and petal expands from its
  // own joint, while stem rings expand from a continuous moving tip.
  function vertex(p, base, hex, light, start, span, wind, glow=0, s=0, t=-1) {
    veins.push(s,t);
    xyz.push(p.x,p.y,p.z);
    centres.push(base.x,base.y,base.z);
    if(hex.isColor) shade.copy(hex); else shade.setHex(hex);
    shade.multiplyScalar(light);
    rgb.push(shade.r,shade.g,shade.b);
    motion.push(start+channel,span,wind,glow);
    pathsUV.push(slot,distance,stripe,weight);
  }
  function surface(cols, rows, write, pointed=false) {
    const offset = xyz.length/3, first=indices.length;
    for (let j=0; j<=rows; j++) for (let i=0; i<=cols; i++) {
      write(i/cols,j/rows);
      if (i && j) {
        const p=offset+j*(cols+1)+i, a=p-cols-2;
        indices.push(a,a+1,p);
        if(!pointed || j<rows) indices.push(a,p,p-1);
      }
    }
    const driver=channel<6 ? 0 : slot<0 ? 1 : slot+2;
    // Only submit the first few centimetres of a new shoot. Chunks
    // share their boundary ring, including across the fitted split.
    const chunk=grotto && !pointed && veins[2*offset+1]<=-7 ? 8 : rows;
    for(let row=0;row<rows;row+=chunk) {
      const start=motion[4*(offset+row*(cols+1))]-channel;
      queues[driver].push({start,first:first+row*cols*6,end:min(indices.length,first+(row+chunk)*cols*6)});
    }
  }
  for (const {side,crown,tassel,drape,shoots,limit,ceiling} of paths) {
    const fork=crown.getPointAt(sproutFork);
    const shoot=new CatmullRomCurve3([[0,0,0],[.03,.04,.075],[-.026,.086,.17],
      [-.057,.047,.237],[-.023,.015,.28],[.011,.042,.27]].map(([x,y,z])=>
        new Vector3(side*min(limit,side*fork.x+x),min(ceiling,fork.y+y),
          fork.z+z*(space?.scanned ? min(1,max(.1,(space.z1-.112-fork.z)/.28)) : 1))));
    let sprig=0;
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
      const pivot=branch?.fork ?? (path===shoot ? sproutFork : path===tassel ? tasselFork : path===drape ? .625 : 0);
      const wind=t=>pivot+(1-pivot)*t;
      const seed=++sprig*71+(side>0 ? 13 : 0);
      // Match the fork and all 15 leaf joints exactly, even on short
      // pendants where a uniform step could jump across a tight bend.
      const first=xyz.length/3;
      const rings=route ? WOOD_RINGS+(branch.compact ? 24 : 64) :
        path===crown ? crownRings : branch ? 64 : path===tassel ? 33 : path===drape ? 42 : 36;
      const parameter=i=>!route ? i/rings : i<WOOD_RINGS ? i*route.split/WOOD_RINGS :
        route.distanceAt((i-WOOD_RINGS)/(rings-WOOD_RINGS));
      const samples=new Curve();
      samples.getTangentAt=(t,out)=>stem.getTangentAt(parameter(t*rings),out);
      const frames=samples.computeFrenetFrames(rings,false);
      // Continuous rings from socket to tip. Cache the centre and
      // tangent frame per row instead of resampling for each vertex.
      const centre=new Vector3();
      const sides=route ? 7 : 6;
      surface(sides,rings,(u,v)=>{
        const i=Math.round(v*rings), t=parameter(i);
        if(!u) stem.getPointAt(t,centre);
        const local=route ? route.roomFraction(t) : t;
        distance=t;
        weight=route ? local*local : 0;
        const trunk=route && t<route.split;
        const helix=grotto ? .36*sin(seed+11*t)+.47*sin(seed*.4+4*t) : 0;
        const a=tau*u+helix+(route ? 1.3*sin(7*t+.47*slot)+5*t : .52*sin(4*t));
        stripe=1.05+.89*cos(a*2+8*t+1.6*sin(5*t));
        // A small knot and a changing cross-section keep the exposed wood
        // from looking like a bundle of parallel tubes.
        const knot=route ? .22*max(0,cos(38*t+slot*3.7))**6 : 0;
        const girth=route ? .95+.10*sin(18*t+slot*4)+knot-.035*(slot%3) : 1;
        const node=local*(count+1);
        const collar=trunk ? 0 : max(0,1-Math.abs(node-Math.round(node))*(grotto?3.6:6));
        const bulb=grotto ? 1+.14*collar*(1+.64*cos(a+seed+node))
          +.47*smooth((local-.945)/.04)-.58*smooth((local-.976)/.024) : 1;
        const r=radius*bulb*girth*(1+.138*collar*collar)*(route ? 1-.29*t-.46*local : 1-.96*t)
          *(1+.13*sin(3*a+19*t)+.07*cos(a+13*t));
        const p=centre.clone().addScaledVector(frames.normals[i],r*cos(a))
          .addScaledVector(frames.binormals[i],r*sin(a));
        const colour=grotto ? blend.copy(barkTint)
          .lerp(olive,smooth(route ? (t-route.split*.72)/(.28*route.split+.29*(1-route.split)) : .35+t*2.3))
          .lerp(green,smooth((local-.21)*1.53)) : trunk ? 0x86563c : local<.23 ? 0x765134 : local<.48 ? 0x596136 : 0x59823c;
        vertex(p,centre,colour,.69+.31*(p.y-centre.y)/r+.18*(p.z-centre.z)/r+.065*sin(4*a+13*t),
          route ? t : growth(t),route ? .015 : .046,route ? route.flex(t) : wind(t),0,
          u,-7-t);
      });
      stripe=0;
      if(route) {
        weight=0;
        // Sprout two small leaves from one joint just below the fork.
        // Both inherit the joint's growth and flex, including during a gust.
        const leafStart=xyz.length/3;
        const d=parameter(Math.round(WOOD_RINGS*(.54+.13*sin(2.2*slot))));
        distance=d;
        const p=route.getPointAt(d);
        for(let j=0;j<2;j++) {
          const dir=new Vector3(side*(j?.82:.24),j?-.42:.91,.45).normalize();
          leaf(p,dir,j?.038:.053,d+.013,route.flex(d),slot+j,j===1);
        }
        bindings.push({route,first,end:first+WOOD_RINGS*(sides+1),leaves:leafStart,leafEnd:xyz.length/3});
      }
      for (let j=1; j<=count; j++) {
        const row=j/(count+1);
        const segments=route ? rings-WOOD_RINGS : rings;
        // Move a node and its collar together. Always land on a sampled ring.
        const t=grotto ? Math.round(row*segments)/segments : path===crown ? crownNode(row) : row;
        const p=path.getPointAt(t), tangent=path.getTangentAt(t);
        const sign=j%2 ? -side : side;
        distance=growth(t);
        weight=route ? t*t : 0;
        // Turn successive pairs around the branch. Avoid a row of flat,
        // alternating silhouettes or identical arrangements on either side.
        const id=seed+j, roll=grotto ? .94*sin(2.4*id)+.39*cos(9*t+seed) : .86*sin(2.4*id);
        const dir=new Vector3(-tangent.y*sign,tangent.x*sign,0);
        if(dir.lengthSq()<.01) dir.set(sign,0,0);
        dir.normalize().applyAxisAngle(tangent,roll).addScaledVector(tangent,.28);
        dir.y-=.22;
        dir.normalize();
        const catchDew=(branch?.upper || path===tassel) && (j===5 || j===9);
        if(catchDew) {
          dir.y=-Math.abs(dir.y)*.71-.27;
          dir.normalize();
        }
        const size=((grotto && earned ? .091 : .079)+.016*sin(id*3.7))*(1-.34*t);
        const delay=growth(t)+.013, small=!catchDew && (id%5===1 || t>.86);
        const tip=leaf(p,dir,size,delay,wind(t),id,small);
        if(catchDew && tip) dew.push({tip,joint:p,wind:wind(t),ready:delay+.079,season:earned,slot,weight});
        if(earned && id%3===1 && j<count) {
          const other=dir.clone().applyAxisAngle(tangent,2.19).normalize();
          leaf(p,other,size*(grotto ? .75 : .62),delay+.014,wind(t),id+5,true);
        }
        if(earned && j===6+seed%5) {
          const out=new Vector3(-dir.x,.23+.4*sin(id),.54).normalize();
          curl(p,out,.073,delay+.016,wind(t),id);
        }
        if (!earned && path!==shoot && j%6===1) {
          channel=4;
          bell(p,.041,growth(t)+.024,wind(t),id);
          channel=0;
        } else if ((j===3+seed%4 && path!==tassel && path!==shoot) ||
                   (j===10+seed%3 && (branch?.upper || path===crown))) {
          bell(p,.038+.007*sin(id*8),growth(t)+.028,wind(t),id,true);
        }
      }
      distance=1;
      weight=route ? 1 : 0;
      if(branch?.slot>=0) {
        // A growing bud caps the hanging stem when the harvest has gone.
        const tip=path.getPointAt(1);
        for(const s of [-1,1]) leaf(tip,new Vector3(.74*s,-.72,-.33).normalize(),
          s<0?.029:.021,end+.012,wind(1),s+2,true);
        continue;
      }
      if(path===crown) {
        if(grotto) roots.push({first,end:xyz.length/3,side,kind:'side',flex:1});
        const tip=path.getPointAt(1);
        for(const s of [-1,1]) leaf(tip,new Vector3(.47*s,1,.31*s).normalize(),
          s<0?.032:.022,end+.016,wind(1),s+2,true);
      } else {
        bell(path.getPointAt(1),path===drape ? .038 : .056,end+.017,1,seed);
      }
    }
  }
  slot=-1;
  distance=stripe=weight=0;
  const {x:w,y:h}=magic.wallSize.value;
  for(const stem of crownPaths(w,h,space,magic.home.value,grotto)) {
    channel=stem.kind==='wall' ? 0 : 6;
    const first=xyz.length/3;
    plantCrown(stem,surface,vertex,{leaf,bell,curl});
    if(grotto && !stem.parent) roots.push({
      first,end:xyz.length/3,side:stem.side,kind:stem.kind,flex:stem.flex(1),
    });
  }
  const geometry = new BufferGeometry();
  for (const [key,data,size] of [['position',xyz,3],['vein',veins,2],['joint',centres,3],['tint',rgb,3],['motion',motion,4],['routeUV',pathsUV,4]]) {
    geometry.setAttribute(key,new Float32BufferAttribute(data,size));
  }
  geometry.setIndex(indices);
  vineBounds(geometry);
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
    uniforms:{...magic,bark:{value:bark}}, side:DoubleSide,
    defines:grotto ? {GROTTO:1} : {},
    vertexShader:`
      #ifdef GROTTO
        ${ORCHARD_SPILL}
      #endif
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
      uniform float growth, pulse, bloom, sprout, season, harvestFocus;
      uniform vec2 lean;
      uniform vec3 enchant, head, left, right, veinCentre, veinLight;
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
        #ifdef GROTTO
          if(vein.y>0.) {
            // Preserve the heel as a common hinge while the outer
            // blade lags. A fully delayed tip would invert through it.
            float lag=vein.y*(.41+.13*abs(vein.x)*(1.-vein.y));
            opened*=1.-lag*(1.-opened);
          }
        #endif
        // A single indexed lookup keeps even neighbouring streams
        // independent. The bright core leads a slower coloured afterglow.
        vec3 sapLight=vec3(0.);
        if(slot>=0) {
          vec4 packet=sap[slot];
          float fibre=smoothstep(1.16,1.87,routeUV.z);
          // Once the pulse passes leave a fine thread in the bark.
          float stain=(.004+.063*fibre*fibre)*(1.-smoothstep(.23,.63,routeUV.y));
          #ifdef GROTTO
            stain*=.34;
          #endif
          sapLight=packet.rgb*stain;
          if(sapActive>.5 && packet.w>=0.) {
            float delta=packet.w-routeUV.y;
            #ifdef GROTTO
              // Catch the collar first, then the midrib, then the side veins.
              float blade=max(0.,vein.y);
              delta-=blade*(.021+.011*abs(vein.x));
              float leading=1.-smoothstep(.006,.039,abs(delta));
              float wake=smoothstep(-.013,.014,delta)*(1.-smoothstep(.02,.16,delta));
              float glint=.81+.19*cos(86.*routeUV.y-7.*time+float(slot));
              float energy=leading*(1.28+1.6*fibre)+wake*(.25+.74*fibre*glint);
              sapLight+=packet.rgb*energy+vec3(.31,.24,.13)*fibre*leading*leading;
            #else
            float lit=smoothstep(-.015,.016,delta);
            float front=1.-smoothstep(.014,.082,abs(delta));
            float trail=lit*(1.-smoothstep(.075,.47,delta));
            float thread=lit*(1.-smoothstep(1.,1.84,packet.w));
            float glint=.82+.18*sin(33.*routeUV.y-5.*time+float(slot));
            // A saturated body reads across the room. Only the narrow
            // leading fibre catches white, so pink and orange stay distinct.
            float energy=front*(1.28+1.45*fibre)+trail*(.52+.98*fibre)
              +thread*(.19+.58*fibre*glint);
            if(vein.y>=0.) energy*=.36+.49*(1.-vein.y);
            sapLight+=packet.rgb*energy+vec3(.64,.57,.46)*fibre*front*front;
            #endif
          }
        }
        #ifdef GROTTO
          // Reserve the sight line for the held glass on base sprigs too.
          opened*=bottleClearance(joint,left)*bottleClearance(joint,right);
          if(motion.x>=6.) opened*=smoothstep(.24,.42,distance(joint,head));
        #else
        if(motion.x>=6.) {
          opened*=smoothstep(.24,.42,distance(joint,head))
              *bottleClearance(joint,left)*bottleClearance(joint,right);
        }
        #endif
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
        #ifdef GROTTO
          breeze=clamp(breeze,-1.25,1.25);
        #endif
        // Young leaves open from the stalk outward. Let the cupped tip
        // settle last. Once grown, sway() in JS uses the same displacement.
        float rise=p.y-joint.y;
        if(vein.y>=0.) {
          float roll=opened*(1.-opened)*vein.y;
          #ifdef GROTTO
            roll*=min(1.,length(position-joint)*13.);
          #endif
          p.y+=.029*roll;
          #ifdef GROTTO
            // All columns share a single point at the tip, also mid-fold.
            p.z-=.035*roll*(1.+abs(vein.x)*(1.-vein.y));
          #else
            p.z-=.035*roll*(1.+abs(vein.x));
          #endif
        }
        // The lip folds in first. Stamens tuck up inside the cup and
        // the bases stay fixed, including while a flower is still opening.
        float ember=0.;
        if(vein.y<=-5. && vein.y>-6.5) {
          leafUV=vec2(0.,-1.);
          float v=min(1.,-vein.y-5.);
          float phase=dot(joint,vec3(5.1,3.8,2.6));
          float rest=smoothstep(.35,.96,sin(.41*time+phase));
          rest*=1.-.76*abs(gust);
          vec3 local=p-joint;
          local.xz*=1.-rest*smoothstep(.26,1.,v)*.81;
          local.y*=1.-rest*(.09+.41*vein.x);
          local.x+=gust*.16*local.y;
          p=joint+local;
          ember=(.05+.36*rest)*sin(3.14159*v)*(.83+.17*sin(time*2.+phase));
        }
        p.xy += flex*vec2(.014*breeze+.0016*sin(time*1.27+joint.y*7.),
                          .005*breeze+.001*sin(time*1.65+joint.z*6.));
        #ifdef GROTTO
          p=brushed(p,.029*flex);
          if(vein.y>0.) {
            float wave=(.00042+.0036*abs(breeze))*sin(time*4.1+joint.x*9.+joint.z*5.-.94*vein.y);
            p.yz+=vec2(1.,-.53)*wave*flex*vein.y*vein.y*opened;
          }
        #else
          p=brushed(p,.045*flex);
        #endif
        p.z+=flex*rise*breeze*.105;
        if(slot>=0) p.y-=.026*load[slot]*routeUV.w;

        float wave = exp(-110.*pow(abs(start-1.2*(1.-pulse)),2.))*pulse;
        float glow=motion.w;
        lightInGrain=sapLight;
        colour = tint*windowLight(joint) + glow*vec3(.15,.047,.012);
        if(vein.y>=0.) {
          // Fresh lime at the margin and a cooler, shaded underside.
          float bias=sin(dot(joint,vec3(31.,17.,13.)));
          colour*=vec3(.94+.13*bias,1.,1.07-.16*bias);
          colour+=vec3(.049,.053,.008)*vein.x*vein.x*vein.y;
        }
        if(slot<0) {
          vec3 d=joint-veinCentre;
          colour+=(glow*.23+wave*.34)*enchant+veinLight*max(0.,1.-dot(d,d)*36.);
        }
        else colour*=1.-.46*min(1.,max(max(sapLight.r,sapLight.g),sapLight.b));
        #ifdef GROTTO
        if(vein.y> -6.5) {
          vec3 light=reflectedSap(joint);
          colour+=light*(.19+.38*max(0.,vein.y));
        }
        #endif
        colour+=vec3(.72,.24,.056)*ember;
        if(vein.y> -7.) colour*=1.-.14*harvestFocus;
        opened *= smoothstep(.17,.31,distance(head,p));
        gl_Position = gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform float frost;
      uniform sampler2D bark;
      ${BLADE}
      varying vec3 colour,lightInGrain;
      varying float opened;
      varying vec2 leafUV;
      void main() {
        if (opened < .03 || inHomeView()) discard;
        vec3 c=colour;
        vec3 sap=lightInGrain;
        if(leafUV.y< -6.5) {
          float v=-7.-leafUV.y;
          float fibre=leafUV.x+.064*sin(24.*v);
          vec3 grain=texture2D(bark,vec2(fibre,v*2.8)).rgb;
          float line=sin(37.699*fibre+v*10.);
          vec3 stem=vec3(.86+.06*line)+.31*grain;
          #ifdef GROTTO
            // Keep the grain but let the stem's olive pigment lead once
            // it leaves the oak. The warm bark tile otherwise tints it red.
            grain=mix(grain,vec3(dot(grain,vec3(.34,.54,.12))),.52);
          #endif
          c*=mix(.22+grain*1.39,stem,smoothstep(.29,.72,v));
        } else if(leafUV.y>=0.) {
          c=bladeColour(c,leafUV,frost);
          // The travelling colour catches the central rib as it passes.
          float rib=1.-smoothstep(.0,.23,abs(leafUV.x));
          #ifdef GROTTO
            float veinPhase=leafUV.y*5.2-(.55+.61*leafUV.y)*abs(leafUV.x)
              +.19*leafUV.x*leafUV.x+.09*leafUV.x;
            float side=(1.-smoothstep(.0,.11,abs(fract(veinPhase)-.5)))
              *(1.-smoothstep(.1,.43,fwidth(veinPhase)));
            sap*=.083+.68*rib+.24*side;
          #else
            sap*=.22+.93*rib;
          #endif
        }
        #ifdef GROTTO
        else if(leafUV.y<=-2. && leafUV.y>=-3.) {
          float t=-2.-leafUV.y;
          float stripe=leafUV.x*5.+.056*sin(t*4.);
          float flute=cos(6.2832*stripe)*(1.-smoothstep(.14,.54,fwidth(stripe)));
          float rim=smoothstep(.83,1.,t);
          c*=.84+.22*t+.11*flute;
          c+=vec3(.16,.056,.033)*(.8*rim+.51*max(0.,flute)*t);
          if(!gl_FrontFacing) c+=vec3(.083,.029,.012)*t;
        }
        #endif
        // Ease bright peaks towards the display limit instead of clipping
        // the strongest channel long before the others.
        float peak=max(sap.r,max(sap.g,sap.b));
        sap*=min(1.,1.16/max(.01,peak));
        gl_FragColor=vec4(c+sap,1.);
        #include <colorspace_fragment>
      }`,
  });
  const vines = new Mesh(geometry,mat);
  vines.name = 'Bellflower vines';
  room.add(vines);
  return {dew,reveal,seat:(tree,anchors)=>seatVines(tree,geometry,bindings,roots,anchors)};
}
