// Floating bottle positions, arch lanterns and level pendants.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, CylinderGeometry,
  TorusGeometry, OctahedronGeometry, PlaneGeometry,
  LatheGeometry, ShaderMaterial, Vector2,
  MeshStandardMaterial, MeshBasicMaterial, PointLight, Sprite, SpriteMaterial,
  Color, Vector3, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { TubeGeometry, CatmullRomCurve3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { textures, disposeTree } from '../kit.js';
import { spring } from './breeze.js';
import { homeSight } from './home-sight.js';
import { createGarden } from './garden.js';
import { lanternSeat } from './wall-fit.js';
import { canopyFrame } from './bank-oak.js';
import { computeRackLayout, rippleY } from './layout.js';

const BRASS       = 0xd8a654;
const WARM_GLOW   = 0xffc870;

// Keep the bracket seated on wood even on a wall narrower than the rack.
// All metalwork, including the three links, shares the old arm's draw call.
function makeHangingLantern(side,w,h,home,frame) {
  const {scale,x,y,neck,chain}=lanternSeat(side,w,h,home);
  const root=new Group();
  root.position.set(x,y,.164);
  const tube=(points,r)=>new TubeGeometry(new CatmullRomCurve3(
    points.map(([a,b,c])=>new Vector3(a,b,c))),14,r,7,false);
  const gold=new MeshStandardMaterial({color:0xbd7c38,roughness:.48,metalness:.57});
  function mountArm(base,crystals) {
    const pieces=[];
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
    for(let i=0;i<3;i++) pieces.push(new TorusGeometry(.0048,.00135,5,10)
      .scale(.77,1.24,1).rotateY(i%2 ? Math.PI*.5 : 0).translate(0,neck+.004+i*.008,0));
    root.add(new Mesh(mergeGeometries(pieces),gold));
    for(const g of pieces) g.dispose();
  }
  const index=side<0 ? 0 : 1;
  mountArm(frame.lamps[index],frame.crystals.slice(index*3,index*3+3));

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

// Six pendants take the place of the level plate. All links share a draw call.
function makePendants(wall, mounts, protect) {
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
  pendants.add(links, caps, gems, gleam);
  protect(pendants);
  wall.add(pendants);
  const pose = new Object3D();
  function place(mesh, i, x, y, z, rx, ry, rz, yaw, swing) {
    pose.position.set(x,y,z);
    pose.scale.set(rx,ry,rz);
    pose.rotation.set(0,yaw,swing);
    pose.updateMatrix();
    mesh.setMatrixAt(i,pose.matrix);
  }
  const swings = Array.from({length:6},(_,i)=>spring(12-Math.min(i,5-i),3.5));
  function update(t, dt=0, wind=0) {
    let link = 0;
    for (let i=0; i<6; i++) {
      const {hook:{x,y,z},pitch}=mounts[i];
      const angle=swings[i].step(dt,.15*wind+.009*Math.sin(t*1.9+i*.77));
      const limit=Math.min(.12,pitch*2.6);
      const swing=Math.max(-limit,Math.min(limit,angle));
      const count = 3 + Math.min(i,5-i);
      const dx = Math.sin(swing), dy = Math.cos(swing);
      for (let j=0; j<count; j++) {
        const d = .005+j*.006;
        place(links,link++,x+dx*d,y-dy*d,z,1,1.6,1,j%2 ? 1.13 : -.26,swing);
      }
      const length = count*.006+.005;
      const cx = x+dx*length, cy = y-dy*length;
      const r = Math.min(.011, pitch*.34);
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
    kick(x) {
      swings.forEach((s,i)=>s.kick(.45*Math.tanh((mounts[i].hook.x-x)*11)));
    },
    setLevel(lv) {
      const lit = ((Math.max(1, lv)-1)%6)+1;
      const colour = new Color(lv<=2 ? 0x00e5ff : lv<=5 ? 0x00e676 : lv<=10 ? 0xffb300 : 0xff2e93);
      const dim = new Color(0x526277), dark = new Color(0);
      for (let i=0; i<6; i++) {
        gems.setColorAt(i,i<lit ? colour : dim);
        gleam.setColorAt(i,i<lit ? colour : dark);
      }
      gems.instanceColor.needsUpdate = gleam.instanceColor.needsUpdate = true;
    },
    dispose() {
      // Release the instanced chains and crystals before the garden.
      pendants.removeFromParent();
      for (const mesh of pendants.children) {
        mesh.dispose();
        mesh.geometry.dispose();
      }
      brass.dispose();
      gems.material.dispose();
      gleam.material.dispose();
    },
  };
}

export function createFloatingRack({ pw, ph, space, ambience }) {
  const group = new Group();
  const garden = createGarden(group, pw, ph, space, ambience);

  const protect=homeSight(group,garden.magic);
  const frame=canopyFrame(pw,ph);
  const pendants=makePendants(group,frame.crystals,protect);

  const home=garden.magic.home.value;
  const lanternL = makeHangingLantern(-1,pw,ph,home,frame);
  const lanternR = makeHangingLantern(1,pw,ph,home,frame);
  for(const lantern of [lanternL,lanternR]) {
    group.add(lantern.root);
    protect(lantern.root);
  }

  // One batch of shallow, translucent ripples. They stay at the fitted
  // return points when either hand lifts a bottle. No invisible shelf.
  const pose=new Object3D(), tint=new Color(),capacity=8;
  const colors=new InstancedBufferAttribute(new Float32Array(capacity*4),4);
  const disc=new PlaneGeometry(.129,.129);
  disc.setAttribute('aura',colors);
  const rings=new InstancedMesh(disc,new ShaderMaterial({
    uniforms:{clock:garden.magic.time},
    transparent:true,side:DoubleSide,forceSinglePass:true,depthWrite:false,
    vertexShader:`
      attribute vec4 aura;
      varying vec2 point;
      varying vec4 light;
      void main(){
        point=2.*uv-1.;
        light=aura;
        gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock;
      varying vec2 point;
      varying vec4 light;
      void main(){
        float r=length(point);
        float blur=max(.012,fwidth(r));
        float pulse=sin(.93*clock+4.*point.x-2.*point.y);
        float ring=1.-smoothstep(.009,.018+blur,abs(r-.64));
        float echo=1.-smoothstep(.0,.027+blur,abs(r-.78-.036*pulse));
        float aura=1.-smoothstep(.05,.87,r);
        float shine=pow(max(0.,pulse),6.);
        float alpha=(.31*aura+.81*ring+echo*(.13+.39*shine))*light.a;
        vec3 c=mix(light.rgb,vec3(1.,.9,.59),.17+.41*ring+.29*shine);
        gl_FragColor=vec4(c,min(1.,alpha)*(1.-smoothstep(.89,1.,r)));
        #include <colorspace_fragment>
      }`,
  }),capacity);
  rings.name='Bottle return ripples';
  protect(rings);
  group.add(rings);
  rings.count=0;
  function setSlotState(index,{colorHex=BRASS,highlight=0,occupied=true}) {
    if(index>=rings.count) return;
    tint.setHex(colorHex);
    const strength=(occupied?.62:.49)+.51*highlight;
    colors.setXYZW(index,tint.r,tint.g,tint.b,strength);
    colors.needsUpdate=true;
  }

  function setLayout(bottleCount, pwCur, phCur, eyeY=.06) {
    const layout=computeRackLayout(bottleCount,pwCur,phCur,eyeY);
    rings.count=layout.slots.length;
    layout.slots.forEach((s,i)=>{
      pose.position.set(s.x,rippleY(s),s.z);
      pose.scale.setScalar(s.scale);
      pose.rotation.x=-Math.PI/2+.16;
      pose.updateMatrix();
      rings.setMatrixAt(i,pose.matrix);
      setSlotState(i,{});
    });
    rings.instanceMatrix.needsUpdate=true;
    rings.boundingSphere=null;
    return layout;
  }

  return {
    group,
    get ready() { return garden.ready; },
    protect,
    setLayout,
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
    fit: garden.fit,
    gardenUniforms: garden.magic,
    finishFrame: garden.finishFrame,
    bark: garden.bark,
    update(dt, t, head, bottles, hands, pouring, celebrating) {
      garden.update(dt, head, bottles, hands, pouring, celebrating);
      const {wind,lean}=garden.magic;
      pendants.update(t, dt, wind.value);
      lanternL.update(t, 0, dt, lean.value.x);
      lanternR.update(t, 2.1, dt, lean.value.y);
      const {lampL,lampR,flameL,flameR}=garden.magic;
      lanternL.localPos(lampL.value);
      lanternR.localPos(lampR.value);
      flameL.value.copy(lanternL.tint);
      flameR.value.copy(lanternR.tint);
    },
    dispose() {
      pendants.dispose();
      garden.dispose();
      rings.dispose();
      disposeTree(group);
    },
  };
}
