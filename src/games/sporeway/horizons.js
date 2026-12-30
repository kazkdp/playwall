import { BackSide,Color,Mesh,MirroredRepeatWrapping,ShaderMaterial,SphereGeometry,SRGBColorSpace,TextureLoader } from 'three';
import { maps,mapFor,nextLevel } from './landscape.js';
import { ease } from './layout.js';

const urls={
  0:new URL('./clover.webp',import.meta.url).href,
  1:new URL('./lotus.webp',import.meta.url).href,
  2:new URL('./bluebells.webp',import.meta.url).href,
  bough:new URL('./bough.webp',import.meta.url).href,
  brook:new URL('./upstream.webp',import.meta.url).href,
  grass:new URL('./grass.webp',import.meta.url).href,
  moss:new URL('./moss.webp',import.meta.url).href,
  bark:new URL('./bark.webp',import.meta.url).href,
};

// The first valley has two views and shared grass, moss and bark.
// Later valleys each share one horizon across both banks.
export function horizons(){
  const loader=new TextureLoader(),cache=new Map();
  const uniforms={
    painting:{value:null},painted:{value:0},air:{value:new Color()},low:{value:new Color()},
    veil:{value:0},wind:{value:0},village:{value:0},region:{value:0},
  };
  function request(index){
    if(!cache.has(index) && typeof Image!=='undefined'){
      const texture=loader.load(urls[index],undefined,undefined,()=>{ /* Keep the sky gradient. */ });
      texture.colorSpace=SRGBColorSpace;
      if(index==='bark'||index==='moss')texture.wrapS=texture.wrapT=MirroredRepeatWrapping;
      cache.set(index,texture);
    }
    return cache.get(index);
  }
  const art={bough:{value:null},mill:{value:null},brook:{value:null},grass:{value:null},moss:{value:null},bark:{value:null}};
  const extras=['bough','brook','grass','moss','bark'];
  let firstLight;
  return {uniforms,art,update(s,scene){
    const {map,time,wind,villages}=s.world;
    const texture=request(map);
    art.mill.value=map===0?texture:null;
    art.ready=!!art.mill.value?.image;
    for(const key of extras){
      art[key].value=map===0?request(key):null;
      if(key!=='bough' && !art[key].value?.image)art.ready=false;
    }
    const next=mapFor(nextLevel(s.level));
    if(next!==map)request(next);
    for(const [id,old] of cache)if(id!==map && id!==next && !(map===0 && extras.includes(id))){
      old.dispose();cache.delete(id);
    }
    if(uniforms.painting.value!==texture){
      uniforms.painting.value=texture??null;firstLight=undefined;
    }
    if(texture?.image && firstLight===undefined)firstLight=time;
    uniforms.painted.value=firstLight===undefined?0:ease((time-firstLight)*2);
    uniforms.air.value.set(maps[map].sky);
    uniforms.low.value.set(maps[map].shade);
    uniforms.veil.value=scene.mist;
    uniforms.wind.value=wind;
    uniforms.village.value=Math.min(1,villages[map].count/24);
    uniforms.region.value=map;
  },dispose(){
    uniforms.painting.value=null;
    art.ready=false;
    art.mill.value=null;
    for(const key of extras)art[key].value=null;
    for(const texture of cache.values())texture.dispose();
    cache.clear();
  }};
}

export function horizon(parent,shared,opposite,test){
  const material=new ShaderMaterial({
    ...test,side:BackSide,depthWrite:false,
    uniforms:{...shared,bank:{value:opposite?1:0}},
    vertexShader:`
      varying vec3 positionInSky;
      void main(){
        positionInSky=position;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform sampler2D painting;
      uniform float painted,night,harvest,veil,region,bank;
      uniform vec3 air,low;
      varying vec3 positionInSky;
      void main(){
        vec3 d=normalize(positionInSky);
        // Neighbouring views across the same panorama. Feather the
        // extremities into coloured air for grazing and overhead views.
        float centre=mix(.394,region>1.5?.703:.592,bank);
        vec2 q=vec2(centre+.451*atan(d.x,-d.z),.514+.91*asin(clamp(d.y,-1.,1.)));
        vec2 border=smoothstep(vec2(0.),vec2(.1),min(q,1.-q));
        vec3 sky=mix(low*.34,air,smoothstep(-.51,.39,d.y));
        vec3 c=mix(sky,texture2D(painting,clamp(q,.001,.999)).rgb,border.x*border.y*painted);
        c*=mix(vec3(1.),vec3(1.12,.84,.65),harvest*.62);
        c*=mix(vec3(1.),vec3(.36,.48,.79),night*(region>1.5?.38:1.));
        gl_FragColor=vec4(mix(c,vec3(.58,.69,.71),veil),1.);
        #include <colorspace_fragment>
      }`,
  });
  const dome=new Mesh(new SphereGeometry(16,32,16),material);
  dome.renderOrder=6;parent.add(dome);return dome;
}
