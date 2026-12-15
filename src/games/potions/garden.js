// Painted valley behind the wall, carved tree at the opening, living plants in the room.
import {
  AdditiveBlending, BufferGeometry, CatmullRomCurve3, Color, DoubleSide,
  Float32BufferAttribute, Group, InstancedMesh, Mesh, MeshBasicMaterial,
  Object3D, PlaneGeometry, Points, PointsMaterial, RepeatWrapping,
  ShaderMaterial, SRGBColorSpace, TextureLoader, TubeGeometry, Vector3,
} from '@iwsdk/core';
import { canvasTex, textures } from '../kit.js';
import { mountTree } from './elderbloom.js';
import { makeTree, trunkRadius } from './tree-shape.js';
import valleyUrl from './art/valley.webp?url';
import barkUrl from './art/bark.webp?url';
import leavesUrl from './art/botanical.webp?url';

const { sin, cos, PI, min, max } = Math;
const clamp = x => max(0, min(1, x));

function valley(w, h, painting) {
  // Project the eye ray through the actual wall. The water is closer than the
  // skyline. A soft shoulder at the painting edges allows off-axis viewing.
  const width = (w/2 + trunkRadius(w)) * 1.99;
  const height = max(h, width*.38);
  const material = new ShaderMaterial({
    uniforms: {
      art: { value: painting }, time: { value: 0 },
      frame: { value: [w,h] }, extent: { value: [width,height] },
      enchant: { value: new Color(0) },
    },
    vertexShader: `
      varying vec3 eye, pos;
      void main() {
        eye = (inverse(modelMatrix) * vec4(cameraPosition,1.)).xyz;
        pos = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos,1.);
      }`,
    fragmentShader: `
      uniform sampler2D art;
      uniform vec2 frame, extent;
      uniform vec3 enchant;
      uniform float time;
      varying vec3 eye, pos;
      void main() {
        vec2 ray = (pos.xy-eye.xy)/max(0.001,eye.z-pos.z);
        vec2 hit = eye.xy + ray*eye.z;
        if (eye.z <= 0. || any(greaterThan(abs(hit),frame*.5))) discard;
        float depth = mix(.30,1.32,smoothstep(-.46,.45,hit.y/frame.y));
        vec2 p = (hit + ray*depth + vec2(0.,.04*depth))/(extent*(1.+depth));
        // Preserve both landmarks when the player leans in to grab the back tier.
        p.x = mix(hit.x/extent.x, p.x, .71);
        vec2 edge = max(abs(p)-.39,0.);
        vec2 uv = .5 + sign(p)*(min(abs(p),.39)+.109*edge/(edge+.109));
        float pool = smoothstep(.57,.67,uv.x)*(1.-smoothstep(.23,.29,uv.y));
        float falls = 1.-smoothstep(.016,.064,abs(uv.x-.724-.13*uv.y));
        falls *= smoothstep(.27,.34,uv.y)*(1.-smoothstep(.69,.81,uv.y));
        uv.y += .0016*pool*sin(uv.y*180.+uv.x*42.+time*2.3);
        vec3 c = texture2D(art,uv).rgb;
        float ripple = sin(uv.y*119.+time*5.+5.*sin(uv.x*110.));
        float glint = pool*pow(max(0.,ripple),14.)*.29 + falls*(.5+.5*ripple)*.14;
        c += glint*smoothstep(.22,.75,c.b)*vec3(.8,.97,1.);
        vec2 hearth = (uv-vec2(.221,.45))*vec2(9.,14.);
        c += vec3(1.,.49,.08)*exp(-dot(hearth,hearth))*(.09+.035*sin(2.*time));
        c += enchant*(.1+.5*glint);
        gl_FragColor = vec4(c*(1.-.84*smoothstep(.0,.28,length(edge))),1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh = new Mesh(new PlaneGeometry(w+1.6,h+1.6).translate(0,0,-0.14), material);
  mesh.name = 'Valley through the roots';
  return mesh;
}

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
  const shoots = [], cards = [];
  const stemMat = new MeshBasicMaterial({vertexColors:true});
  const r = trunkRadius(w), span = w/2-r;
  const leaf = (tile,x,y,z,size,angle,delay=0) =>
    cards.push({ tile,x,y,z,size:size*s,angle,delay });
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
    // Keep the right-hand Home ring open.
    const path = new CatmullRomCurve3([
      [.46,.42,.022],[.49,.35,.06],[.51,.29,.12],[.55,.31,.17],
      [.575,.395,.207],[.612,.39,.244],[.619,.31,.256],[.593,.29,.265],
    ].map(([x,y,z])=>new Vector3(
      side*(w*x + max(0,.78-w)*clamp((x-.46)*20)*.52),
      h*(side===1?y:y*1.42-.23), z*min(1,s))));
    const vine = new Mesh(new TubeGeometry(path,72,.005*s,6,false),stemMat);
    const {normal} = vine.geometry.attributes;
    const shades = [];
    for (let j=0; j<normal.count; j++) {
      const l = .50 + .28*normal.getY(j) + .21*normal.getZ(j);
      shades.push(.32*l*l,.46*l,.06*l);
    }
    vine.geometry.setAttribute('color',new Float32BufferAttribute(shades,3));
    vine.name = 'Growing tendril';
    group.add(vine);
    shoots.push(vine);
    for (let i=1;i<=8;i++) {
      const p = path.getPointAt(i/8);
      leaf(i===8 ? (side>0?3:1) : i===4?2:0, p.x,p.y,p.z+.004,
        i===8?.076:.049, i%2 ? -1.1 : .63,i/8);
    }
  }

  // Four batches of gently folded leaves share one cutout atlas.
  const mat = new MeshBasicMaterial({ map:atlas, alphaTest:.44, side:DoubleSide, toneMapped:false });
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
    lists.push({mesh,items});
  }
  const temp = new Object3D();
  let progress = -1;
  function grow(t) {
    if (progress===t) return;
    progress=t;
    for (const vine of shoots) vine.geometry.setDrawRange(0,Math.floor(72*min(1,t*1.18))*36);
    for (const {mesh,items} of lists) {
      items.forEach((c,i)=>{
        const bloom = c.delay ? clamp((t*1.18-c.delay)/.18) : 1;
        temp.position.set(c.x,c.y,c.z);
        temp.rotation.set(.34*sin(i*7),.39*cos(i*5),c.angle+(1-bloom)*.68);
        temp.scale.setScalar(max(.0001,c.size*bloom));
        temp.updateMatrix();
        // Compress the crown in wall depth where the high back tier can sit.
        // Even an angled leaf must stay behind the nearest glass at z=.0955.
        if (!c.delay && Math.abs(c.x) < .28+c.size*.72) {
          const m = temp.matrix.elements;
          const reach = .5*(Math.abs(m[2])+Math.abs(m[6]))+.085*Math.abs(m[10]);
          m[14] = min(m[14],.089-reach);
        }
        mesh.setMatrixAt(i,temp.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
  }
  grow(0);
  return { grow, dispose(){ for(const {mesh} of lists) mesh.dispose(); } };
}

// A single painted wing mirrored across a hinge. The butterfly can turn edge-on.
function butterfly(parent,side) {
  const paint = canvasTex(192,192,ctx=>{
    ctx.fillStyle='#192536';
    ctx.beginPath();
    ctx.moveTo(0,107);
    ctx.bezierCurveTo(49,35,170,5,181,18);
    ctx.bezierCurveTo(195,41,148,94,104,109);
    ctx.bezierCurveTo(151,125,89,189,60,173);
    ctx.bezierCurveTo(20,166,18,123,0,107);
    ctx.fill();
    const g = ctx.createLinearGradient(0,115,141,54);
    g.addColorStop(0,'#fff6bc'); g.addColorStop(.42,side<0?'#55fff3':'#ffb627');
    g.addColorStop(1,side<0?'#248cc7':'#f44327');
    ctx.fillStyle=g;
    for(const [x,y,a,b] of [[132,32,123,48],[139,50,119,71],[127,74,99,92],[95,95,82,106],[88,114,83,145],[73,148,52,159],[45,150,29,137]]) {
      ctx.beginPath();ctx.moveTo(8,107);ctx.quadraticCurveTo(x,y,a,b);ctx.quadraticCurveTo(a-16,b+5,8,107);ctx.fill();
    }
    ctx.fillStyle='#fff8ce';
    for(const [x,y] of [[163,34],[152,52],[139,69],[119,88],[100,128],[89,147],[70,160]]) {
      ctx.beginPath();ctx.arc(x,y,3.5,0,2*PI);ctx.fill();
    }
  });
  const mat=new MeshBasicMaterial({map:paint,side:DoubleSide,alphaTest:.35,toneMapped:false});
  const root=new Group();
  const size=.048;
  const geo=new PlaneGeometry(size,size).translate(size/2,0,0);
  const left=new Mesh(geo,mat), right=new Mesh(geo,mat);
  left.scale.x=-1;
  root.add(left,right);
  parent.add(root);
  return (time,w,h,pulse)=>{
    const t = (time/16+(side>0?.59:.12))%1;
    root.visible = t<.68;
    if(!root.visible) return;
    const flight = sin(PI*t/.68);
    root.scale.setScalar(min(1,flight*5)*(1+.22*pulse));
    root.position.set(side*(max(w,.89)*(.32+.225*flight)+.036*sin(time*1.6)),
      h*(.07+flight*(side>0?.32:.02))+.055*sin(time*2.2),
      -.085+flight*(.42+.058*cos(time*2.6)));
    root.rotation.set(-.45+.2*sin(time*2),side*.6*sin(time*2.3),.53*sin(time*2.2));
    left.rotation.y=.28+.91*sin(time*31+sin(time*5)*2);
    right.rotation.y=-left.rotation.y;
  };
}

function fireflies(group,w,h) {
  const geo=new BufferGeometry(), n=60;
  const pos=new Float32BufferAttribute(new Float32Array(n*3),3);
  const rgb=new Float32BufferAttribute(new Float32Array(n*3),3);
  geo.setAttribute('position',pos);
  geo.setAttribute('color',rgb);
  const mat=new PointsMaterial({
    size:.024, map:textures().glow, vertexColors:true, transparent:true,
    blending:AdditiveBlending, depthWrite:false, toneMapped:false,
  });
  const cloud=new Points(geo,mat);
  cloud.frustumCulled=false;
  group.add(cloud);
  const gold=new Color(0xffcc58), tint=new Color();
  return (t,colors,pulse)=>{
    for(let i=0;i<n;i++) {
      const f=i*2.39996, side=i%2?1:-1;
      const p=(t*(.034+.017*sin(f))+i*.61803)%1;
      const drift=sin(PI*p);
      const x=side*w*(.349+.15*drift*sin(f*7)+.06*sin(f+2*PI*p));
      const y=h*(-.33+.83*p)+.035*sin(t*1.15+f);
      pos.setXYZ(i,x,y,.018+drift*(.23+.17*sin(f*3+t*.35)));
      const k=drift*(.7+.50*sin(2*t+f)+pulse);
      if (colors.length && i%3) tint.setHex(colors[i%colors.length]);
      else tint.copy(gold);
      rgb.setXYZ(i,tint.r*k,tint.g*k,tint.b*k);
    }
    pos.needsUpdate=rgb.needsUpdate=true;
  };
}

export function createGarden(wall,room,w,h) {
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
  const windowView=valley(w,h,landscape);
  wall.add(windowView);
  const tree = mountTree(wall, w, h, () => frame(w,h,bark));
  const foliage=plants(room,w,h,load(leavesUrl));
  const insects=[butterfly(room,-1),butterfly(room,1)];
  const lights=fireflies(room,w,h);
  const uniforms=windowView.material.uniforms;
  const tint=new Color(0), tmp=new Color();
  let age=0, progress=0, pulse=0, colors=[];
  return {
    get ready(){ return pending===0 && tree.ready; },
    bark,
    enchant(next,k) {
      pulse=next.length>colors.length ? 1 : 0;
      colors=next;
      progress=k;
      tint.setRGB(0,0,0);
      for(const hex of colors) tint.add(tmp.setHex(hex));
      tint.multiplyScalar(k/max(1,colors.length));
    },
    update(dt,t) {
      age+=dt;
      pulse=max(0,pulse-dt*.56);
      uniforms.time.value=t;
      uniforms.enchant.value.lerp(tmp.copy(tint).multiplyScalar(1+3*pulse),min(1,dt*4));
      foliage.grow(min(1,age/18+progress*.32));
      lights(t,colors,pulse);
      for (const fly of insects) fly(age,w,h,pulse);
    },
    dispose() {
      foliage.dispose();
      tree.dispose();
      bark.dispose();
      landscape.dispose();
    },
  };
}
