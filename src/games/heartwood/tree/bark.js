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
import { ShaderMaterial, Matrix4, Vector3, CustomBlending, OneFactor, ZeroFactor } from '@iwsdk/core';
import { FLOW_SPEED } from './pulse.js';
import { TREE } from './shape.js';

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
    squeeze: { value: new Vector3(place.backK, place.sideK, place.scale) },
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
      uniform vec3 squeeze;
      uniform mat4 wallFromWorld;
      varying vec3 vPos, vNormal, vEye;
      varying vec4 vFlow;
      varying vec2 vUv;
      varying float vSwell;
      void main() {
        vec3 p=position;
        // Fit the room: squeeze what reaches far behind or to the sides.
        if(p.z<-${TREE.core.toFixed(3)}) p.z=-${TREE.core.toFixed(3)}+(p.z+${TREE.core.toFixed(3)})*squeeze.x;
        if(abs(p.x)>${TREE.coreX.toFixed(3)}) p.x=sign(p.x)*(${TREE.coreX.toFixed(3)}+(abs(p.x)-${TREE.coreX.toFixed(3)})*squeeze.y);
        // The bark swells as each burst passes, and the whole tree draws breath.
        float swell=0.;
        for(int i=0;i<3;i++) {
          float age=time-bursts[i].w;
          if(age<0. || age>7.) continue;
          float k=max(bursts[i].r,max(bursts[i].g,bursts[i].b));
          float front=age*${FLOW_SPEED.toFixed(3)};
          float band=(color.r-front)/.07;
          swell+=k*exp(-band*band)*exp(-age*.35);
          swell+=k*.35*exp(-(age-.25)*(age-.25)*18.);
        }
        vSwell=swell;
        p+=normal*(.016*swell+.0025*sin(time*1.3+color.r*9.));
        vec4 world=modelMatrix*vec4(p,1.);
        vPos=(wallFromWorld*world).xyz;
        vEye=(wallFromWorld*vec4(cameraPosition,1.)).xyz;
        vNormal=normalize(mat3(wallFromWorld)*mat3(modelMatrix)*normal);
        vFlow=color;
        vUv=uv;
        gl_Position=projectionMatrix*viewMatrix*world;
      }`,
    fragmentShader: /* glsl */ `
      uniform float time;
      uniform vec4 bursts[3];
      uniform vec3 afterglow, treeHeart, heartCentre, nectarLight, squeeze;
      uniform sampler2D albedoMap, normalMap, maskMap;
      varying vec3 vPos, vNormal, vEye;
      varying vec4 vFlow;
      varying vec2 vUv;
      varying float vSwell;
      ${NOISE}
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
        float inv=inversesqrt(max(dot(T,T),dot(B,B)));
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
        #ifdef BAKED
          vec3 m=texture2D(maskMap,vUv).rgb;
          fissure=m.r; ao=m.g; height=m.b; channel=fissure;
          // The bake is mid-grey on purpose; deepen it into old, warm bark.
          albedo=pow(texture2D(albedoMap,vUv).rgb,vec3(1.35))*vec3(.95,.84,.72);
          N=mapNormal(N);
          // Fine grain the 2 mm texels can't hold, for a face right up close.
          float grain=fbm(vec2(vUv.x*900.,vUv.y*260.));
          N=bump(N,grain*(1.-fissure),.0012);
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
        // Inside the heart: behind the mouth, within its outline.
        vec3 rel=vPos-treeHeart;
        vec2 mouth=rel.xy/(vec2(${(TREE.mouthW / 2).toFixed(3)},${(TREE.mouthH / 2).toFixed(3)})*squeeze.z);
        float radius=length(mouth);
        float inHeart=(1.-smoothstep(1.,1.24,radius))*(1.-smoothstep(-.056,-.006,rel.z/squeeze.z));
        // Room light (soft key from above, hemisphere fill) times the bark.
        vec3 key=normalize(vec3(-.35,.85,.4));
        float diff=max(0.,dot(N,key));
        vec3 hemi=mix(vec3(.10,.09,.08),vec3(.34,.35,.37),N.y*.5+.5);
        vec3 lit=albedo*(hemi+vec3(.62,.58,.52)*diff)*ao;
        // The heart's glow lights its own lips and the bark around it.
        vec3 toHeart=(heartCentre-vPos)/squeeze.z;
        float dh=length(toHeart);
        float face=max(0.,dot(N,toHeart/max(dh,.001)));
        float surge=0.;
        vec3 heartCol=vec3(.74,.235,.032)+afterglow*.6+nectarLight*.46;
        vec3 ripple=vec3(0.);
        // Each burst: a bright front running out along the flow, a wake
        // behind it, and the fissures bursting wider as the front passes.
        vec3 vein=vec3(0.);
        for(int i=0;i<3;i++) {
          float age=time-bursts[i].w;
          if(age<0. || age>7.) continue;
          float front=age*${FLOW_SPEED.toFixed(3)};
          float fade=exp(-age*.38)*min(1.,age*6.);
          float delta=(flow-front)/.045;
          float band=exp(-delta*delta);
          float wake=step(flow,front)*exp(-(front-flow)*4.);
          vein+=bursts[i].rgb*(band*3.2+wake*.9)*fade;
          heartCol+=bursts[i].rgb*2.2*exp(-age*.7)*min(1.,age*8.);
          float dr=(radius-age*2.65)*5.;
          ripple+=bursts[i].rgb*exp(-dr*dr)*fade;
          surge+=band*fade;
        }
        // The channels burst wider as the front passes.
        float open=channel;
        #ifndef BAKED
          open=1.-smoothstep(.0,.07+w+.09*min(1.,surge),edge);
        #endif
        float breath=.75+.25*sin(time*1.1-flow*7.);
        // A dark recess gives the seed a silhouette. Only a travelling
        // wave can light all the way out to the curled edge of the wood.
        vec3 glow=open*open*(afterglow*breath*(.19+.45*(1.-flow))+vein);
        glow*=1.-.94*inHeart;
        lit*=1.-.86*inHeart;
        lit+=albedo*heartCol*face*1.82/(1.+dh*dh*80.);
        if(inHeart>0.) {
          float ring=.5+.5*sin(radius*43.+fbm(mouth*3.1)*5.);
          ring=ring*ring*ring;
          float lip=smoothstep(.73,1.,radius);
          glow+=inHeart*(heartCol*(.013+.008*ring+.095*lip*face)+ripple*(.035+.60*ring));
        }
        glow+=vein*.058*(1.-open)*(1.-inHeart);
        // Rim light so the silhouette reads against a dark room.
        lit+=vec3(.05,.06,.05)*pow(1.-max(0.,dot(N,V)),3.)*ao;
        vec3 c=lit+glow;
        float peak=max(c.r,max(c.g,c.b));
        c*=min(1.,1.3/max(.01,peak));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
}

// A soft pool of the tree's light on the real floor around the roots. Additive,
// so it only ever brightens the passthrough (darkening doesn't show).
export function floorGlowMaterial(magic, radius) {
  return new ShaderMaterial({
    uniforms: { time: magic.time, bursts: magic.bursts, afterglow: magic.afterglow, radius: { value: radius } },
    transparent: true, depthWrite: false,
    blending: CustomBlending, blendSrc: OneFactor, blendDst: OneFactor,
    blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
    vertexShader: /* glsl */ `
      varying vec2 xy;
      void main(){ xy=position.xy; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }`,
    fragmentShader: /* glsl */ `
      uniform float time, radius;
      uniform vec4 bursts[3];
      uniform vec3 afterglow;
      varying vec2 xy;
      ${NOISE}
      void main(){
        float r=length(xy)/radius;
        if(r>1.) discard;
        float a=atan(xy.y,xy.x);
        // Brighter along the root lines, a soft core near the trunk.
        float rays=.55+.45*fbm(vec2(a*3.2,r*2.-time*.15));
        vec3 c=afterglow*.16*exp(-r*3.)*rays;
        for(int i=0;i<3;i++){
          float age=time-bursts[i].w;
          if(age<.6 || age>7.) continue;
          float front=(age-.6)*.55;
          float delta=(r-front)/.08;
          c+=bursts[i].rgb*exp(-delta*delta)*exp(-(age-.6)*.6)*.4*rays;
        }
        c*=1.-smoothstep(.75,1.,r);
        gl_FragColor=vec4(c,0.);
      }`,
  });
}
