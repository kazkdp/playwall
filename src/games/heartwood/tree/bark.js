// The tree's bark: the surface, its light, and the light running through it.
// Two modes, one shader:
// - stand-in: bark plates and fissures are worked out per pixel from the uv
//   (metres around and along), so they stay sharp however close a child gets;
// - BAKED: the Antigravity bake's albedo, normal and mask maps
//   (docs/briefs/heartwood-trunk.md) replace the worked-out surface.
// Either way the tree lights itself: the fissures carry the light of every
// potion it drinks, a burst runs out from the heart along the vertex flow,
// the bark swells as it passes, and the heart's own glow lights its lips.
// Never shadow maps, never transmission (Quest rules): all light is maths.
import { ShaderMaterial, Matrix4, Vector2 } from '@iwsdk/core';
import { CANOPY_LIGHT, SUN_DIRECTION } from '../lighting.js';
import { BARK_MOTION, BARK_TIME } from './pulse.js';
import { forkAt } from '../glassvine-fit.js';
import { BUD, HOLLOW_WIDTH, TREE } from './shape.js';

const NOISE = /* glsl */ `
  float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
  float noise(vec2 p){
    vec2 i=floor(p), f=fract(p); f=f*f*(3.-2.*f);
    return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);
  }
  float fbm(vec2 p){ float s=0., a=.5; for(int i=0;i<4;i++){ s+=a*noise(p); p=p*2.03+17.1; a*=.5; } return s; }
  // Distance to the nearest and second-nearest cell centre (F1, F2).
  vec2 cells(vec2 p){
    vec2 i=floor(p), f=fract(p);
    float a=8., b=8.;
    for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){
      vec2 g=vec2(x,y);
      vec2 o=vec2(hash(i+g),hash(i+g+19.7));
      float d=length(g+o-f);
      if(d<a){ b=a; a=d; } else if(d<b) b=d;
    }
    return vec2(a,b);
  }
`;

export function barkMaterial(magic, place, maps = null) {
  const uniforms = {
    time: magic.time, bursts: magic.bursts, afterglow: magic.afterglow, treeHeart: magic.treeHeart,
    heartCentre: magic.heartCentre, nectarLight: magic.nectarLight,
    treeScale: { value: place.scale }, wind: magic.wind, branchFlash: magic.branchFlash,
    forkPoints: { value: [-1,1].map(side => new Vector2().copy(forkAt(side,place))) },
    // World -> wall metres: the tree's light is worked out in wall space,
    // like the leaves (create-tree.js keeps it current).
    wallFromWorld: { value: new Matrix4() },
    albedoMap: { value: maps?.albedo ?? null }, normalMap: { value: maps?.normal ?? null },
    maskMap: { value: maps?.mask ?? null },
  };
  return new ShaderMaterial({
    uniforms,
    defines: maps ? { BAKED: 1 } : {},
    vertexColors: true,
    vertexShader: /* glsl */ `
      uniform float time;
      uniform vec4 bursts[3];
      uniform float wind;
      uniform mat4 wallFromWorld;
      varying vec3 vPos, vNormal, vEye;
      varying vec4 vFlow;
      varying vec2 vUv;
      varying vec4 wood;
      ${BARK_MOTION}
      ${CANOPY_LIGHT}
      void main() {
        vec3 p=position+normal*barkMotion(color.r)*smoothstep(.008,.13,position.y);
        vec4 world=modelMatrix*vec4(p,1.);
        vPos=(wallFromWorld*world).xyz;
        vEye=(wallFromWorld*vec4(cameraPosition,1.)).xyz;
        vNormal=normalize(mat3(wallFromWorld)*mat3(modelMatrix)*normal);
        wood=vec4(position,sunPatch(vPos,wind));
        vFlow=color;
        vUv=uv;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec4 bursts[3];
      uniform vec3 afterglow, treeHeart, heartCentre, nectarLight;
      uniform float treeScale;
      uniform vec4 branchFlash[2];
      uniform vec2 forkPoints[2];
      uniform sampler2D albedoMap, normalMap, maskMap;
      varying vec3 vPos, vNormal, vEye;
      varying vec4 vFlow;
      varying vec2 vUv;
      varying vec4 wood;
      ${NOISE}
      ${BARK_TIME}
      // Bump from a height field, no tangents needed (surface gradient).
      vec3 bump(vec3 N, float h, float scale) {
        vec3 dpdx=dFdx(vPos), dpdy=dFdy(vPos);
        vec3 r1=cross(dpdy,N), r2=cross(N,dpdx);
        float det=dot(dpdx,r1);
        vec3 grad=sign(det)*(dFdx(h)*r1+dFdy(h)*r2);
        return normalize(abs(det)*N-scale*grad);
      }
      #ifdef BAKED
      vec3 mapNormal(vec3 N) {
        vec3 dpdx=dFdx(vPos), dpdy=dFdy(vPos);
        vec2 duvx=dFdx(vUv), duvy=dFdy(vUv);
        vec3 dp2perp=cross(dpdy,N), dp1perp=cross(N,dpdx);
        vec3 T=dp2perp*duvx.x+dp1perp*duvy.x, B=dp2perp*duvx.y+dp1perp*duvy.y;
        float inv=inversesqrt(max(1.e-18,max(dot(T,T),dot(B,B))));
        vec3 t=texture2D(normalMap,vUv).xyz*2.-1.;
        return normalize(T*inv*t.x+B*inv*t.y+N*t.z);
      }
      #endif
      void main() {
        float flow=vFlow.r, part=vFlow.g;
        vec3 N=normalize(vNormal);
        if(!gl_FrontFacing) N=-N;
        vec3 V=normalize(vEye-vPos);
        float fissure, ao, height, channel;
        vec3 albedo;
        // A small whorl on the opposite shoulder turns the fibres aside.
        vec2 knot=(wood.xy-vec2(.267,1.082))*vec2(24.,12.);
        float whorl=length(knot);
        float frontWood=smoothstep(.05,.19,wood.z);
        float scar=(1.-smoothstep(.42,1.65,whorl))*frontWood;
        #ifdef BAKED
          vec3 m=texture2D(maskMap,vUv).rgb;
          fissure=m.r; ao=m.g; height=m.b; channel=fissure;
          // Long bent fibres along the flutes, fading into the authored
          // grain on horizontal limbs and the root flare.
          float bend=wood.x+.036*sin(wood.y*5.+wood.x*7.)+.045*knot.x*scar;
          // Blend the grain values, never unrelated coordinates at a fork.
          vec2 grainUV=vec2(bend+.24*wood.z,wood.y)*vec2(154.,9.)+vec2(2.8*height,.8*fissure);
          float grain=mix(fbm(grainUV),noise(vUv*vec2(825.,124.)),part);
          float strand=grainUV.x*5.+grain*7.;
          grain+=.18*cos(strand)*(1.-smoothstep(1.,3.,fwidth(strand)))*(1.-part);
          float crest=smoothstep(.18,.94,height);
          vec3 base=texture2D(albedoMap,vUv).rgb;
          albedo=base*mix(vec3(.22,.135,.105),vec3(.92,.59,.406),crest)*(.39+1.02*grain);
          albedo*=1.-.48*fissure;
          float circle=.5+.5*sin(whorl*20.+grain*3.);
          albedo*=1.-scar*(.26+.42*circle);
          N=mapNormal(N);
          N=bump(N,.0014*grain*(1.-fissure)+.0041*height-.0017*scar*circle,1.);
          // Moss clings to upward-facing, damp wood nearest the floor.
          if(wood.y<.4) {
            float damp=noise(wood.xz*13.+.6*grain);
            float moss=(1.-smoothstep(.04,.39,wood.y))*smoothstep(.13,.83,N.y)
                      *smoothstep(.48,.85,damp+.28*grain);
            albedo=mix(albedo,vec3(.067,.108,.024)*(.44+grain),.78*moss);
          }
        #else
          // Old bark: long plates split by fissures. Two cell scales; the
          // cell edges form a connected, mostly vertical network following
          // the twist. Light lives in the coarse channels.
          vec2 q=vec2(vUv.x+.18*vUv.y, vUv.y);
          q+=.035*vec2(fbm(q*vec2(9.,3.)),fbm(q*vec2(9.,3.)+5.2));
          vec2 big=cells(q*vec2(4.2,1.1));
          vec2 fine=cells(q*vec2(13.,3.6)+3.7);
          float edge=big.y-big.x, edgeF=fine.y-fine.x;
          float w=fwidth(edge)+.01;
          channel=1.-smoothstep(.0,.07+w,edge);
          float crack=1.-smoothstep(.0,.06+fwidth(edgeF),edgeF);
          fissure=max(channel,crack*.75);
          float grain=fbm(vec2(vUv.x*30.,vUv.y*7.));
          float plate=1.-fissure;
          height=plate*(.8+.2*grain)-.15*smoothstep(.0,.5,fine.x);
          ao=.45+.55*plate;
          vec3 bark=mix(vec3(.13,.10,.075),vec3(.25,.20,.15),grain*.7+.3*hash(floor(q*vec2(13.,3.6)+3.7)));
          albedo=mix(bark,vec3(.035,.026,.02),fissure);
          // Moss on the tops of roots and limbs, lichen flecks on the plates.
          float moss=smoothstep(.45,.9,N.y)*smoothstep(.2,.6,part)*smoothstep(.35,.7,fbm(vUv*4.));
          albedo=mix(albedo,vec3(.12,.22,.06),moss*.85*plate);
          albedo=mix(albedo,vec3(.42,.45,.36),smoothstep(.80,.88,fbm(vUv*13.+5.))*plate*.5);
          N=bump(N,height,.018);
        #endif
        // Amber sapwood follows the actual depth of the hollow. Its
        // concentric fibres continue under the travelling growth rings.
        vec3 rel=(vPos-treeHeart)/treeScale;
        vec2 mouth=rel.xy/vec2(${(HOLLOW_WIDTH / 2).toFixed(4)},${(TREE.mouthH / 2).toFixed(3)});
        float radius=length(mouth);
        float lip=(1.-smoothstep(1.05,1.38,radius))*frontWood;
        float inHeart=(1.-smoothstep(.97,1.27,radius))*(1.-smoothstep(-.066,-.005,rel.z))
                     *smoothstep(.0,.06,wood.z);
        float rings=radius*55.+height*3.+mouth.y*mouth.x*4.;
        float fibre=.5+.5*sin(rings+.42*sin(rings*2.67));
        float polish=smoothstep(.6,1.12,radius)*lip;
        vec3 sapwood=vec3(.244,.103,.036)*(.59+.41*fibre);
        albedo=mix(albedo,sapwood,clamp(.76*inHeart+.38*polish,0.,1.));

        vec3 key=${SUN_DIRECTION};
        float diff=max(0.,dot(N,key));
        vec3 hemi=mix(vec3(.13,.091,.069),vec3(.39,.39,.44),N.y*.5+.5);
        vec3 lit=albedo*(hemi+vec3(1.23,.96,.67)*diff*(.54+.62*wood.w))*ao;
        float sheen=pow(max(0.,dot(N,normalize(V+key))),18.);
        lit+=vec3(.095,.055,.023)*sheen*ao*(.24+height+polish);
        lit*=.53+.47*smoothstep(.009,.13,wood.y);

        vec3 toHeart=(heartCentre-vPos)/treeScale;
        float dh=length(toHeart);
        float face=max(0.,dot(N,toHeart/max(dh,.001)));
        vec3 heartCol=vec3(.38,.4,.42)+nectarLight*.62;
        vec3 ripple=vec3(0.), vein=vec3(0.);
        float arrival=barkTime(flow);
        for(int i=0;i<3;i++) {
          float age=time-bursts[i].w;
          if(age<0. || age>4.) continue;
          float fade=exp(-age*.46)*min(1.,age*12.);
          float d=age-arrival;
          float band=exp(-d*d*104.);
          float wake=step(0.,d)*exp(-max(0.,d)*3.8);
          vein+=bursts[i].rgb*(band*1.7+wake*.66)*fade;
          heartCol+=bursts[i].rgb*1.38*exp(-age*1.7)*min(1.,age*8.);
          float dr=(radius-age*3.7)*5.;
          ripple+=bursts[i].rgb*exp(-dr*dr)*fade;
        }

        // The ascending split crosses the lip, bends left and disappears
        // under the bud. Keep it registered to the wood as the bark moves.
        vec2 joint=wood.xy-vec2(${BUD.x.toFixed(3)},${BUD.y.toFixed(3)});
        float axis=joint.x+.006*(1.-smoothstep(-.09,0.,joint.y))
                   -.015*smoothstep(1.478,1.54,wood.y)*(1.-smoothstep(1.57,1.633,wood.y));
        float route=frontWood*smoothstep(1.46,1.506,wood.y)*(1.-smoothstep(-.01,.012,joint.y));
        float seam=route*(1.-smoothstep(.001,.007+fwidth(axis),abs(axis)));
        float spill=route*exp(-axis*axis*950.);
        float splitLight=smoothstep(.74,.998,channel);
        float selectVein=.076+.17*smoothstep(.24,.8,flow);
        float breath=.6+.4*sin(time*1.1-flow*9.);
        vec3 glow=splitLight*afterglow*breath*(.048-.031*flow);
        glow+=vein*(splitLight*(selectVein+.29*spill)+.007+1.42*seam+.13*spill);
        // A dose travelling to a fruit singles out the lip and real
        // fissure feeding its bough. A stored dose can take this path
        // even when the larger wave through the tree has already faded.
        bool west=wood.x<0.;
        vec4 dose=west ? branchFlash[0] : branchFlash[1];
        vec2 fork=west ? forkPoints[0] : forkPoints[1];
        vec2 arc=wood.xy-fork;
        float dt=time-dose.w-arrival;
        float gather=frontWood*exp(-dot(arc,arc)*70.-dt*dt*62.);
        glow+=dose.rgb*gather*(.066+1.25*splitLight+.42*exp(-dot(arc,arc)*900.));
        glow*=1.-.91*inHeart;
        lit*=1.-.82*inHeart;
        lit+=albedo*heartCol*face*2.6/(1.+dh*dh*93.);
        float ring=fibre*fibre*fibre;
        glow+=inHeart*(heartCol*(.004+.009*ring+.19*polish*face)+ripple*(.021+.36*ring));
        glow+=polish*face*heartCol*(.04+.021*breath);
        float rim=pow(1.-clamp(dot(N,V),0.,1.),3.)*ao;
        lit+=mix(vec3(.089,.052,.022),vec3(.031,.045,.053),smoothstep(-.42,.45,N.x))*rim;
        vec3 c=lit+glow;
        float peak=max(c.r,max(c.g,c.b));
        c*=min(1.,1.3/max(.01,peak));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}
