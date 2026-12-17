// Shared centre lines for the growing stems, the butterfly perches and pollen.
// The first centimetres stay close to the wall until clear of the rack.
import {
  BufferGeometry, CatmullRomCurve3, Color, DoubleSide, Float32BufferAttribute,
  Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';

import { reed, shootBase, windowFit } from './lily-fit.js';
import { wetlandFit, WATER } from './wetlands/passage.js';
import { meadowPoint } from './wetlands/meadow.js';
import { crownPaths, plantCrown } from './crown.js';
import { plantCeiling } from './ceiling-leaves.js';
import { Curve, Int8BufferAttribute } from 'three';
import { STEM_REACH, VINE_COUNT, homeClearance, roomSpread, sideShoots, HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { botany, BLADE } from './vine-botany.js';
import { seatShoots, vineBounds } from './vine-seat.js';
import { VineRoute } from './vine-routes.js';
import { GUST, VINE_SWAY, gustAt, tipWave } from './breeze.js';
import { BRUSH, brush } from './proximity.js';
import { ORCHARD_SPILL, SUN_DIRECTION, WINDOW_LIGHT } from './lighting.js';

const { sin, cos, PI, min, max, abs } = Math;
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
  // Fade before an airborne object behind the wall could appear outside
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
const crownRings=64, STEM_RINGS=64;
const crownNode=t=>Math.round(t*crownRings)/crownRings;
const tasselFork=crownNode(.33), sproutFork=crownNode(.55);

// Move only the interior control points of a fruit route. Neighbouring
// sprays can also turn up at the end. Keep the joint with the reeds fixed.
function clearPendants(path,tips,ceiling,pinned=false) {
  const points=path.points;
  for(let i=1;i<points.length-Number(pinned);i++) {
    const p=points[i];
    for(const tip of tips) {
      const dx=p.x-tip.x,dy=p.y-tip.y+.107,dz=max(0,tip.z-p.z,p.z-tip.z-STEM_REACH);
      if(Math.abs(dx)>.104 || dx*dx+dy*dy+dz*dz>.158*.158) continue;
      // Leave the descending stem above its own vial intact. Route a
      // tight bend over the other vial or behind its rear hemisphere.
      if(pinned && dy>.089 && tip.equals(points.at(-1))) continue;
      const end=points.at(-1);
      const behind=tip.z-.132;
      if(pinned && end.z>tip.z+STEM_REACH+.07 && Math.abs(end.x-tip.x)<.103) {
        // Keep a lower pendant on the room side of the higher
        // vial all the way down, including its final spline segment.
        p.z=max(p.z,min(end.z,tip.z+STEM_REACH+.104));
      } else if(behind>.024 && p.z<tip.z+.038) p.z=min(p.z,behind);
      else p.y=min(ceiling,max(p.y,tip.y+.021));
    }
  }
  path.needsUpdate=true;
}

// In a crowded scan a spline between two safe knots can still pass
// through another pendant. Project the closest part of the *curve* off
// the swept capsule, sharing the correction between its two knots.
// Fit once before measuring sap distance or attaching daughter stems.
function clearBends(path,tips,space,pinned=false) {
  const last=path.points.length-1, p=new Vector3(),delta=new Vector3();
  const left=space.x0+.104,right=space.x1-.104;
  for(let pass=0;pass<5;pass++) {
    let moved=false;
    for(let i=1;i<=last*5;i++) {
      const t=i/5, a=Math.floor(t),f=t-a;
      path.getPoint(t/last,p);
      for(const tip of tips) {
        delta.subVectors(p,tip);
        delta.y+=.109;
        delta.z-=min(STEM_REACH,max(0,delta.z));
        const d=delta.length();
        if(d>=.087 || d<1e-6) continue;
        const u=a===0 || pinned && a===last ? 0 : 1-f;
        const v=pinned && a+1===last ? 0 : f;
        if(u+v<.2) continue;
        delta.multiplyScalar((.09-d)/d/max(.42,u*u+v*v));
        function shift(k,weight) {
          if(!weight) return;
          const q=path.points[k];
          const side=Math.sign(q.x);
          // Do not draw a low side shoot into the player's approach
          // or lower a high one into the space above their head.
          const inner=q.z>.23 ? min(.43,abs(q.x)) : 0;
          q.x=min(right,max(left,side*max(inner,side*(q.x+delta.x*weight))));
          const overhead=abs(q.x)<.43;
          const low=overhead && q.z>.23 ? space.floorY+2.30 : .14;
          q.y=min(space.ceilY-.105,max(min(q.y,low),q.y+delta.y*weight));
          const far=overhead && q.y<space.floorY+2.30 ? max(.23,q.z) : Infinity;
          q.z=min(far,space.z1-.108,max(.025,q.z+delta.z*weight));
        }
        shift(a,u);
        shift(a+1,v);
        moved=true;
      }
    }
    if(!moved) break;
    path.needsUpdate=true;
  }
}

export function gardenPaths(w, h, space) {
  const depth = space?.scanned ? min(.64,space.z1*.46) : .49;
  const home = homeLane(w,space);
  const paths = [];
  for (const side of [-1,1]) {

    const outside = side < 0 ? -space?.x0 : space?.x1;
    // On narrow portrait walls a tight scan used to pull the side
    // curls across the high back row. Reserve its glass before fitting
    // the leaves to the remaining space along the outside wall.
    const tight=space?.scanned && h>=.64 && outside<.47;
    const limit=space?.scanned ? outside-(tight?.086:.132) : Infinity;
    const reach=limit<.47 ? min(.155,depth) : depth;
    const edge=min(max(.41,w*.5),limit-(tight?.021:.045));
    const spread=space?.scanned ? min(.44,(limit-edge)/1.25) : .29;
    const ceiling=(space?.ceilY??1.2)-.115;
    const high = min(ceiling-.028,max(.21, h*.34, side>0 ? home.y+.29 : 0));
    const top = min(max(h*.46+.16,high+.12), ceiling);
    const a = side < 0 ? -.046 : .02;
    // An asymmetric coil, an offshoot carrying a pendant flower, and a hanging side stem.
    const curve = points => new CatmullRomCurve3(points.map(([x,y,z]) =>
      new Vector3(side*(edge+x*spread), min(ceiling,y), z*reach)));
    // Fit the first ring before measuring the curve, so the opening
    // shoot, pulse and every perch use the same bend into the room.
    const base=shootBase(w,h,side);
    const crown = curve([
      [(Math.abs(base.x)-edge)/spread,base.y,base.z/reach], [-.03,high+.02,.078],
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
    const shoots=sideShoots(w,space,side,home,crown).map(({points,...spec})=>({
      ...spec,path:new CatmullRomCurve3(points.map(p=>new Vector3(...p))),
    }));
    // If a scan leaves no outward clearance, keep a short pendant
    // inside the existing crown on that side. Never push past the scan.
    if(!shoots.length) {
      const fork=.6875;
      const root=crown.getPointAt(fork);
      const short=[fork,.79,.91,1].map((v,i)=>{
        const q=crown.getPointAt(v);
        q.y-=min(.018*i,.038);
        q.z=min(q.z,max(.024,space.z1-.229));
        // Keep the fork exact. Leave a suspended tip in front of
        // the crown where depth permits, otherwise under its rim.
        if(!i) return root;
        const depth=min(.242,space.z1-.229);
        const y=depth<.21 ? max(.12,min(root.y-.054,high-.182)) : q.y;
        // If there is no depth to present a vial in front of the
        // climbing runner, curve its pendant inside the jamb instead.
        if(depth<.14 && w>.7) {
          const inner=w*.5-max(.14,.11*w);
          q.x+=side*(min(abs(q.x),inner)-abs(q.x))*i/3;
        }
        q.y=root.y+(y-root.y)*i/3;
        q.z=root.z+(depth-root.z)*i/3;
        return q;
      });
      shoots.push({slot:Number(side>0),fork,path:new CatmullRomCurve3(short),compact:true});
    }
    if(space?.scanned) {
      // Fit compressed side sprays before measuring any sap path.
      // A small wall can put several pendants in one vertical plane.
      const tips=shoots.filter(s=>s.slot>=0).map(s=>s.path.getPointAt(1));
      clearBends(crown,tips,space);
      const fitBranch=(path,at,pinned=false)=>{
        crown.getPointAt(at,path.points[0]);
        clearPendants(path,tips,ceiling,pinned);
        clearBends(path,tips,space,pinned);
      };
      fitBranch(tassel,tasselFork);
      fitBranch(drape,.625);
      for(const s of shoots) fitBranch(s.path,s.fork,s.slot>=0);
    }
    for(const shoot of shoots) if(shoot.slot>=0) {
      shoot.route=new VineRoute(w,h,side,crown,shoot);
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
  wind=min(1.25,max(-1.25,wind));
  const rise=point.y-joint.y;
  const flutter=joint!==point ? tipWave(time,joint,wind)*amount : 0;
  point.x += amount*(.014*wind+.0016*sin(time*1.27+joint.y*7));
  point.y += amount*(.005*wind+.001*sin(time*1.65+joint.z*6));
  brush(point,magic,.029*amount);
  point.y+=flutter;
  point.z+=amount*rise*wind*.105-.53*flutter;
  return point;
}

export function growGarden(room, paths, magic, space) {
  const xyz = [], centres = [], rgb = [], motion = [], veins = [], indices = [];
  const shade = new Color(), dew=[];
  const stemTint=new Color(0x22645c),olive=new Color(0x53842e);
  const green=new Color(0x7e9d39),blend=new Color();
  const smooth=t=>fade(t)**2*(3-2*fade(t));
  // Motion.x bands 0–5 use opening growth, 6–7 seasonal or route
  // distance. From 8 onwards the local clock is filled fruit units.
  let channel=0, slot=-1, distance=0, stripe=0, weight=0;
  const pathsUV=[],roots=[],folds=[];
  const flora=botany(surface,vertex);
  const fit=roomSpread(space,magic.home.value);
  const tips=paths.flatMap(({shoots})=>shoots.filter(s=>s.route).map(s=>s.path.getPointAt(1)));
  // Reserve the vial from hanging position to full presentation. The
  // centre sits 95 mm below the grip and sags up to another 26 mm.
  function fruitDistance(p) {
    let free=Infinity;
    for(const tip of tips) {
      const x=p.x-tip.x,y=p.y-tip.y+.113,z=max(0,tip.z-p.z,p.z-tip.z-STEM_REACH);
      free=min(free,x*x+y*y+z*z);
    }
    return Math.sqrt(free);
  }
  function spread(p,size,wind,dir) {
    size=min(size,(fruitDistance(p)-(slot<0?.079:.068))*.81);
    return fit(p,size,wind,dir);
  }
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
  const cropStart=2+VINE_COUNT;
  const queues=Array.from({length:cropStart+VINE_COUNT},()=>[]);
  // Position is the fully open vertex. Each leaf and petal expands from its
  // own joint, while stem rings expand from a continuous moving tip.
  function vertex(p, base, hex, light, start, span, wind, glow=0, s=0, t=-1, fold) {
    if(fold) folds.push(Math.round(fold.x*1000),Math.round(fold.y*1000),Math.round(fold.z*1000));
    else folds.push(0,0,0);
    veins.push(s,t);
    xyz.push(p.x,p.y,p.z);
    centres.push(base.x,base.y,base.z);
    if(hex.isColor) shade.copy(hex); else shade.setHex(hex);
    shade.multiplyScalar(light);
    rgb.push(shade.r,shade.g,shade.b);
    // Unit fill is eased over 2.2 seconds. Give a new leaf roughly
    // half a second to unfold, finishing before its successor.
    const duration=channel===8 && t> -7 ? min(.97-start%1,span*5.4) : span;
    motion.push(start+channel,duration,wind,glow);
    pathsUV.push(slot,distance,stripe,weight);
  }
  function surface(cols, rows, write, pointed=false, wrap=false) {
    const offset = xyz.length/3, first=indices.length;
    // Petioles, tendrils and stamens have no texture seam. Weld their
    // last column to the first so the mature mesh fits 16-bit indices.
    const stride=wrap ? cols : cols+1;
    for(let j=0;j<=rows;j++) {
      for(let i=0;i<stride;i++) write(i/cols,j/rows);
      if(!j) continue;
      const row=offset+j*stride;
      for(let i=0;i<cols;i++) {
        const p=row+i, next=wrap && i===cols-1 ? row : p+1;
        indices.push(p-stride,next-stride,next);
        if(!pointed || j<rows) indices.push(p-stride,next,p);
      }
    }
    const driver=channel<6 ? 0 : slot<0 ? 1 : channel===8 ? cropStart+slot : slot+2;
    // Only submit the first few centimetres of a new shoot. Chunks
    // share their boundary ring, including across the fitted split.
    const chunk=!pointed && veins[2*offset+1]<=-7 ? 8 : rows;
    for(let row=0;row<rows;row+=chunk) {
      const start=motion[4*(offset+row*stride)]-channel;
      queues[driver].push({start,first:first+row*cols*6,end:min(indices.length,first+(row+chunk)*cols*6)});
    }
  }
  for (const {side,crown,tassel,drape,shoots,limit,ceiling} of paths) {
    const fork=crown.getPointAt(sproutFork);
    const shoot=new CatmullRomCurve3([[0,0,0],[.03,.04,.075],[-.026,.086,.17],
      [-.057,.047,.237],[-.023,.015,.28],[.011,.042,.27]].map(([x,y,z])=>
        new Vector3(side*min(limit,side*fork.x+x),min(ceiling,fork.y+y),
          fork.z+z*(space?.scanned ? min(1,max(.1,(space.z1-.112-fork.z)/.28)) : 1))));
    if(space?.scanned) {
      clearPendants(shoot,tips,ceiling);
      clearBends(shoot,tips,space);
    }
    let sprig=0;
    for (const [path,begin,end,radius,count,branch] of [
      [crown,.06,.66,.013,17],[tassel,.25,.89,.006,10],[drape,.46,.79,.007,13],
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
      const rings=route ? STEM_RINGS+(branch.compact ? 24 : 64) :
        path===crown ? crownRings : branch ? 64 : path===tassel ? 33 : path===drape ? 42 : 36;
      const parameter=i=>!route ? i/rings : i<STEM_RINGS ? i*route.split/STEM_RINGS :
        route.distanceAt((i-STEM_RINGS)/(rings-STEM_RINGS));
      const samples=new Curve();
      samples.getTangentAt=(t,out)=>stem.getTangentAt(parameter(t*rings),out);
      const frames=samples.computeFrenetFrames(rings,false);
      // Continuous rings from socket to tip. Cache the centre and
      // tangent frame per row instead of resampling for each vertex.
      const centre=new Vector3(),shootAxis=new Vector3();
      const sides=route ? 7 : 6;
      surface(sides,rings,(u,v)=>{
        const i=Math.round(v*rings), t=parameter(i);
        if(!u) stem.getPointAt(t,centre);
        const local=route ? route.roomFraction(t) : t;
        distance=t;
        weight=route ? local*local : 0;
        const climbing=route && t<route.split;
        const helix=.36*sin(seed+11*t)+.47*sin(seed*.4+4*t);
        const a=tau*u+helix+(route ? 1.3*sin(7*t+.47*slot)+5*t : .52*sin(4*t));
        stripe=1.05+.89*cos(a*2+8*t+1.6*sin(5*t));
        // A small knot and a changing cross-section keep the exposed stems
        // from looking like a bundle of parallel tubes.
        const knot=route ? .22*max(0,cos(38*t+slot*3.7))**6 : 0;
        // The limb beyond the reeds is heavier at the elbow, then slims
        // down to a pedicel. Keep all contacts and the hanging tip fixed.
        const elbow=smooth(local*5)*(1-smooth((local-.5)*2));
        const girth=route ? .95+.105*sin(18*t+slot*4)+knot-.035*(slot%3)
          +elbow*(.67+.17*cos(15*local+seed)) : 1+.25*elbow;
        const node=local*(count+1);
        const collar=climbing ? 0 : max(0,1-Math.abs(node-Math.round(node))*3.6);
        const bulb=1+.22*collar*(1+.48*cos(a+seed+node))
          +.47*smooth((local-.945)/.04)-.58*smooth((local-.976)/.024);
        const twist=climbing ? .56+.24*smooth((t/route.split-.8)*5) : 1;
        const r=radius*twist*bulb*girth*(1+.138*collar*collar)*(route ? 1-.29*t-.46*local : 1-.96*t)
          *(1+.13*sin(3*a+19*t)+.07*cos(a+13*t));
        const p=centre.clone().addScaledVector(frames.normals[i],r*cos(a))
          .addScaledVector(frames.binormals[i],r*sin(a));
        const colour=blend.copy(stemTint)
          .lerp(olive,smooth(route ? (t-route.split*.72)/(.28*route.split+.29*(1-route.split)) : .35+t*2.3))
          .lerp(green,smooth((local-.21)*1.53));
        // Reuse the fold bytes for the direction of a young stem. Only
        // the growing free end can curl, never a socket or a fruit seat.
        const young=!climbing && !branch?.compact && local>.05 && local<.95;
        if(young) shootAxis.copy(frames.tangents[i]).multiplyScalar(.1);
        vertex(p,centre,colour,.66+.38*(p.y-centre.y)/r+.21*(p.z-centre.z)/r+.083*sin(4*a+13*t),
          route ? t : growth(t),route ? .015 : .046,route ? route.flex(t) : wind(t),0,
          u,-7-t,young ? shootAxis : null);
      });
      stripe=0;
      if(route) {
        weight=0;
        // Sprout two small leaves from one joint just below the fork.
        // Both inherit the joint's growth and flex, including during a gust.
        const d=parameter(Math.round(STEM_RINGS*(.63*route.riseEnd)/route.split));
        distance=d;
        const p=route.getPointAt(d);
        for(let j=0;j<2;j++) {
          const dir=new Vector3(side*(j?.82:.24),j?-.42:.91,.45).normalize();
          leaf(p,dir,j?.038:.053,d+.013,route.flex(d),slot+j,j===1);
        }
      }
      for (let j=1; j<=count; j++) {
        const row=j/(count+1);
        const segments=route ? rings-STEM_RINGS : rings;
        // Move a node and its collar together. Always land on a sampled ring.
        const t=Math.round(row*segments)/segments;
        const p=path.getPointAt(t), tangent=path.getTangentAt(t);
        const sign=j%2 ? -side : side;
        distance=growth(t);
        weight=route ? t*t : 0;
        // Turn successive pairs around the branch. Avoid a row of flat,
        // alternating silhouettes or identical arrangements on either side.
        const id=seed+j, roll=.94*sin(2.4*id)+.39*cos(9*t+seed);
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
        // Group broad leaves around the outer turn. Leave intervals of
        // bare stem so a player can follow each colour to its own vial.
        const turn=route && t>.23 && t<.84;
        const bunch=.5+.5*cos(16*t+.73*seed);
        const span=turn ? .118+.054*bunch : earned ? .108 : .089;
        const size=(span+.018*sin(id*3.7))*(1-.27*t);
        const delay=growth(t)+.013, small=!catchDew && (id%5===1 || t>.86);
        const tip=leaf(p,dir,size,delay,wind(t),id,small);
        if(catchDew && tip) dew.push({tip,joint:p,wind:wind(t),ready:delay+.079,season:earned,slot,weight,distance});
        // A staggered fringe grows through the edge of the static
        // fork clusters. These joints refit with the actual lamp bough.
        if(path===crown && j>=2 && j<=5) {
          const other=new Vector3(.59*sign,.74*sin(id*2.3),.68).normalize();
          leaf(p,other,size*1.12,delay+.032,wind(t),id+13);
          other.set(-.33*sign,.73,.46).normalize();
          leaf(p,other,size*.71,delay+.074,wind(t),id+19,true);
        }
        if(earned && id%3===1 && j<count) {
          const other=dir.clone().applyAxisAngle(tangent,2.19).normalize();
          leaf(p,other,size*.81,delay+.014,wind(t),id+5,true);
        }
        if(route && (j===5+seed%3 || j===10+seed%2 || j===13)) {
          const other=new Vector3(-dir.x*.85+.31*side,-.64+.25*sin(seed+j),.35*sign).normalize();
          const length=spread(p,j===13?.065:.092,wind(t));
          if(length>.032) flora.spray(p,other,length,delay,wind(t),id,{leaf});
        }
        if(earned && (j===6+seed%5 || (route && j===12))) {
          const out=new Vector3(-dir.x,.23+.4*sin(id),.54).normalize();
          curl(p,out,.101,delay+.016,wind(t),id);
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
      if(route) {
        // A short flowering spur on a real room ring. Keep the bend,
        // weight and colour of that ring, even on a compact return.
        channel=8;
        const n=rings-STEM_RINGS;
        const t=Math.round(n*(branch.compact?.3:.57+.09*sin(slot*2.2)))/n;
        distance=route.distanceAt(t);
        weight=t*t;
        const joint=path.getPointAt(t),flex=route.flex(distance);
        const out=new Vector3(side*(branch.compact?-.54:.62*cos(slot*3.8)),
          -.46+.3*sin(seed),.64).normalize();
        const reach=spread(joint,branch.compact?.038:.112,flex);
        if(reach>=.022) {
          flora.spur(joint,out,reach,flex,seed,{leaf,bell,curl});
        }
        channel=6;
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
  const stems=crownPaths(w,h,space,fruitDistance);
  // The sill runners are planted at entry. Shoots grow out of this
  // pair and continue into the room as potions arrive.
  const {scale}=wetlandFit(w,h);
  const size={x:w/scale.x,y:h/scale.y};
  const {top,span,rise}=windowFit(w,h);
  channel=0;
  for(const side of [-1,1]) {
    const stem=reed(w,h,side);
    const seed=side<0?93:209;
    plantCrown({curve:stem,side,seed,kind:'wall',support:true,radius:min(.014,w*.011),
      scale:min(1.16,.82*w),rings:48,count:side<0?20:14,start:()=>0,flex:()=>0},
      surface,vertex,{leaf,bell,curl});
    // Start within the meadow, curl around a post in front of the
    // aperture, then merge into the same runner as the travelling dose.
    const origin=meadowPoint(side*.399,side<0?.52:.32,size,WATER);
    const foot=new Vector3(...origin).multiply(scale);
    const bridge=new CatmullRomCurve3([
      foot,new Vector3(side*.356*w,foot.y+.085*h,foot.z*.61),
      new Vector3(side*.403*w,foot.y+.139*h,foot.z*.25),
      new Vector3(side*.437*w,.032*h,.034),stem.points[17],
    ]);
    plantCrown({curve:bridge,side,seed:seed+24,kind:'wall',support:true,radius:min(.008,.007*w),
      scale:min(1.34,.98*w),rings:26,count:side<0?14:10,start:t=>.008+.26*t,flex:()=>0},
      surface,vertex,{leaf,bell,curl});
    // One older climbing shoot has reached further along the arch.
    const trail=[shootBase(w,h,side)];
    for(let j=0;j<=7;j++) {
      const u=j/7, f=.93-u*(side<0?.55:.26);
      trail.push(new Vector3(side*span*f,top-rise*f*f+.021*sin(10*u+side),.033+.022*cos(10*u)));
    }
    plantCrown({curve:new CatmullRomCurve3(trail),side,seed:seed+66,kind:'wall',radius:min(.008,.007*w),
      scale:min(1.17,.95*w),rings:24,count:side<0?14:8,start:t=>.19+.43*t,flex:t=>.06*t},
      surface,vertex,{leaf,bell,curl});
  }
  const openLeaves=plantCeiling(room,stems,h,space,magic,fruitDistance);
  for(const stem of stems) {
    channel=stem.kind==='wall' ? 0 : 6;
    const first=xyz.length/3;
    plantCrown(stem,surface,vertex,{leaf,bell,curl});
    if(!stem.parent) roots.push({
      first,end:xyz.length/3,side:stem.side,flex:stem.flex(1),
    });
  }
  const geometry = new BufferGeometry();
  for (const [key,data,size] of [['position',xyz,3],['vein',veins,2],['joint',centres,3],['tint',rgb,3],['motion',motion,4],['routeUV',pathsUV,4]]) {
    geometry.setAttribute(key,new Float32BufferAttribute(data,size));
  }
  geometry.setAttribute('fold',new Int8BufferAttribute(folds,3));
  geometry.setIndex(indices);
  seatShoots(geometry.attributes,roots,w,h);
  vineBounds(geometry);
  // Only submit a new organ once it first opens. A crop can close on
  // undo or pluck and reopen using the very same indices and hinges.
  const buffer=geometry.index;
  let original=buffer.array.slice(), used=0;
  for(const q of queues) q.sort((a,b)=>b.start-a.start);
  function reveal() {
    openLeaves?.();
    if(!original) return;
    const before=used;
    for(let i=0;i<queues.length;i++) {
      const q=queues[i];
      const progress=i===0 ? magic.growth.value : i===1 ? magic.season.value
        : i<cropStart ? magic.unfurled.value[i-2] : magic.fruiting.value[i-cropStart];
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
    uniforms:{...magic}, side:DoubleSide,
    vertexShader:`
      attribute vec3 fold;
      uniform float fruiting[${VINE_COUNT}],recoil[${VINE_COUNT}];
      ${ORCHARD_SPILL}
      uniform vec3 lampL,lampR;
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
      flat out vec3 bladeSun;
      uniform float growth, pulse, bloom, sprout, season, harvestFocus;
      ${VINE_SWAY}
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
        bool spur=motion.x>=8.;
        if(spur) {
          start=motion.x-8.;
          progress=fruiting[slot];
        }
        opened = smoothstep(start,start+motion.y,progress);
        // A single indexed lookup keeps even neighbouring streams
        // independent. The bright core leads a slower coloured afterglow.
        vec3 sapLight=vec3(0.);
        float rush=0.;
        if(slot>=0) {
          vec4 packet=sap[slot];
          float fibre=smoothstep(1.16,1.87,routeUV.z);
          // Once the pulse passes leave a fine thread in the stem.
          float stain=(.004+.063*fibre*fibre)*(1.-smoothstep(.23,.63,routeUV.y));
          stain*=.34;
          sapLight=packet.rgb*stain;
          if(sapActive>.5 && packet.w>=0.) {
            float delta=packet.w-routeUV.y;
            // Catch the collar first, then the midrib, then the side veins.
            float blade=max(0.,vein.y);
            delta-=blade*(.029+.036*abs(vein.x)*(1.-blade));
            rush=1.-smoothstep(.0,.068,abs(delta-.022));
            float leading=1.-smoothstep(.006,.039,abs(delta));
            float wake=smoothstep(-.013,.014,delta)*(1.-smoothstep(.02,.16,delta));
            float glint=.81+.19*cos(86.*routeUV.y-7.*time+float(slot));
            float energy=leading*(.84+2.08*fibre)+wake*(.18+1.10*fibre*glint);
            float core=1.-smoothstep(.002,.021,abs(delta));
            sapLight+=packet.rgb*(energy+.22*rush)+vec3(.41,.36,.25)*fibre*core*core;
          }
        }
        // Reserve the sight line for the held glass on base sprigs too.
        opened*=bottleClearance(joint,left)*bottleClearance(joint,right);
        if(motion.x>=6.) opened*=smoothstep(.24,.42,distance(joint,head));
        else if(motion.x>=4.) opened*=smoothstep(start,start+motion.y,bloom);
        else if(motion.x>=2.) opened*=smoothstep(start-.38,start-.15,sprout);
        // Reserve the approach to Home even when the hand pushes a leaf.
        float lane=length(vec3(joint.xy-home.xy,max(0.,joint.z-.36)));
        float gap=.146+.17*homeReach;
        opened*=smoothstep(gap,gap+.096,lane);
        vec3 p = mix(joint, position, opened);
        // The stem only swells radially. Leaves lift after the light
        // travels out along the rib, keeping every petiole rooted.
        if(vein.y<=-7.) {
          p+=(p-joint)*.14*rush;
          // Roll the emerging rings back into a crozier. Release them
          // before the blade at that joint opens, or the dew settles.
          float age=(progress-start)/motion.y;
          if(age<1.6 && dot(fold,fold)>1.) {
            vec3 axis=fold*.01;
            float curl=1.-smoothstep(.08,1.6,age);
            vec3 side=vec3(-axis.y,axis.x,0.)*sign(joint.x);
            p+=.009*curl*(side*sin(3.14*curl)-axis*curl);
          }
        }
        float flex = motion.z;
        // Hidden branches still have zero radius. Keep every ring on its
        // moving centre line, including the first opening of each offshoot.
        float gust=gustAt(joint);
        float breeze=windAt(joint,gust);
        if(vein.y>=0.) {
          float lag=vein.y*(.24+.13*abs(vein.x)*(1.-vein.y));
          float unfold=smoothstep(.16+lag,.77+.55*lag,opened);
          // The stalk extends first. Release the shoulders from the
          // midrib with a brief, damped overshoot at the tip.
          float settle=vein.y*smoothstep(.73,.91,opened)*(1.-smoothstep(.91,1.,opened));
          p+=.001*fold*opened*(1.-unfold-.072*settle);
        }
        float rise=p.y-joint.y;
        // The lip folds in first. Stamens tuck up inside the cup and
        // the bases stay fixed, including while a flower is still opening.
        float ember=0.;
        if(vein.y<=-5. && vein.y>-6.5) {
          leafUV=vec2(0.,-1.);
          float v=min(1.,-vein.y-5.);
          float phase=dot(joint,vec3(5.1,3.8,2.6));
          float rest=smoothstep(.35,.96,sin(.41*time+phase));
          rest*=1.-.76*abs(gust);
          if(spur) rest=1.-smoothstep(6.04,6.91,progress);
          vec3 local=p-joint;
          local.xz*=1.-rest*smoothstep(.26,1.,v)*.81;
          local.y*=1.-rest*(.09+.41*vein.x);
          local.x+=gust*.16*local.y;
          p=joint+local;
          ember=(.05+.36*rest)*sin(3.14159*v)*(.83+.17*sin(time*2.+phase));
        }
        p=sway(p,joint,flex,breeze);
        if(vein.y>0.) {
          // A secondary, out-of-phase twist dissipates before the
          // common tip. tipWave() samples this same point for dew.
          float phase=time*4.1+joint.x*9.+joint.z*5.;
          float echo=sin(time*2.57+joint.y*11.-joint.z*6.);
          float wave=(.00021+.0037*abs(breeze))*sin(phase-.94*vein.y+.51*echo);
          float twist=vein.x*vein.y*(1.-vein.y)*echo*breeze;
          p.yz+=flex*opened*(vec2(1.,-.53)*wave*vein.y*vein.y+vec2(.010,.007)*twist);
          p.y+=.004*flex*rush*vein.y*vein.y*opened;
        }
        p.z+=flex*rise*breeze*.105;
        if(slot>=0) {
          float mass=load[slot];
          // Match branchDrop() on the CPU. No extra simulation per leaf.
          if(recoil[slot]>=0.) {
            float age=max(0.,recoil[slot]-.19*(1.-routeUV.w));
            mass=exp(-6.*age)*cos(12.*age);
          }
          p.y-=.026*mass*routeUV.w;
        }

        float wave = exp(-110.*pow(abs(start-1.2*(1.-pulse)),2.))*pulse;
        float glow=motion.w;
        lightInGrain=sapLight;
        colour = tint*windowLight(joint) + glow*vec3(.15,.047,.012);
        if(vein.y>=0.) {
          // Fresh lime at the margin and a cooler, shaded underside.
          float bias=sin(dot(joint,vec3(31.,17.,13.)));
          colour*=vec3(.94+.13*bias,1.,1.07-.16*bias);
          colour+=vec3(.049,.053,.008)*vein.x*vein.x*vein.y;
          vec3 ray=(joint.x<0. ? lampL : lampR)-joint;
          float amber=max(0.,1.-dot(ray,ray)*13.);
          // Stems shade their own leaflet bases, while the outer lip
          // catches the same moving sun patch as the surrounding leaves.
          colour*=mix(vec3(.40,.63,.74),vec3(1.20,1.13,.91),smoothstep(.0,.78,vein.y));
          colour+=vec3(.19,.084,.011)*amber*amber*(.43+.57*vein.y);
        }
        if(slot<0) {
          colour+=(glow*.23+wave*.34)*enchant;
        }
        else colour*=1.-.46*min(1.,max(max(sapLight.r,sapLight.g),sapLight.b));
        if(vein.y> -6.5) {
        vec3 light=reflectedSap(joint);
        colour+=light*(.19+.38*max(0.,vein.y));
        }
        colour+=vec3(.72,.24,.056)*ember;
        if(vein.y> -7.) colour*=1.-.14*harvestFocus;
        if(p.z<0.) {
          vec2 hit=mix(head.xy,p.xy,head.z/max(.001,head.z-p.z));
          vec2 gap=wallSize*.5-abs(hit);
          opened*=smoothstep(.004,.038,min(gap.x,gap.y));
        }
        opened *= smoothstep(.17,.31,distance(head,p));
        bladeSun=normalize(mat3(modelMatrix)*${SUN_DIRECTION});
        gl_Position=gardenProjection(modelViewMatrix*vec4(p,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform float frost;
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
          float line=sin(37.699*fibre+v*10.);
          float vein=.5+.5*cos(12.566*fibre-18.*v);
          c*=.85+.17*line+.23*vein;
          c+=vec3(.028,.065,.016)*vein*vein;
        } else if(leafUV.y>=0.) {
          c=bladeColour(c,leafUV,frost);
          // The travelling colour catches the central rib as it passes.
          float rib=1.-smoothstep(.0,.23,abs(leafUV.x));
          float veinPhase=leafUV.y*5.2-(.55+.61*leafUV.y)*abs(leafUV.x)
            +.19*leafUV.x*leafUV.x+.09*leafUV.x;
          float side=(1.-smoothstep(.0,.11,abs(fract(veinPhase)-.5)))
            *(1.-smoothstep(.1,.43,fwidth(veinPhase)));
          sap*=.056+1.46*rib+.79*side;
          sap+=lightInGrain*.42*smoothstep(.68,.98,abs(leafUV.x))*sin(3.14159*leafUV.y);
        }
        else if(leafUV.y<=-2. && leafUV.y>=-3.) {
        float t=-2.-leafUV.y;
        float stripe=leafUV.x*5.+.056*sin(t*4.);
        float flute=cos(6.2832*stripe)*(1.-smoothstep(.14,.54,fwidth(stripe)));
        float rim=smoothstep(.83,1.,t);
        c*=.84+.22*t+.11*flute;
        c+=vec3(.16,.056,.033)*(.8*rim+.51*max(0.,flute)*t);
        if(!gl_FrontFacing) c+=vec3(.083,.029,.012)*t;
        }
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
  return {dew,reveal};
}
