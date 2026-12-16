// Woodland valley behind the wall, carved tree at the opening, living plants in the room.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedBufferAttribute, InstancedMesh, Mesh,
  MeshBasicMaterial, ShaderMaterial, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector2, Vector3, Vector4,
} from '@iwsdk/core';
import { VINE_COUNT, gardenStage, HOME_VERTEX, HOME_FRAGMENT } from './room-garden.js';
import { BRUSH, trackHands } from './proximity.js';
import { dressWindow, SPRAY } from './living-edge.js';
import { breeze, GUST } from './breeze.js';
import { createLighting, WINDOW_LIGHT } from './lighting.js';
import { enchantment } from './enchantment.js';
import { createDrift } from './drift.js';
import { createValley } from './valley.js';
import { gardenPaths, growGarden, homeLane } from './vines.js';
import { nectarFlights } from './nectar.js';
import { createButterflies } from './butterflies.js';
import { createWisps } from './wisps.js';
import { mountTree } from './elderbloom.js';
import { makeTree, trunkRadius } from './tree-shape.js';
import valleyUrl from './art/valley.webp?url';
import barkUrl from './art/bark.webp?url';
import leavesUrl from './art/botanical.webp?url';

const { sin, cos, PI, min, max } = Math;

function frame(w,h,bark) {
  const geometry = new BufferGeometry();
  const xyz = [], uv = [], rgb = [], index = [];
  for (const part of makeTree(w,h)) {
    const base = xyz.length / 3;
    xyz.push(...part.position);
    uv.push(...part.uv);
    rgb.push(...part.color);
    for (const i of part.index) index.push(i+base);
  }
  geometry.setAttribute('position', new Float32BufferAttribute(xyz,3));
  geometry.setAttribute('uv', new Float32BufferAttribute(uv,2));
  geometry.setAttribute('color', new Float32BufferAttribute(rgb,3));
  geometry.setIndex(index);
  const mesh = new Mesh(geometry, new MeshBasicMaterial({
    map: bark, color: 0xd9d6cf, side: DoubleSide, vertexColors: true, toneMapped: false,
  }));
  mesh.name = 'Elder tree';
  return mesh;
}

function plants(group, w,h, atlas, magic) {
  const s = min(w/1.12,h/0.68,1.48);
  const cards = [];
  const r = trunkRadius(w), span = w/2-r;
  const leaf = (tile,x,y,z,size,angle) =>
    cards.push({ tile,x,y,z,size:size*s,angle });
  for (const side of [-1,1]) {
    // Anchor each sprig by its cut stem. Alternate upright sprays with
    // trailing ivy and leave a pocket of open bark above each lantern.
    for (let i=0; i<10; i++) {
      const t=(i+.21*sin(i*2.81+side)*sin(PI*i/9))/9, x=side*(max(.124,.12*w)+t*(.485*w-max(.124,.12*w)));
      const y=h*.474+s*(.011*sin(i*2.2+side)+.004*cos(i+side));
      const lamp=Math.abs(x-side*.4*w)<.066;
      const trail=!lamp && i>0 && i%3!==0;
      leaf(i===(side<0?3:5)||i===9?2:0,x,y,.048,i===0?.072:.107+.026*cos(i*4+side),
        (trail ? PI : 0)+side*.62*sin(i+side));
      if (i===2 || i===9) leaf(3,x,y-.025*s,.065,.107,side*.48);
    }
    // Fuchsias flower up and out from the lower ridge of the crown.
    // Keep the bells upright and in front of the trailing ivy.
    leaf(1,side*.305*w,.394*h,.071,.124,-side*.26);
    leaf(0,side*.406*w,.47*h,.063,.068,side*1.9);
    for (let i=0; i<=6; i++) {
      const t=i/6, x=side*(r+span*t);
      const y=-.479*h+.008*sin(5*i+side);
      leaf(i%2?2:0,x,y,.041,.083+.021*cos(i*1.9+side),.65*sin(i+side));
      if (i%3===0) leaf(3,x,y,.053,.074,side*.57);
    }
    for (const i of [-1,1]) {
      const y=i*.25*h;
      if(Math.hypot(side*.49*w-magic.home.value.x,y-magic.home.value.y)>.16) {
        leaf(0,side*.49*w,y,.049,.115,PI+side*.42);
        leaf(i>0?1:2,side*.493*w,y,.043,.088,side*1.12);
      }
      leaf(i>0?0:2,side*(r+.013),i*.33*h,.039,.099,i>0 ? PI-side*.4 : side*.45);
    }
    leaf(2,side*.45*w,-h*.372,.044,.093,-side*.54);
    leaf(3,side*.446*w,-h*.391,.053,.073,side*.43);
  }

  // Keep the four painted species close to the bark in one draw. Each
  // plug starts below the front of its burl, held still through a gust.
  const mat = new ShaderMaterial({
    uniforms:{ ...magic, atlas:{value:atlas} },
    side:DoubleSide,
    vertexShader:`
      ${WINDOW_LIGHT}
      ${BRUSH}
      ${HOME_VERTEX}
      ${GUST}
      attribute vec4 spray;
      uniform vec2 lean;
      uniform vec3 veinCentre, veinLight;
      varying vec2 st;
      varying vec3 lighting;
      void main() {
        vec3 fold=position;
        // A small turn and a forward curl distinct to each rooted spray.
        fold.z+=spray.w*fold.x*uv.y;
        vec3 pos=(instanceMatrix*vec4(fold,1.)).xyz;
        float tip=smoothstep(.12,1.,position.y);
        float flex=tip*((pos.x<0. ? lean.x : lean.y)+.46*gustAt(pos));
        pos.x+=flex*(.0031+.0011*sin(1.7*time+pos.y*23.+pos.x*17.));
        pos.y+=.0007*sin(2.*time+pos.x*8.)*flex;
        if (abs(pos.x)>.36) pos=brushed(pos,.024*tip);
        vec2 tile=vec2(.5*sign(spray.z)*(uv.x-.5)+.25,.5*uv.y);
        st=spray.xy+.007+.972*tile;
        lighting=windowLight(pos)*abs(spray.z)*(.35+.50*smoothstep(.025,.69,position.y));
        vec3 d=pos-veinCentre;
        lighting+=veinLight*1.6*max(0.,1.-dot(d,d)*33.);
        gl_Position = gardenProjection(modelViewMatrix*vec4(pos,1.));
      }`,
    fragmentShader:`
      ${HOME_FRAGMENT}
      uniform sampler2D atlas;
      ${SPRAY}
      varying vec2 st;
      varying vec3 lighting;
      void main() {
        vec4 c=texture2D(atlas,st);
        if(c.a<.44 || inHomeView()) discard;
        gl_FragColor=vec4(sprayColour(c.rgb)*lighting,1.);
        #include <colorspace_fragment>
      }`,
  });
  const geo=new PlaneGeometry(1,1,4,4);
  const {uv,position}=geo.attributes;
  const rows=[0,.14,.43,.74,1];
  for(let j=0;j<uv.count;j++) {
    const x=uv.getX(j), y=rows[Math.round(4*uv.getY(j))];
    const collar=min(1,y*6);
    // The cut stalks lie just left of the atlas midpoint. Bury the
    // bottom row, then flare above the socket before the first leaves.
    const dx=(x-.5)*(.52+.48*collar);
    position.setXYZ(j,dx,y-.027,
      .14*sin(x*PI)*sin(y*PI)+.07*y*y-.04*(1-collar));
    uv.setY(j,y);
  }
  const spray=new InstancedBufferAttribute(new Float32Array(cards.length*4),4);
  geo.setAttribute('spray',spray);
  const mesh=new InstancedMesh(geo,mat,cards.length);
  mesh.name='Wild garden';
  group.add(mesh);
  const temp=new Object3D();
  cards.forEach((c,i)=>{
    const {tile}=c, mirror=sin(i*2.34)<0 ? -1 : 1;
    spray.setXYZW(i,.5*(tile%2),tile<2?.5:0,mirror*(.93+.074*cos(i*1.4)),.115*sin(i*4.1));
    temp.position.set(c.x,c.y,c.z);
    temp.rotation.set(tile===1 ? .12 : .18*sin(i*7),tile===1 ? .04 : .26*cos(i*5),c.angle);
    temp.scale.setScalar(c.size);
    temp.updateMatrix();
    const m=temp.matrix.elements;
    const reach=.5*Math.abs(m[2])+Math.abs(m[6])+.25*Math.abs(m[10]);
    const flatten=min(1,(.088-c.z)/reach);
    for(const k of [2,6,10]) m[k]*=flatten;
    mesh.setMatrixAt(i,temp.matrix);
  });
  return {cards,dispose(){atlas.dispose();mesh.dispose();}};
}

export function createGarden(wall,room,w,h,space,ambience) {
  const loader = new TextureLoader();
  let pending=0;
  function load(url) {
    pending++;
    const tex=loader.load(url,()=>{pending--;},undefined,()=>{
      pending--;
      console.warn('Potion Pour could not load',url);
    });
    tex.colorSpace=SRGBColorSpace;
    tex.anisotropy=4;
    return tex;
  }
  const bark=load(barkUrl), landscape=load(valleyUrl);
  bark.wrapS=bark.wrapT=RepeatWrapping;
  const effects = enchantment();
  const lighting = createLighting(w,h,effects.params.sunlight,bark);
  const updateWind = breeze();
  const magic = {
    grips:{value:[new Vector4(0,0,0,0),new Vector4(0,0,0,0)]},
    floorY:{value:space?.floorY ?? -1.4},
    sapActive:{value:0}, harvestFocus:{value:0}, pouring:{value:false},
    sap:{value:Array.from({length:VINE_COUNT},()=>new Vector4(0,0,0,-1))},
    unfurled:{value:new Float32Array(VINE_COUNT)}, load:{value:new Float32Array(VINE_COUNT)},
    pondCall:{value:new Vector4(0,0,0,-1)},
    shopWarmth:{value:0},smoke:{value:Array.from({length:7},()=>new Vector4(0,0,0,0))},
    // Eight fruiting tips and one airborne vial. A new bud can form on
    // a branch while its previous harvest is still on the way to the shop.
    berries:{value:Array.from({length:VINE_COUNT+1},()=>({centre:new Vector3(),tint:new Color(),size:0}))},
    keepsakes:{value:Array.from({length:6},()=>new Color(0))},
    still:{value:new Vector2()}, season:{value:0},
    front:{value:new Vector3()}, lean:{value:new Vector2()}, focus:{value:0}, celebrate:{value:0},
    ...lighting.params, ...effects.params, pulse: {value:0}, growth: {value:.06}, enchant: {value:new Color(0)},
    home: {value:homeLane(w,space)}, homeReach:{value:0}, head: {value:new Vector3(0,0,10)},
    left: {value:new Vector3(0,0,10)}, right: {value:new Vector3(0,0,10)},
  };
  const atlas=load(leavesUrl);
  const valley = createValley(w,h,landscape,magic,atlas,bark);
  wall.add(valley.mesh);
  const foliage = plants(room,w,h,atlas,magic);
  dressWindow(room,w,h,magic,bark,atlas,foliage.cards);
  const paths = gardenPaths(w,h,space);
  const vines=growGarden(room,paths,magic,bark,space);
  const tree = mountTree(wall, w, h, () => frame(w,h,bark), lighting, foliage.cards, magic.home.value, vines.seat);
  const petals = createDrift(room,w,h,space,magic);
  const insects = createButterflies(room,paths,w,h,magic,valley.anchors);
  const wildlife = nectarFlights(room,paths,space,magic);
  const lights = createWisps(room,w,h,paths,insects.flights,magic,space,valley,vines.dew);
  const tint = new Color(0), tmp = new Color();
  let colors = [];
  let seasonTarget = 0;
  const planted=[];
  const flower=new Color();
  return {
    get ready(){ return pending===0 && tree.ready && valley.ready; },
    bark, lighting, magic, valleyFit:valley.fit,
    paths,
    setLevel(level) {
      // Earn a little more room growth with each solve, up to the full rack.
      // A retry or undo never takes a branch away during this visit.
      seasonTarget = max(seasonTarget,gardenStage(level));
    },
    enchant(next,k) {
      magic.pulse.value = next.length > colors.length || k===1 ? 1 : 0;
      effects.set(next);
      for (const hex of next) if (!planted.includes(hex) && planted.length<6) planted.push(hex);
      colors = next;
      tint.setRGB(0,0,0);
      for (const hex of colors) tint.add(tmp.setHex(hex));
      tint.multiplyScalar((.45+.55*k)/max(1,colors.length));
    },
    update(dt,head,bottles,hands,pouring,celebrating) {
      const age = magic.time.value += dt;
      trackHands(magic.grips.value,hands,dt);
      if (head?.isVector3) magic.head.value.copy(head);
      let held = 0;
      for (const b of bottles ?? []) if (b.held) {
        const last = held ? magic.right.value : magic.left.value;
        const still = magic.still.value;
        const calm = !pouring && last.distanceTo(b.root.position)<.12*dt;
        const amount = still.getComponent(held);
        still.setComponent(held, amount+(Number(calm)-amount)*(1-Math.exp(-dt*(calm ? 2 : 9))));
        last.copy(b.root.position);
        if (++held===2) break;
      }
      if (held<2) { magic.right.value.z=10; magic.still.value.y=0; }
      if (!held) { magic.left.value.z=10; magic.still.value.x=0; }
      magic.pouring.value=!!pouring;
      magic.focus.value += ((pouring ? 1 : held ? .35 : 0)-magic.focus.value)*(1-Math.exp(-dt*6));
      magic.celebrate.value += (Number(!!celebrating)-magic.celebrate.value)*(1-Math.exp(-dt*3));
      updateWind(dt,magic);
      const pulse = magic.pulse.value = max(0,magic.pulse.value-dt*.49);
      // Growth persists across levels. The first cork speeds up the unfurling.
      magic.growth.value = min(1,magic.growth.value + dt*(.043+.17*pulse));
      // Let the supporting vines reach their forks before sprouting.
      if (magic.growth.value >= .64) {
        magic.season.value = min(seasonTarget,magic.season.value+dt*(.037+.055*pulse));
      }
      for(let i=0;i<planted.length;i++) {
        magic.keepsakes.value[i].lerp(flower.setHex(planted[i]),min(1,dt*3));
      }
      magic.enchant.value.lerp(tmp.copy(tint).multiplyScalar(1+1.45*pulse),min(1,dt*4));
      effects.update(dt);
      petals.update(age);
      insects.update(age,colors,dt);
      wildlife.update(age);
      ambience?.(magic,insects.flights,wildlife.hover);
    },
    // Read the current frame's sap, tips and flight poses after the harvest.
    finishFrame(dt) {
      vines.reveal();
      lights.update(dt,magic.time.value,colors);
    },
    dispose() {
      petals.dispose();
      insects.dispose();
      wildlife.dispose();
      lights.dispose();
      foliage.dispose();
      valley.dispose();
      tree.dispose();
      bark.dispose();
      landscape.dispose();
    },
  };
}
