// Fixed meshes in wall space. Projecting each eye's ray through the wall
// preserves the portal during the PlayWall unfold without taking its stencil.
import {
  BufferGeometry, DoubleSide, Float32BufferAttribute, Group, Mesh, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { loadValleyArt, BAKED_LIGHT } from './valley-art.js';
import { forestTexture, FOREST } from './forest.js';
import { buildShelter } from './spring-habitat.js';
import { lilyGarden } from './lily-garden.js';
import { springPlan, valleyFit } from './valley-layout.js';
import { valleyMesh } from './valley-mesh.js';
import { buildCottage } from './cottage.js';
import { buildWoodland } from './woodland.js';
import { buildSpring, WATER } from './spring.js';

const SKY = /* glsl */ `
  // Only the distant mountains in the centre of the painting are sampled.
  // The matte continues into sky above and atmospheric haze below the peaks.
  uniform vec2 skyAxis;
  vec3 distanceView(vec3 p) {
    vec2 q=p.xy/vec2(5.5,3.4);
    // Centre the painted ridgeline in each arch. The old sine turned
    // back on itself above the pond, stretching a single column across it.
    float localX=q.x-mix(skyAxis.x,skyAxis.y,smoothstep(-.20,.20,q.x));
    float u=.54+.086*2.6*localX*inversesqrt(1.+6.76*localX*localX);
    float v=clamp(.57+q.y*.56,.405,.862);
    vec3 c=texture2D(art,vec2(u,v)).rgb;
    vec3 haze=vec3(.89,.72,.45);
    float horizon=1.-smoothstep(-.13,.24,q.y);
    c=mix(c,haze,.04+horizon*.57);
    c=mix(c,vec3(.24,.64,.99),smoothstep(.35,.9,q.y));
    float light=exp(-3.*length(q-vec2(-.57,.48)));
    c+=vec3(.88,.54,.12)*light*(.52+sunlight*.4);
    vec4 trees=treeLine(p.xy);
    c=mix(c,trees.rgb+vec3(.094,.086,.047)*light,trees.a*.86);
    vec2 flock=q-vec2(1.9-3.8*fract(time*.036+.12),.34+.058*sin(time*.7));
    if(abs(flock.x)<.19 && abs(flock.y)<.13) {
      for(int i=0;i<3;i++) {
        float j=float(i);
        vec2 d=(flock-vec2(.058*j,.035*sin(2.*j)))*vec2(49.,64.);
        float x=abs(d.x);
        float y=x*(.79+.52*sin(9.*time+j)-.65*x);
        float wing=(1.-smoothstep(.05,.22,abs(d.y-y)))*(1.-smoothstep(.46,1.,x));
        c=mix(c,vec3(.14,.12,.14),.8*wing);
      }
    }
    return c;
  }
`;

function scenery(uniforms,kind) {
  return new ShaderMaterial({
    side:DoubleSide,uniforms,defines:{[kind.toUpperCase()]:1},
    vertexShader:`
      varying vec3 eye, pos, shade;
      varying vec2 st;
      attribute vec3 tint;
      #ifdef BAKED
        attribute vec2 habitat;
        varying float region,contact;
      #endif
      uniform float time, wind;
      uniform vec2 wallSize;
      void main() {
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        pos=position;
        st=uv;
        #ifdef BAKED
          shade=normal;
          region=habitat.x;
          contact=habitat.y;
        #else
          shade=tint;
        #endif
        #ifdef SKY
          // Cover exactly the portal even at oblique angles. Texture
          // coordinates come from the fixed intersection at z = -5.45.
          vec2 pane=position.xy*wallSize;
          pos.xy=eye.xy+(pane-eye.xy)*(1.-pos.z/max(.01,eye.z));
        #endif
        #if defined(LAND) && !defined(BAKED)
          pos.x+=st.y*wind;
        #endif
        #ifdef LEAVES
          // Packed atlas rows retain a local 0..1 height on both tiles.
          float tip=smoothstep(.12,.97,fract(st.y*2.));
          pos.x+=tip*wind*(.00275+.00115*sin(time+4.*pos.z+9.*pos.x));
        #endif
        #ifdef WATER
          pos.y+=.001*sin(35.*pos.z+1.12*time);
        #endif
        gl_Position=projectionMatrix*modelViewMatrix*vec4(pos,1.);
      }`,
    fragmentShader:`
      varying vec3 eye, pos, shade;
      varying vec2 st;
      uniform vec2 wallSize;
      uniform vec3 enchant;
      uniform float time, wind, sunlight, bloom, sprout, pulse, harvestFocus, shopWarmth;
      uniform sampler2D art, atlas, bark;
      #ifdef BAKED
        ${BAKED_LIGHT}
      #endif
      #if defined(WATER) || defined(SKY)
        ${FOREST}
      #endif
      #ifdef WATER
        ${WATER}
      #endif
      #ifdef SKY
        ${SKY}
      #endif
      void main() {
        vec2 hit=mix(eye.xy,pos.xy,eye.z/max(.001,eye.z-pos.z));
        if(eye.z<=0. || any(greaterThan(abs(hit),.5*wallSize))) discard;
        vec3 c=shade;
        #ifdef SKY
          c=distanceView(pos);
        #else
          #ifdef WATER
            c=water(pos,normalize(eye-pos),st);
          #else
            #ifdef LEAVES
              vec4 foliage=texture2D(atlas,st);
              if(foliage.a<.46) discard;
              c*=foliage.rgb*(1.+.19*sprout);
              c+=bloom*vec3(.19,.02,.06)*foliage.r;
            #endif
            #ifdef BAKED
              c=lightValley(pos,normalize(eye-pos),shade,st);
            #elif defined(LAND) || defined(SHORE)
              // A little of the frame's grain unifies the blocked-in surfaces.
              vec2 grain=vec2(pos.x-.44*pos.z,pos.y-.93*pos.z);
              float tooth=texture2D(bark,grain*1.6).r;
              c*=.77+min(.64,tooth*1.36);
            #endif
            float flutter=sin(17.*pos.x+8.*pos.z+wind)+cos(pos.y*14.-11.*pos.z+time*.26);
            float sun=smoothstep(.24,1.6,flutter);
            c*=mix(vec3(1.12,.96,.79),vec3(.76,.96,1.05),smoothstep(-.5,.75,pos.x));
            c*=.86+.4*sun+.21*sunlight;
            #if defined(LAND) && !defined(BAKED)
              c+=st.x*vec3(1.18,.62,.09)*(.59+.52*shopWarmth+.07*sin(4.*time+pos.x*5.));
            #endif
          #endif
          float distanceFog=.12*smoothstep(.55,3.36,-pos.z)+.54*smoothstep(3.3,5.24,-pos.z);
          c=mix(c,vec3(.53,.65,.66),distanceFog);
          // Sun filtering through the glade. Restrict the soft streaks
          // to the far bank, behind the bird, lilies and root.
          if(pos.x>0. && pos.z< -2.) {
            float shaft=pos.x+.56*pos.y-.32*pos.z+.016*wind;
            float lace=smoothstep(.74,1.,sin(shaft*9.)*.76+.24*cos(shaft*26.));
            c=mix(c,vec3(.91,.95,.64),.095*lace*smoothstep(2.,3.7,-pos.z));
          }
          float wave=abs(pos.z+3.65*(1.-pulse));
          c+=enchant*.11*pulse*(1.-.78*harvestFocus)*(1.-smoothstep(.0,.48,wave));
        #endif
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// Merge by material without keeping a scene graph of individual leaves or stones.
function batch(parts,kind,uniforms) {
  const pieces=parts.filter(p=>p.material===kind);
  const geometry=new BufferGeometry();
  const count=pieces.reduce((sum,p)=>sum+p.position.length/3,0);
  function attribute(key,size) {
    const buffer=new Float32BufferAttribute(count*size,size);
    let at=0;
    for(const piece of pieces) {
      buffer.array.set(piece[key],at);
      at+=piece[key].length;
    }
    return buffer;
  }
  geometry.setAttribute('position',attribute('position',3));
  geometry.setAttribute('tint',attribute('color',3));
  geometry.setAttribute('uv',attribute('uv',2));
  let base=0;
  const indices=[];
  for(const p of pieces) {
    for(const i of p.index) indices.push(base+i);
    base+=p.position.length/3;
  }
  geometry.setIndex(indices);
  const mesh=new Mesh(geometry,scenery(uniforms,kind));
  mesh.name='Valley '+kind;
  mesh.renderOrder=kind==='sky' ? 4 : kind==='land' ? 1 : kind==='leaves' ? 2 : 3;
  mesh.frustumCulled=false;
  return mesh;
}

export function createValley(w,h,art,magic,atlas,bark) {
  const fit=valleyFit(w,h);
  const layout=fit.source;
  const b=valleyMesh();
  buildCottage(b,layout);
  const roots=buildWoodland(b,layout);
  buildSpring(b,layout);
  buildShelter(b,layout);
  const shelterIndices=b.parts.at(-1).index.length;
  fit.spring=springPlan(fit);
  for(const part of b.parts) {
    const p=part.position, house=/^(Apothecary|Shingles)/.test(part.name);
    for(let i=0;i<p.length;i+=3) {
      p[i]=fit.xAt(p[i],-p[i+2]);
      p[i+1]=fit.yAt(p[i+1],house);
    }
  }
  b.start('Mountain horizon','sky');
  b.grid(1,1,(u,v)=>b.vertex([u-.5,v-.5,-5.45],0xffffff));
  const forest=forestTexture();
  const uniforms={...magic,forest:{value:forest},art:{value:art},atlas:{value:atlas},bark:{value:bark},
    skyAxis:{value:[-1,1].map(side=>fit.xAt(side*layout.centre(5.45),5.45)/5.5)},
    pondLevel:{value:fit.anchors.Pool[1]},flightOrigin:{value:new Vector3(...fit.spring.nest)}};
  const lilies=lilyGarden(fit.spring,uniforms);
  fit.updateSpring=lilies.update;
  const mesh=new Group();
  mesh.name='Valley through the roots';
  const land=batch(b.parts,'land',uniforms);
  mesh.add(land);
  const water=batch(b.parts,'water',uniforms);
  const shore=batch(b.parts,'shore',uniforms);
  mesh.add(batch(b.parts,'leaves',uniforms),shore,water,lilies.mesh,batch(b.parts,'sky',uniforms));
  const artLoad=loadValleyArt(land,fit,water,roots,(pad,petal,atlas)=>{
    lilies.install(pad,petal,atlas);
    shore.geometry.setDrawRange(0,shore.geometry.index.count-shelterIndices);
  });
  return {mesh,fit,anchors:fit.anchors,get ready(){return artLoad.ready;},
    dispose(){forest.dispose();lilies.mesh.dispose();artLoad.dispose();}};
}
