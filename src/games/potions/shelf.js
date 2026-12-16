// Potion Pour — wall-mounted tree, room-scale stepped rack and lanterns.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, CylinderGeometry,
  RingGeometry, TorusGeometry, OctahedronGeometry, PlaneGeometry,
  BufferGeometry, Float32BufferAttribute, LatheGeometry, ShaderMaterial, Vector2,
  MeshStandardMaterial, MeshBasicMaterial, PointLight, Sprite, SpriteMaterial,
  Color, Vector3, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { TubeGeometry, CatmullRomCurve3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textures, disposeTree } from '../kit.js';
import { spring } from './breeze.js';
import { homeSight } from './home-sight.js';
import { createGarden } from './garden.js';
import { boughY, trunkRadius } from './tree-shape.js';
import { BOTTLE_BOTTOM_Y } from './liquid-shader.js';
import { computeRackLayout, ledgeBelow } from './layout.js';

const BRASS       = 0xd8a654;
const BRASS_DARK  = 0x8a642c;
const WARM_GLOW   = 0xffc870;

// Sweep the same curved edge under the bevel, brass inlay and supports.
// Keep the plank top and coaster seats at their gameplay heights.
const bow=u=>.040*u*u;
const support=.36;
function makeSmoothCurvedPlank(width,depth,thickness,garden) {
  const g=new Group();
  const half=thickness/2;
  function sweep(profile) {
    const positions=[],uv=[],indices=[];
    const steps=28,n=profile.length;
    for(let i=0;i<=steps;i++) {
      const u=2*i/steps-1, x=u*width*.5, z=bow(u);
      let run=0;
      for(let j=0;j<n;j++) {
        const [y,d]=profile[j];
        if(j) run+=Math.hypot(y-profile[j-1][0],d-profile[j-1][1]);
        // Slight live edge below the level support surface.
        const lip=garden.grotto && i>0 && i<steps ? Math.max(0,-y/half)*Math.sin(3.1*u+1)*Math.cos(9*u) : 0;
        positions.push(x,y-.0023*lip,z+d+.0017*lip);
        uv.push(run*2,x*1.55);
        if(i>0) {
          const a=(i-1)*n+j, b=(i-1)*n+(j+1)%n;
          indices.push(a,b,b+n,a,b+n,a+n);
        }
      }
    }
    // End grain has its own projection and normals, with no streaks
    // across the cut or dark interpolation into the top of the shelf.
    for(const side of [-1,1]) {
      const base=positions.length/3;
      for(const [y,d] of profile) {
        positions.push(side*width*.5,y,bow(1)+d);
        uv.push(d*2,.37+y*4);
      }
      for(let j=1;j<n-1;j++) {
        if(side<0) indices.push(base,base+j+1,base+j);
        else indices.push(base,base+j,base+j+1);
      }
    }
    const geo=new BufferGeometry();
    geo.setAttribute('position',new Float32BufferAttribute(positions,3));
    geo.setAttribute('uv',new Float32BufferAttribute(uv,2));
    geo.setIndex(indices);
    geo.computeVertexNormals();
    return geo;
  }
  const plank=sweep([[half,.002],[half,depth-.004],[half-.001,depth-.001],
    [half-.004,depth],[-half+.004,depth],[-half+.001,depth-.001],
    [-half,depth-.004],[-half,.002],[-half+.002,0],[half-.002,0]]);
  const wood=new MeshStandardMaterial({map:garden.bark,color:0x937d64,roughness:.68,metalness:.16});
  garden.lighting.wood(wood,g.position);
  g.add(new Mesh(plank,wood));

  // The rear of the fine brass bead is let into the front face.
  const rail=sweep([[.003,depth-.001],[.003,depth+.0005],[.0016,depth+.002],
    [-.0016,depth+.002],[-.003,depth+.0005],[-.003,depth-.001]]);
  const brass=new MeshStandardMaterial({color:BRASS,roughness:.37,metalness:.68,
    emissive:new Color(WARM_GLOW),emissiveIntensity:.14});
  garden.lighting.wood(brass,g.position);
  g.add(new Mesh(rail,brass));

  // A turned ferrule receives each rod. A brass scroll grows from
  // the collar and curls up against the wood behind the front bead.
  const brackets=[];
  const collar=[[.008,-.012],[.010,-.011],[.010,-.008],[.008,-.006],
    [.009,-.004],[.012,-.002],[.012,.004]].map(([r,z])=>new Vector2(r,z));
  for(const side of [-1,1]) {
    const x=side*width*support,z=bow(2*support);
    brackets.push(new LatheGeometry(collar,12).rotateX(Math.PI/2).translate(x,-.004,z));
    const points=[[-.005,0],[-.024,.004],[-.038,.017],[-.037,.036],
      [-.020,.058],[-.012,.076],[-.016,.091],[-.024,.090],[-.024,.083]];
    const scroll=new CatmullRomCurve3(points.map(([y,d])=>new Vector3(x,y,z+d)));
    brackets.push(new TubeGeometry(scroll,22,.0048,7,false));
    brackets.push(new CylinderGeometry(.007,.006,.011,10)
      .rotateZ(Math.PI/2).translate(x,-.024,z+.083));
  }
  const bronze=new MeshStandardMaterial({color:BRASS_DARK,roughness:.45,metalness:.6});
  g.add(new Mesh(mergeGeometries(brackets),bronze));
  for(const b of brackets) b.dispose();
  return g;
}

// Keep the bracket seated on wood even on a wall narrower than the rack.
// All metalwork, including the three links, shares the old arm's draw call.
function makeHangingLantern(side,w,h,home) {
  const scale=Math.min(1.48,Math.max(.94,w*1.29),Math.max(.95,2.16*h));
  const mount=side*.40*w;
  const x=side*Math.max(.321,Math.abs(mount));
  const z=.119;
  const neck=.042*scale, chain=.024;
  let y=Math.min(h*.39,h*.5-neck-.009);
  if(side>0 && Math.abs(x-home.x)<.135 && Math.abs(y-home.y)<.14) {
    y=home.y+.14;
  }
  const root=new Group();
  root.position.set(x,y,z);
  const foot=Math.min(h*.478,y+neck);
  const tube=(points,r)=>new TubeGeometry(new CatmullRomCurve3(
    points.map(([a,b,c])=>new Vector3(a,b,c))),14,r,7,false);
  const dx=mount-x, dy=foot-y;
  const gold=new MeshStandardMaterial({color:0xbd7c38,roughness:.48,metalness:.57});
  const arm=new Mesh(undefined,gold);
  root.add(arm);
  function mountArm(base,crystals=[]) {
    const pieces=[];
    if(base) {
      const p=base.clone().sub(root.position);
      pieces.push(new CylinderGeometry(.011,.016,.031,10).rotateX(Math.PI/2)
        .translate(p.x,p.y,p.z+.004));
      pieces.push(tube([[p.x,p.y,p.z],[p.x,p.y+.003,p.z+.041],
        [p.x*.44,neck+chain+.008,-.026],[0,neck+chain+.008,-.003],
        [0,neck+chain,.002],[0,neck+chain,-.004]],.0042));
      // The three small return hooks and their bosses share the arm draw.
      for(const {base,hook} of crystals) {
        const b=base.clone().sub(root.position),q=hook.clone().sub(root.position);
        pieces.push(new CylinderGeometry(.004,.008,.017,8).rotateX(Math.PI/2)
          .translate(b.x,b.y,b.z+.002));
        pieces.push(tube([[b.x,b.y,b.z],[b.x,b.y+.002,b.z+.017],
          [q.x,q.y+.003,.081-root.position.z],[q.x,q.y+.006,q.z-.023],
          [q.x,q.y+.004,q.z-.003],
          [q.x,q.y-.001,q.z+.002],[q.x,q.y-.002,q.z-.003]],.0021));
      }
    } else pieces.push(
      new CylinderGeometry(.011,.016,.059,10).rotateX(Math.PI/2).translate(dx,dy,.042-z),
      tube([[dx,dy,.038-z],[dx,dy+.003,.075-z],[dx*.44,neck+chain+.008,-.022],
        [0,neck+chain+.008,-.003],[0,neck+chain,.002],[0,neck+chain,-.004]],.0038),
    );
    for(let i=0;i<3;i++) pieces.push(new TorusGeometry(.0048,.00135,5,10)
      .scale(.77,1.24,1).rotateY(i%2 ? Math.PI*.5 : 0).translate(0,neck+.004+i*.008,0));
    arm.geometry.dispose();
    arm.geometry=mergeGeometries(pieces);
    for(const g of pieces) g.dispose();
  }
  mountArm();

  const hook = new Group(), body = new Group();
  hook.position.set(0,neck,0);
  body.position.y=-neck;
  root.add(hook);
  hook.add(body);
  // Turned finial, flared eaves and ribbed glass in a single eight-sided shell.
  const profile = [[0,-41],[4,-37],[4,-33],[16,-29],[22,-26],[22,-23],
    [15,-21],[18,-16],[20,-4],[18,10],[17,13],[29,14],[29,17],
    [16,22],[8,31],[7,34],[4,34],[4,42],[0,42]];
  const shell = new LatheGeometry(profile.map(([r,y])=>new Vector2(r*.001,y*.001)),8);
  const flame = new ShaderMaterial({
    uniforms:{tint:{value:new Color(0xffe4a0)},flicker:{value:1}},
    vertexShader:`
      varying vec2 pane;
      void main() {
        pane = vec2(uv.x*8.,position.y*1000.);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 tint;
      uniform float flicker;
      varying vec2 pane;
      void main() {
        float x=abs(fract(pane.x)-.5)*2., y=pane.y;
        float flare=max(0.,1.-abs(y+5.)*.046);
        float rib=smoothstep(.79,.96,x);
        float light=.32+.67*flare;
        vec3 gold=vec3(.33,.139,.035)*(.62+.38*x);
        if(y>13.) gold*=.45+.95*(1.-smoothstep(17.,27.,y));
        if(abs(y-16.)<1. || abs(y+25.)<1. || abs(y-33.)<1.) gold+=vec3(.53,.35,.13);
        vec3 c=gold;
        if(y>-21. && y<13.) {
          float arch=smoothstep(9.-x*x*6.,11.-x*x*6.,y);
          vec3 glow=tint*light+vec3(.47,.34,.15)*flare*(1.-x*x);
          c=mix(glow*flicker,gold,max(arch,rib));
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const lamp=new Mesh(shell,flame);
  lamp.scale.setScalar(scale);
  body.add(lamp);

  const halo = new Sprite(new SpriteMaterial({
    map: textures().glow,
    color: 0xffb85c,
    transparent: true,
    opacity: 0.34,
    blending: AdditiveBlending,
    depthWrite: false,
    toneMapped: false,
  }));
  halo.scale.setScalar(.196*scale);
  body.add(halo);

  const light = new PointLight(0xffd292, .47, 1.42, 1.66);
  light.position.set(0, -.01, .035);
  body.add(light);

  // Room tint: the lantern takes on a finished potion's colour
  const pendulum = spring(5.7, 3.6);
  const warmLight = new Color(0xffd292), warmHalo = new Color(0xffb85c), warmFlame = new Color(0xffe4a0);
  const tLight = warmLight.clone(), tHalo = warmHalo.clone(), tFlame = warmFlame.clone();
  const tmp = new Color();

  return {
    root,
    tint:light.color,
    fit(anchors) {
      root.position.z=.164;
      mountArm(anchors.lamps[side<0?0:1],anchors.crystals.slice(side<0?0:3,side<0?3:6));
    },
    worldPos(out) { return body.getWorldPosition(out); },
    localPos(out) { return out.set(x+neck*Math.sin(hook.rotation.z),y+neck*(1-Math.cos(hook.rotation.z)),root.position.z); },
    setTint(hex, k) {
      tmp.setHex(hex);
      tLight.copy(warmLight).lerp(tmp, k);
      tHalo.copy(warmHalo).lerp(tmp, k);
      tFlame.copy(warmFlame).lerp(tmp, k * 0.6);
    },
    kick(force) { pendulum.kick(force); },
    update(t, phase, dt, wind) {
      hook.rotation.z = pendulum.step(dt,wind*.07);
      const flick = 0.92 + 0.08 * Math.sin(t * 9.3 + phase) * Math.cos(t * 5.7 + phase * 2);
      const a = Math.min(1, dt * 2.5);
      light.color.lerp(tLight, a);
      halo.material.color.lerp(tHalo, a);
      flame.uniforms.tint.value.lerp(tFlame, a);
      flame.uniforms.flicker.value = flick;
      light.intensity = .47 * flick;
      halo.material.opacity = .245 * flick;
    },
  };
}

// Six branch brackets share a tapered, swept profile. Local +Y runs
// from inside the trunk to the brass ferrule under each plank. After the
// turn into the room, positive Z here bends down, away from the glass.
function oakBrackets(garden) {
  const branch=new CylinderGeometry(1,1,1,10,14,true);
  const {position,uv}=branch.attributes;
  for(let i=0;i<position.count;i++) {
    const t=position.getY(i)+.5,a=uv.getX(i)*Math.PI*2;
    const flare=.011*Math.exp(-48*(t-.26)**2);
    const curl=Math.sin(Math.PI*t);
    const r=(.008+.018*(1-t)**1.4+flare)*(1+.13*Math.cos(4*a+4*t));
    const x=r*Math.sin(a)+.009*curl*Math.sin(t*5);
    const z=r*Math.cos(a)+.026*curl+.009*(1-t);
    position.setXYZ(i,x,t-.5,z);
    uv.setXY(i,.23*Math.sin(a)+.36,t*.87);
  }
  branch.computeVertexNormals();
  const wood=new MeshStandardMaterial({color:0x826147,map:garden.bark,roughness:.86});
  return new InstancedMesh(branch,wood,6);
}

// Six pendants take the place of the level plate. All links share a draw call.
function makePendants(wall, w, h, light, grotto, protect) {
  const brass = new MeshStandardMaterial({
    color: BRASS, roughness: 0.32, metalness: 0.74, emissive: WARM_GLOW, emissiveIntensity: 0.21,
  });
  const links = new InstancedMesh(new TorusGeometry(.0024, .00085, 4, 10), brass, 36);
  const caps = new InstancedMesh(new CylinderGeometry(.003, .0075, .006, 8), brass, 6);
  const stone = new OctahedronGeometry(1);
  const gems = new InstancedMesh(stone, new MeshStandardMaterial({
    flatShading: true, metalness: .22, roughness: .18,
  }), 6);
  const gleam = new InstancedMesh(new PlaneGeometry(.064,.064), new MeshBasicMaterial({
    map: textures().glow, transparent: true, blending: AdditiveBlending,
    toneMapped: false, depthWrite: false,
  }), 6);
  const pendants = new Group();
  pendants.name = 'Hanging level gems';
  if(grotto) pendants.position.z=.034;
  pendants.add(links, caps, gems, gleam);
  if(grotto) protect(pendants);
  wall.add(pendants);
  const pose = new Object3D();
  const pitch = Math.min(.035, w*.028);
  function place(mesh, i, x, y, z, rx, ry, rz, yaw, swing) {
    pose.position.set(x,y,z);
    pose.scale.set(rx,ry,rz);
    pose.rotation.set(0,yaw,swing);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  let mounts;
  const swings = Array.from({length:6},(_,i)=>spring(12-Math.min(i,5-i),3.5));
  function update(t, dt=0, wind=0) {
    let link = 0;
    for (let i=0; i<6; i++) {
      const hook=mounts?.[i].hook;
      const x=hook?.x??(i-2.5)*pitch, y=hook?.y??boughY(x,w,h), z=hook?.z??.031;
      const angle=swings[i].step(dt,.15*wind+.009*Math.sin(t*1.9+i*.77));
      const limit=hook ? Math.min(.12,mounts[i].pitch*2.6) : 0;
      const swing=hook ? Math.max(-limit,Math.min(limit,angle)) : angle;
      const count = (hook?3:4) + Math.min(i,5-i);
      const dx = Math.sin(swing), dy = Math.cos(swing);
      for (let j=0; j<count; j++) {
        const d = .005+j*.006;
        place(links,link++,x+dx*d,y-dy*d,z,1,1.6,1,j%2 ? 1.13 : -.26,swing);
      }
      const length = count*.006+.005;
      const cx = x+dx*length, cy = y-dy*length;
      const r = Math.min(.011, (mounts?.[i].pitch??pitch)*.34);
      place(caps,i,cx,cy,z,1,1,1,0,swing);
      const gx = cx+dx*r*1.44, gy = cy-dy*r*1.44;
      place(gems,i,gx,gy,z,r,r*1.67,r,.55+.47*Math.sin(t+i),swing);
      place(gleam,i,gx,gy,z+.013,1,1,1,0,0);
    }
    links.count = link;
    for (const mesh of pendants.children) mesh.instanceMatrix.needsUpdate = true;
  }
  update(0);
  return {
    update,
    fit(anchors) {
      mounts=anchors.crystals;
      pendants.position.z=0;
      update(0);
      for(const mesh of pendants.children) mesh.boundingSphere=null;
    },
    kick(x) {
      swings.forEach((s,i)=>s.kick(.45*Math.tanh(((mounts?.[i].hook.x??(i-2.5)*pitch)-x)*11)));
    },
    setLevel(lv) {
      const lit = ((Math.max(1, lv)-1)%6)+1;
      const colour = new Color(lv<=2 ? 0x00e5ff : lv<=5 ? 0x00e676 : lv<=10 ? 0xffb300 : 0xff2e93);
      light.jewelCount.value = lit;
      light.jewelTint.value.copy(colour);
      const dim = new Color(0x526277), dark = new Color(0);
      for (let i=0; i<6; i++) {
        gems.setColorAt(i,i<lit ? colour : dim);
        gleam.setColorAt(i,i<lit ? colour : dark);
      }
      gems.instanceColor.needsUpdate = gleam.instanceColor.needsUpdate = true;
    },
    dispose() { for (const mesh of pendants.children) mesh.dispose(); },
  };
}

export function createApothecaryShelf({ wallGroup, pw, ph, space, ambience }) {
  const group = new Group();
  const garden = createGarden(wallGroup, group, pw, ph, space, ambience);

  const protect=homeSight(group,garden.magic);
  const pendants = makePendants(wallGroup, pw, ph, garden.lighting.params, garden.grotto, protect);

  const home=garden.magic.home.value;
  const lanternL = makeHangingLantern(-1,pw,ph,home);
  const lanternR = makeHangingLantern(1,pw,ph,home);
  group.add(lanternL.root, lanternR.root);
  protect(lanternR.root);

  // Smooth curved main display planks & glowing rune coasters
  const planksGroup = new Group();
  group.add(planksGroup);
  let currentTiers = [];
  const pose = new Object3D(), tint = new Color();
  // Six colours and two spare bottles. RGBA per slot lets all target
  // highlights share one horizontal, single-pass ring mesh.
  const capacity = 8;
  const pads = new InstancedMesh(new CylinderGeometry(.040,.044,.008,24),
    new MeshStandardMaterial({color:0x1e2248,roughness:.45,metalness:.52}), capacity);
  const rings = new InstancedMesh(new RingGeometry(.036,.044,28),
    new MeshBasicMaterial({vertexColors:true,transparent:true,side:DoubleSide,
      forceSinglePass:true,depthWrite:false}), capacity);
  const colors = new InstancedBufferAttribute(new Float32Array(capacity*4),4);
  rings.geometry.setAttribute('color',colors);

  // Two brass rods per tier. Unit height along local Y.
  const rods = garden.grotto ? oakBrackets(garden) : new InstancedMesh(new CylinderGeometry(.006,.006,1,8),
    new MeshStandardMaterial({color:BRASS_DARK,roughness:.4,metalness:.75}),6);
  group.add(pads,rings,rods);
  for(const batch of [pads,rings,rods]) protect(batch);
  pads.count=rings.count=rods.count=0;
  function setSlotState(index, { colorHex = BRASS, highlight = 0, occupied = true }) {
    if (index>=rings.count) return;
    tint.setHex(colorHex);
    const opacity = highlight>.01 ? .55+.45*highlight : occupied ? .48 : .28;
    colors.setXYZW(index,tint.r,tint.g,tint.b,opacity);
    colors.needsUpdate=true;
  }
  function clearGroup(g) {
    while (g.children.length) {
      const c = g.children[0];
      g.remove(c);
      c.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
    }
  }

  let fitted;
  function seatBrackets(pwCur) {
    rods.count=0;
    for(const [i,tr] of currentTiers.entries()) {
      const width=tr.xMax-tr.xMin+2*tr.pad;
      const {x:cx,y}=planksGroup.children[i].position;
      // Bridge the recessed trunk and the curved back edge of each plank.
      const aimY=Math.max(y-.004,-ph*.5+.038);
      const endZ=tr.z-.065+bow(2*support)+.008;
      const limit = trunkRadius(pwCur) * (garden.grotto ? .55 : .78);
      for (const sx of [-1, 1]) {
        const tipX = cx + sx * width * support;
        const aim=Math.max(-limit,Math.min(limit,tipX));
        const hit=fitted?.peg(aim,aimY);
        const anchorY=hit?.y??aimY;
        const rise=y-.004-anchorY;
        const anchorX=hit?.x??aim;
        const anchorZ=hit ? Math.min(hit.z-.029,endZ-.044) : garden.grotto ? -.086 : -.135;
        const reach=endZ-anchorZ;
        const rodLen = Math.hypot(tipX - anchorX, reach, rise);
        pose.scale.set(1,rodLen,1);
        pose.quaternion.setFromUnitVectors(
          new Vector3(0, 1, 0), new Vector3(tipX - anchorX, rise, reach).normalize()
        );
        pose.position.set((anchorX + tipX) * 0.5, anchorY + rise * 0.5, anchorZ + reach * 0.5);
        pose.updateMatrix();
        rods.setMatrixAt(rods.count++,pose.matrix);
      }
    }

    rods.instanceMatrix.needsUpdate=true;
    rods.boundingSphere=null;
  }

  function setLayout(bottleCount, pwCur, phCur, eyeY = 0.06) {
    const layout = computeRackLayout(bottleCount, pwCur, phCur, eyeY);
    currentTiers = layout.tiers;
    garden.lighting.layout(currentTiers);
    const slots = layout.slots;

    clearGroup(planksGroup);
    pads.count=rings.count=slots.length;

    const plankThick = garden.grotto ? .029 : .022;
    const plankDepth = 0.13;
    for (const tr of layout.tiers) {
      const width = tr.xMax - tr.xMin + 2*tr.pad;
      const cx = (tr.xMin + tr.xMax) * 0.5;
      const y = tr.y + BOTTLE_BOTTOM_Y * tr.scale - plankThick * 0.5 - 0.004;
      const p = makeSmoothCurvedPlank(width, plankDepth, plankThick, garden);
      p.position.set(cx, y, tr.z - plankDepth * 0.5);
      planksGroup.add(p);
      protect(p);
    }
    seatBrackets(pwCur);

    slots.forEach((s,i)=>{
      const ySurf = s.y + BOTTLE_BOTTOM_Y * s.scale;
      pose.scale.set(s.scale,1,s.scale);
      pose.quaternion.identity();
      pose.position.set(s.x,ySurf-.004,s.z);
      pose.updateMatrix();
      pads.setMatrixAt(i,pose.matrix);
      pose.rotation.x=-Math.PI/2;
      pose.position.y=ySurf+.0015;
      pose.updateMatrix();
      rings.setMatrixAt(i,pose.matrix);
      setSlotState(i,{});
    });
    for (const batch of [pads,rings]) {
      batch.instanceMatrix.needsUpdate=true;
      batch.boundingSphere=null;
    }
    return layout;
  }

  return {
    group,
    get ready() { return garden.ready; },
    protect,
    cabW: pw,
    cabH: ph,
    setLayout,
    // Top of the ledge under a point (stage coords), or null: for shadows & light pools
    surfaceBelow(x, y, z) { return ledgeBelow(currentTiers, x, y, z); },
    setLevel(level) {
      pendants.setLevel(level);
      garden.setLevel(level);
    },
    lanterns: [lanternL, lanternR],
    // Finished potions tint the room: `colors` of the corked bottles, `k` 0..1 how much of the level is done
    setRoomTint(colors, k) {
      const c0 = colors[0], c1 = colors[colors.length - 1];
      lanternL.setTint(c0 ?? 0xffbe6b, c0 === undefined ? 0 : 0.35 + 0.65 * k);
      lanternR.setTint(c1 ?? 0xffbe6b, c1 === undefined ? 0 : 0.35 + 0.65 * k);
      garden.enchant(colors, k);
    },
    setSlotState,
    settle(x) {
      pendants.kick(x);
      lanternL.kick(-.075);
      lanternR.kick(.075);
    },
    paths: garden.paths,
    valleyFit: garden.valleyFit,
    gardenUniforms: garden.magic,
    finishFrame: garden.finishFrame,
    bark: garden.bark,
    update(dt, t, head, bottles, hands, pouring, celebrating) {
      // A late fit only moves scenery. Never rebuild active slots, handles
      // or planks in response to a model completing.
      if(!fitted && garden.anchors.oak) {
        fitted=garden.anchors.oak;
        lanternL.fit(fitted);
        lanternR.fit(fitted);
        pendants.fit(fitted);
        seatBrackets(pw);
      }
      garden.update(dt, head, bottles, hands, pouring, celebrating);
      const {wind,lean}=garden.magic;
      pendants.update(t, dt, wind.value);
      lanternL.update(t, 0, dt, lean.value.x);
      lanternR.update(t, 2.1, dt, lean.value.y);
      if(fitted) {
        const {lampL,lampR,flameL,flameR}=garden.magic;
        lanternL.localPos(lampL.value);
        lanternR.localPos(lampR.value);
        flameL.value.copy(lanternL.tint);
        flameR.value.copy(lanternR.tint);
      }
    },
    dispose() {
      pendants.dispose();
      garden.dispose();
      clearGroup(planksGroup);
      for (const batch of [pads,rings,rods]) batch.dispose();
      disposeTree(group);
    },
  };
}
