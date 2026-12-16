// One SDK transaction per visit. The game owns the merged geometry, the
// transaction owns all source meshes and atlas textures until rollback.
import { AssetManager, Float32BufferAttribute } from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import compactUrl from './art/valley-compact.glb?url';
import wideUrl from './art/valley-wide.glb?url';

export const BAKED_LIGHT = /* glsl */ `
  varying float region,contact;
  uniform float pondLevel;
  uniform sampler2D colourMap, detailMap, surfaceMap, glowMap;
  #define USE_NORMALMAP_TANGENTSPACE
  #include <normalmap_pars_fragment>
  vec3 lightValley(vec3 p,vec3 view,vec3 normalAtPoint,vec2 uv) {
    vec3 albedo=texture2D(colourMap,uv).rgb;
    vec3 orm=texture2D(surfaceMap,uv).rgb;
    vec3 glow=texture2D(glowMap,uv).rgb;
    vec3 detail=texture2D(detailMap,uv).xyz*2.-1.;
    detail.xy*=.65;
    vec3 n=normalize(normalAtPoint);
    mat3 tbn=getTangentFrame(p,n,uv);
    n=normalize(tbn*detail);
    if(!gl_FrontFacing) n=-n;
    vec3 sun=normalize(vec3(-.54,.76,.36));
    float key=max(0.,dot(n,sun));
    float gleam=pow(max(0.,dot(n,normalize(sun+view))),mix(62.,9.,orm.g));
    vec3 light=vec3(.61,.69,.78)+vec3(1.04,.88,.64)*key;
    vec3 spec=mix(vec3(.22),albedo,orm.b)*gleam*(1.-orm.g);
    vec3 windows=glow*(1.25+.14*sin(time*4.+p.x*9.))*(1.+.22*enchant);
    vec3 c=(light*albedo+spec)*mix(.38,1.,orm.r)+windows;
    if((region>.5 && region<1.5) || (region>5.5 && p.y<pondLevel+.05)) {
      // A wet band on exposed slate. Preserve green lily pads and petals.
      float stone=1.-smoothstep(.03,.14,max(albedo.g-albedo.r,albedo.r-albedo.b));
      float wet=1.-smoothstep(.0,.026,abs(p.y-pondLevel));
      c+=stone*vec3(.048,.071,.078)*(.75+.5*key);
      c=mix(c,c*.65+vec3(.012,.043,.044),stone*wet);
    }
    if(region>1.5 && region<3.5) {
      bool tree=region>2.5;
      vec2 grain=tree ? vec2(p.x+p.z*.65,p.y*.21) : p.xz;
      float streak=texture2D(bark,grain*3.4).r;
      float moss=smoothstep(.27,.53,streak+.13*sin(18.*p.x+7.*p.z));
      c*=.84+min(.48,streak*1.62);
      c=mix(c,vec3(.12,.19,.042)*(.6+key),moss*(tree?.22:.38));
    }
    if(region>3.5 && region<4.5) {
      // Let warm tips break through the cool morning mist. Fix the
      // pattern in world space so the distant layers stay still in stereo.
      vec2 grain=vec2(p.x+.39*p.z,p.y-.18*p.x);
      float tuft=texture2D(bark,grain*vec2(.79,1.68)).r;
      float edge=smoothstep(.015,.48,n.y+.42*tuft);
      c=c*(.73+.6*tuft)+vec3(.089,.108,.035)*edge*tuft;
      float mist=(1.-smoothstep(.0,.74,p.y))*.16;
      c=mix(c,vec3(.39,.54,.51),.065+.16*smoothstep(3.5,5.3,-p.z)+mist);
    }
    return c*contact;
  }
`;

// Mapping x depends on depth. Transform the normals by the inverse transpose
// of that local stretch and shear. Depth itself stays in wall metres.
function fitModel(parts,fit,roots) {
  const geometry=mergeGeometries(parts.map(p=>p.geometry));
  const {position,normal}=geometry.attributes;
  const habitat=new Float32BufferAttribute(position.count*2,2);
  geometry.setAttribute('habitat',habitat);
  let i=0;
  for(const part of parts) {
    const region=part.name==='SpringSanctuary' ? 6 : part.name==='SteppingStones' ? 1 : part.name.startsWith('Garden') ? 2 :
      part.name.startsWith('Old') ? 3 : part.name.startsWith('Distant') ? 4 : part.name.startsWith('Meadow') ? 0 : 5;
    const house=/^(Apothecary|Shingles)/.test(part.name);
    const end=i+part.geometry.attributes.position.count;
    for(;i<end;i++) {
      const x=position.getX(i), y=position.getY(i), d=-position.getZ(i);
      // Bend trunks progressively above the root flare, keeping each
      // base and its contact shading fixed. Slightly vary the fir skyline.
      const lift=Math.max(0,y/fit.source.h+.27);
      let bend=region===3 ? .023*lift*Math.sin(lift*6+d) : 0;
      const px=fit.xAt(x,d);
      let py=fit.yAt(y,house);
      if(region===4) {
        // Stagger the firs and droop individual skirts. Keep the ground
        // and trunk feet in their fitted positions.
        const sway=Math.sin(3.4*x+2.7*d);
        const crown=Math.min(1,lift*2);
        bend=.054*lift*sway+.024*crown*Math.sin(16*x+9*d);
        py+=fit.sy*fit.source.h*lift*(.084*sway+.042*Math.cos(21*d-12*x)-.105);
      }
      if(region===2) {
        // Settle the flagstones in patches, leaving the fence tops alone.
        const elevation=y-fit.source.ground(x,d);
        if(elevation<.035) py-=fit.sy*.005*(.5+.5*Math.sin(x*46+d*19));
      }
      // The tree bases and path share source coordinates with the meadow.
      // Bake their shade into the vertices once, before fitting to the wall.
      let contact=1;
      if(region===0) {
        const trail=Math.abs(x-fit.source.path(d))/fit.source.width(d);
        if(d<fit.source.depth) contact-=.26*Math.max(0,1-(trail/.16)**2);
        for(const root of roots) {
          const gap=((x-root.x)**2+(d-root.d)**2)/(root.radius**2);
          contact*=1-.46*Math.max(0,1-gap)**2;
        }
      }
      habitat.setXY(i,region,contact);
      const sx=(fit.xAt(x+.001,d)-px)*1000;
      const shear=(fit.xAt(x,d-.001)-px)*1000;
      const nx=normal.getX(i)/sx, ny=normal.getY(i)/(house?fit.houseY:fit.sy);
      const nz=normal.getZ(i)-nx*shear;
      const length=Math.hypot(nx,ny,nz)||1;
      normal.setXYZ(i,nx/length,ny/length,nz/length);
      position.setXY(i,px+bend,py);
    }
  }
  return geometry;
}

// Sample a narrow strip of the fitted flagstones once. Span cracks
// between stones so a foot cannot drop down to the soil in one frame.
function walkSurface(model,fit) {
  const {position:p,habitat}=model.attributes, index=model.index.array;
  const {source,xAt,yAt}=fit;
  const step=.0125, count=Math.ceil(source.depth/step)+1;
  const centre=new Float32Array(count), height=new Float32Array(count);
  for(let i=0;i<count;i++) {
    const d=i*step,x=source.path(d);
    centre[i]=xAt(x,d);
    height[i]=yAt(source.ground(x,d),false);
  }
  for(let i=0;i<index.length;i+=3) {
    const a=index[i],b=index[i+1],c=index[i+2];
    if(habitat.getX(a)!==2) continue;
    const x=p.getX(a), d=-p.getZ(a), y=p.getY(a);
    const dx=p.getX(b)-x,ex=p.getX(c)-x,dd=-p.getZ(b)-d,ed=-p.getZ(c)-d;
    const det=dx*ed-ex*dd;
    if(Math.abs(det)<1e-10) continue;
    const first=Math.max(0,Math.ceil((d+Math.min(0,dd,ed))/step));
    const last=Math.min(count-1,Math.floor((d+Math.max(0,dd,ed))/step));
    for(let j=first;j<=last;j++) {
      const u=centre[j]-x,v=j*step-d;
      const s=(u*ed-v*ex)/det,t=(v*dx-u*dd)/det;
      if(s<0 || t<0 || s+t>1) continue;
      height[j]=Math.max(height[j],y+s*(p.getY(b)-y)+t*(p.getY(c)-y));
    }
  }
  const top=height.map((y,i)=>Math.max(y,height[i-1]??y,height[i+1]??y));
  return d=>{
    const u=Math.max(0,Math.min(count-1,d/step)), i=Math.min(count-2,Math.floor(u));
    return top[i]+(top[i+1]-top[i])*(u-i);
  };
}

// Sample the fitted ground once on upgrade. Rasterise only the pool rows
// crossed by each triangle. The fallback already carries procedural depths.
function fitShallows(model,water,fit) {
  const {position:p,habitat}=model.attributes, indices=model.index.array;
  const {position:q,uv}=water.geometry.attributes;
  const level=fit.anchors.Pool[1], range=.15*fit.source.scale*fit.sy;
  const rows=[];
  for(let i=0;i<q.count;i++) {
    const z=q.getZ(i);
    if(rows.at(-1)?.z!==z) rows.push({z,first:i});
    rows.at(-1).last=i;
    uv.setX(i,1);
  }
  const step=rows[0].z-rows[1].z;
  for(let i=0;i<indices.length;i+=3) {
    const a=indices[i], b=indices[i+1], c=indices[i+2];
    // Include the new low bank, without projecting the overhanging roost
    // onto the depth field as dry ground beneath the bird.
    const region=habitat.getX(a);
    if(region===6 ? Math.min(p.getY(a),p.getY(b),p.getY(c))>level+.025 : region>1) continue;
    if(Math.max(p.getX(a),p.getX(b),p.getX(c))<0) continue;
    const x=p.getX(a),z=p.getZ(a),y=p.getY(a);
    const dx=p.getX(b)-x,dz=p.getZ(b)-z, ex=p.getX(c)-x,ez=p.getZ(c)-z;
    const det=dx*ez-ex*dz;
    if(Math.abs(det)<1e-10) continue;
    const front=z+Math.max(0,dz,ez), back=z+Math.min(0,dz,ez);
    const first=Math.max(0,Math.floor((rows[0].z-front)/step));
    for(let j=first;j<rows.length && rows[j].z>=back;j++) {
      const row=rows[j], v=row.z-z;
      if(row.z>front || q.getX(row.first)>x+Math.max(0,dx,ex) ||
          q.getX(row.last)<x+Math.min(0,dx,ex)) continue;
      for(let k=row.first;k<=row.last;k++) {
        const u=q.getX(k)-x, s=(u*ez-v*ex)/det, t=(v*dx-u*dz)/det;
        if(s<0 || t<0 || s+t>1) continue;
        const top=y+s*(p.getY(b)-y)+t*(p.getY(c)-y);
        uv.setX(k,Math.min(uv.getX(k),Math.max(0,(level-top)/range)));
      }
    }
  }
  uv.needsUpdate=true;
}

export function loadValleyArt(land,fit,water,roots,installSpring) {
  const assets=AssetManager.createGLTFLoadTransaction();
  let disposed=false, ready=false;
  const timer=setTimeout(()=>{ ready=true; },2700);
  const loading=assets.stage(fit.wide ? wideUrl : compactUrl,'valley').then(({gltf})=>{
    if (disposed) return;
    const parts=gltf.scene.children;
    const mat=parts[0]?.material;
    const pad=parts.find(p=>p.name==='LilyPad'),petal=parts.find(p=>p.name==='LilyPetal');
    const spring=parts.some(p=>p.name==='SpringSanctuary') && parts.some(p=>p.name==='SteppingStones');
    if(parts.length!==11 || !spring || !pad || !petal || !mat?.map || !mat.normalMap || !mat.roughnessMap ||
       !mat.emissiveMap || !parts.every(p=>p.isMesh && p.material===mat &&
         p.geometry.attributes.normal && p.geometry.attributes.uv)) {
      throw new Error('Incomplete valley geometry or atlas');
    }
    const scenery=parts.filter(p=>p!==pad && p!==petal);
    const model=fitModel(scenery,fit,roots);
    fitShallows(model,water,fit);
    fit.walkY=walkSurface(model,fit);
    installSpring(pad.geometry,petal.geometry,mat.map);
    const material=land.material;
    Object.assign(material.uniforms,{
      colourMap:{value:mat.map}, detailMap:{value:mat.normalMap},
      surfaceMap:{value:mat.roughnessMap}, glowMap:{value:mat.emissiveMap},
    });
    // Keep the existing mesh and its current PlayWall unfold state.
    material.defines.BAKED=1;
    material.needsUpdate=true;
    land.geometry.dispose();
    land.geometry=model;
  }).catch(error=>{
    if(!disposed) console.warn('Potion Pour is using the procedural valley',error);
  }).finally(()=>{
    clearTimeout(timer);
    ready=true;
  });
  return {
    get ready(){ return ready; },
    dispose(){
      disposed=true;
      clearTimeout(timer);
      // PlayWall disposes the attached geometry and material with the wall.
      loading.then(()=>assets.rollback());
    },
  };
}
