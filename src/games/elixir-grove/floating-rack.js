// Floating positions, return ripples and the two reveal flowers.
import {
  Group, Mesh, InstancedMesh, InstancedBufferAttribute, Object3D, PlaneGeometry,
  MeshBasicMaterial, PointLight, Sprite, SpriteMaterial, ShaderMaterial,
  Color, DoubleSide, AdditiveBlending,
} from '@iwsdk/core';
import { sculpt } from './harvest-art.js';
import { shootBase } from './glassvine-fit.js';
import { barkRim, barkDoor } from './crown-world/rim.js';
import { textures, disposeTree } from '../kit.js';
import { spring } from './breeze.js';
import { homeSight } from './home-sight.js';
import { createGarden } from './garden.js';
import { lanternSeat } from './wall-fit.js';
import { computeRackLayout, rippleY } from './layout.js';

const BRASS       = 0xd8a654;
// The mystery lights are living flowers. Keep each centre, pendulum
// pivot and reveal radius in the same place as the original hand target.
function makeHangingLantern(side,w,h,home) {
  const {scale,x,y,z,neck}=lanternSeat(side,w,h,home);
  const root=new Group(), hook=new Group(),body=new Group();
  root.position.set(x,y,z);
  hook.position.set(0,neck,0);
  body.position.y=-neck;
  root.add(hook);
  hook.add(body);

  const stem=sculpt();
  const base=shootBase(w,h,side).sub(root.position);
  stem.twig([base.toArray(),[base.x*.51+side*.026,neck+.005,-.112],
    [side*.011,neck+.019,-.046],[0,neck,0]],.0039,0x568144);
  root.add(new Mesh(stem.geometry(),new MeshBasicMaterial({vertexColors:true})));

  const bell=sculpt();
  // Curled sepals turn upward around the pearl. Each of the three
  // pendant dewdrops carries one of the six level-progress lights.
  const {sin,cos,PI}=Math;
  for(let i=0;i<8;i++) {
    const a=i*PI/4;
    bell.surface(6,9,(u,v,add)=>{
      const s=u*2-1, l=sin(v*PI);
      const d=.004+.041*v+.006*l;
      const spread=s*.016*l**.69;
      add(d*cos(a)-spread*sin(a),.042-.052*v+.012*v**6-.004*l*s*s,
        d*sin(a)+spread*cos(a),v>.7?0xb5d257:0x3c9863,u,v,.75+.27*l+.12*cos(a));
    });
  }
  bell.surface(20,12,(u,v,add)=>{
    const r=.022*sin(PI*v)**.68*(1.08-.27*v);
    add(r*cos(PI*2*u),-.027+.053*v,r*sin(PI*2*u),0xffffff,u,2+v);
  });
  for(let i=0;i<3;i++) {
    const x=(i-1)*.019,y=i===1?-.054:-.045;
    bell.twig([[x*.6,-.008,0],[x,-.028,0],[x,y,0]],.001,0xe0974b);
    bell.surface(10,7,(u,v,add)=>{
      const r=.0075*sin(PI*v)*(.85+.36*cos(PI*v));
      add(x+r*cos(PI*2*u),y+.019*v-.009,r*sin(PI*2*u),0xffffff,u,4+i+v*.8);
    });
  }
  const flame=new ShaderMaterial({
    uniforms:{tint:{value:new Color(0xffe4a0)},flicker:{value:1},lit:{value:0},dye:{value:new Color()}},
    vertexColors:true,side:DoubleSide,
    vertexShader:`
      varying vec3 shade,n,view;
      varying float band;
      void main(){
        shade=color;
        band=uv.y;
        n=normalMatrix*normal;
        vec4 p=modelViewMatrix*vec4(position,1.);
        view=-p.xyz;
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`
      uniform vec3 tint,dye;
      uniform float flicker,lit;
      varying vec3 shade,n,view;
      varying float band;
      void main(){
        float face=abs(dot(normalize(n),normalize(view)));
        vec3 c=shade*(.65+.4*face);
        if(band>3.5){
          c=band-4.<lit ? dye*(.72+.56*face)+vec3(.18,.16,.12) : vec3(.053,.136,.171);
          c+=vec3(.55,.77,.9)*pow(face,14.);
        }else if(band>1.5) {
          c=mix(tint*vec3(.86,.45,.16),tint+vec3(.47,.38,.24),face*face)*flicker;
        }else c+=tint*.13*(1.-face);
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const lamp=new Mesh(bell.geometry(),flame);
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
    setLevel(level) {
      const progress=(Math.max(1,level)-1)%6+1;
      flame.uniforms.lit.value=progress-(side<0?0:3);
      flame.uniforms.dye.value.setHex(level<=2?0x00e5ff:level<=5?0x00e676:level<=10?0xffb300:0xff2e93);
    },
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

export function createFloatingRack({ pw, ph, space, ambience, initialEye }) {
  const group = new Group();
  const garden = createGarden(group, pw, ph, space, ambience, initialEye);

  const protect=homeSight(group,garden.magic);
  // The hole's bark lip, and the knot that peels open on arrival.
  const frame=barkRim(pw,ph,garden.magic);
  group.add(frame);
  protect(frame);
  const knot=barkDoor(pw,ph);
  group.add(knot.mesh);
  protect(knot.mesh);
  const home=garden.magic.home.value;
  const lanternL = makeHangingLantern(-1,pw,ph,home);
  const lanternR = makeHangingLantern(1,pw,ph,home);
  for(const lantern of [lanternL,lanternR]) {
    group.add(lantern.root);
    protect(lantern.root);
  }

  // One batch of shallow, translucent ripples. They stay at the fitted
  // return points when either hand lifts a bottle.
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
    protect,
    setLayout,
    setLevel(level) {
      lanternL.setLevel(level);
      lanternR.setLevel(level);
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
    settle() {
      lanternL.kick(-.075);
      lanternR.kick(.075);
    },
    paths: garden.paths,
    fit: garden.fit,
    gardenUniforms: garden.magic,
    finishFrame: garden.finishFrame,
    update(dt, t, head, bottles, hands, pouring, celebrating) {
      garden.update(dt, head, bottles, hands, pouring, celebrating);
      knot.update(dt);
      const {lean}=garden.magic;
      lanternL.update(t, 0, dt, lean.value.x);
      lanternR.update(t, 2.1, dt, lean.value.y);
      const {lampL,lampR}=garden.magic;
      lanternL.localPos(lampL.value);
      lanternR.localPos(lampR.value);
    },
    dispose() {
      garden.dispose();
      knot.dispose();
      rings.dispose();
      disposeTree(group);
    },
  };
}
