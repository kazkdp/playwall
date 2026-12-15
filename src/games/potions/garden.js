// Painted valley behind the wall, carved tree at the opening, living plants in the room.
import {
  BufferGeometry, Color, DoubleSide, Float32BufferAttribute, InstancedMesh, Mesh,
  MeshBasicMaterial, ShaderMaterial, Object3D, PlaneGeometry, RepeatWrapping, SRGBColorSpace, TextureLoader, Vector3,
} from '@iwsdk/core';
import { createValley } from './valley.js';
import { gardenPaths, growGarden, homeLane } from './vines.js';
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
    map: bark, side: DoubleSide, vertexColors: true, toneMapped: false,
  }));
  mesh.name = 'Elder tree';
  return mesh;
}

function plants(group, w,h, atlas) {
  const s = min(w/1.12,h/0.68,1.48);
  const cards = [];
  const r = trunkRadius(w), span = w/2-r;
  const leaf = (tile,x,y,z,size,angle) =>
    cards.push({ tile,x,y,z,size:size*s,angle });
  for (const side of [-1,1]) {
    // A crown, ground cover and alternating wood violets and fuchsias.
    for (let i=0; i<=9; i++) {
      const t=i/9, x=side*(.12*w+t*w*.37);
      const y=h*(.465+.028*sin(i*2.2+side));
      leaf(i===3||i===8?2:0,x,y,.057,i===0?.08:.13+.034*cos(i*4+side),side*(t-.5)*2);
      if (i===2 || i===5 || i===9) leaf(i===5?1:3,x,y-.026*s,.078,.107,side*.21);
    }
    for (let i=0; i<=6; i++) {
      const t=i/6, x=side*(r+span*t);
      leaf(i%2?2:0,x,h*(-.436+.031*sin(5*i+side)),.052,.126,.51*sin(i+side));
      if (i%3===0) leaf(3,x,-.419*h,.078,.090,.3*i);
    }
    for (const i of [-1,1]) {
      leaf(0,side*.49*w,i*.25*h,.054,.124,side*.36);
      leaf(i>0?1:2,side*.493*w,i*.20*h,.069,.093,side*.24);
      leaf(i>0?0:2,side*(r+.02),i*.31*h,.055,.112,side*.48);
    }
    leaf(2,side*.41*w,-h*.34,.065,.108,-side*.52);
    leaf(3,side*.441*w,-h*.367,.085,.073,side*.25);
    // Inner ledge herbs at three depths. Each eye sees a different overlap
    // between these, the timber sill and the painted path behind them.
    for(let i=0; i<6; i++) {
      const x = r + span*(.18+.13*i);
      leaf(i%3===0 ? 3 : 2,side*x,-h*(.448+.028*sin(i*3.6)), -.155-.052*(i%3),
        .088+.023*sin(3*i+side),.64*cos(i+side));
    }
  }

  // Four batches of gently folded leaves share one cutout atlas.
  const mat = new ShaderMaterial({
    uniforms:{ atlas:{value:atlas}, bounds:{value:[w,h]} },
    side:DoubleSide,
    vertexShader:`
      varying vec3 pos, eye;
      varying vec2 st;
      void main() {
        eye = (inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        pos = (instanceMatrix*vec4(position,1.)).xyz;
        st = uv;
        gl_Position = projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      uniform sampler2D atlas;
      uniform vec2 bounds;
      varying vec3 pos, eye;
      varying vec2 st;
      void main() {
        if (pos.z < -.09) {
          vec2 hit = mix(eye.xy,pos.xy,eye.z/max(.001,eye.z-pos.z));
          if (eye.z <= 0. || any(greaterThan(abs(hit),bounds*.5))) discard;
        }
        vec4 c=texture2D(atlas,st);
        if(c.a<.44) discard;
        gl_FragColor=vec4(c.rgb*(pos.z < -.09 ? .69 : 1.),1.);
        #include <colorspace_fragment>
      }`,
  });
  const lists = [];
  for (let tile=0; tile<4; tile++) {
    const geo = new PlaneGeometry(1,1,3,3);
    const {uv,position} = geo.attributes;
    for(let j=0; j<uv.count; j++) {
      const x=uv.getX(j), y=uv.getY(j);
      position.setZ(j,.085*sin(x*PI)*sin(y*PI));
      uv.setXY(j,(tile%2 + .014+x*.972)/2, (1-Math.floor(tile/2)+.014+y*.972)/2);
    }
    const items = cards.filter(c=>c.tile===tile);
    const mesh = new InstancedMesh(geo,mat,items.length);
    mesh.name = 'Wild garden '+tile;
    group.add(mesh);
    lists.push(mesh);
    const temp = new Object3D();
    items.forEach((c,i)=>{
      temp.position.set(c.x,c.y,c.z);
      temp.rotation.set(.34*sin(i*7),.39*cos(i*5),c.angle);
      temp.scale.setScalar(c.size);
      temp.updateMatrix();
      if (Math.abs(c.x) < .28+c.size*.72) {
        const m = temp.matrix.elements;
        const reach = .5*(Math.abs(m[2])+Math.abs(m[6]))+.085*Math.abs(m[10]);
        m[14] = min(m[14],.089-reach);
      }
      mesh.setMatrixAt(i,temp.matrix);
    });
  }
  return { dispose(){ atlas.dispose(); for(const mesh of lists) mesh.dispose(); } };
}

export function createGarden(wall,room,w,h,space,onBloom) {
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
  const magic = {
    time: {value:0}, pulse: {value:0}, growth: {value:.06}, enchant: {value:new Color(0)},
    home: {value:homeLane(w,space)}, head: {value:new Vector3(0,0,10)},
    left: {value:new Vector3(0,0,10)}, right: {value:new Vector3(0,0,10)},
  };
  const valley = createValley(w,h,landscape,magic);
  wall.add(valley.mesh);
  const tree = mountTree(wall, w, h, () => frame(w,h,bark));
  const foliage = plants(room,w,h,load(leavesUrl));
  const paths = gardenPaths(w,h,space);
  growGarden(room,paths,magic);
  const insects = createButterflies(room,paths,w,h,magic);
  const lights = createWisps(room,w,h,paths,insects.flights,magic,space,valley,onBloom);
  const tint = new Color(0), tmp = new Color();
  let colors = [];
  return {
    get ready(){ return pending===0 && tree.ready; },
    bark,
    release: lights.release,
    enchant(next,k) {
      if (next.length < colors.length) lights.reset();
      magic.pulse.value = next.length > colors.length || k===1 ? 1 : 0;
      colors = next;
      tint.setRGB(0,0,0);
      for (const hex of colors) tint.add(tmp.setHex(hex));
      tint.multiplyScalar((.45+.55*k)/max(1,colors.length));
    },
    update(dt,head,bottles) {
      const age = magic.time.value += dt;
      if (head?.isVector3) magic.head.value.copy(head);
      magic.left.value.set(0,0,10);
      magic.right.value.set(0,0,10);
      let first = true;
      for (const b of bottles ?? []) if (b.held) {
        (first ? magic.left : magic.right).value.copy(b.root.position);
        first = false;
      }
      const pulse = magic.pulse.value = max(0,magic.pulse.value-dt*.49);
      // Growth persists across levels. The first cork speeds up the unfurling.
      magic.growth.value = min(1,magic.growth.value + dt*(.043+.17*pulse));
      magic.enchant.value.lerp(tmp.copy(tint).multiplyScalar(1+1.45*pulse),min(1,dt*4));
      insects.update(age,colors);
      lights.update(dt,age,colors);
    },
    dispose() {
      insects.dispose();
      lights.dispose();
      foliage.dispose();
      tree.dispose();
      bark.dispose();
      landscape.dispose();
    },
  };
}
