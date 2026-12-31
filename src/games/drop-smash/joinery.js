import * as T from 'three';

// Real timber for everything on the room side: dark walnut for the cupboard
// and frame, pale oak for the shelf edges and the ledge. The grain comes from
// two flat pictures, the light is worked out per pixel from the shape of the
// cupboard, because the headset cannot afford shadow maps.
// `kind` in a batch: 10 walnut, 12 oak, +1 when the grain runs upright. The fraction shifts the picture so no two boards match.
const files=import.meta.env ? import.meta.glob('./*.webp',{query:'?url',import:'default',eager:true}):{};
async function timber(slot,name,life){
  const url=files['./'+name+'.webp'];
  if(!url)return;
  try{
    const image=await new T.TextureLoader().loadAsync(url);
    if(life.gone){image.dispose();return;}
    image.colorSpace=T.SRGBColorSpace;image.wrapS=image.wrapT=T.MirroredRepeatWrapping;image.anisotropy=8;
    slot.value.dispose();slot.value=image;
  }catch{/* Plain coloured boards still work. */}
}
function plain(r,g,b){
  const t=new T.DataTexture(new Uint8Array([r,g,b,255]),1,1);
  t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t;
}
export function joinery(){
  const textures={walnut:{value:plain(92,62,42)},oak:{value:plain(214,178,128)}};
  const life={gone:false};
  const ready=Promise.all(['walnut','oak'].map(name=>timber(textures[name],name,life)));
  // `box` is the inside of the cupboard: half width, back, nose, shelf pitch.
  // Without it the wood stands in plain daylight.
  function material(box=null){
    return new T.ShaderMaterial({
      uniforms:{walnut:textures.walnut,oak:textures.oak},
      defines:box?{CUPBOARD:1}:{},
      vertexShader:`
        attribute vec4 pigment;
        varying vec4 paint;varying vec3 n,p,face,eye;
        void main(){
          p=position;face=normal;paint=pigment;n=normalMatrix*normal;
          vec4 v=modelViewMatrix*vec4(p,1.);eye=-v.xyz;
          gl_Position=projectionMatrix*v;
        }`,
      fragmentShader:`
        uniform sampler2D walnut,oak;
        varying vec4 paint;varying vec3 n,p,face,eye;
        float near(float d,float s){return exp(-max(0.,d)/s);}
        void main(){
          float kind=floor(paint.w), shift=fract(paint.w)*7.;
          bool up=mod(kind,2.)>.5, pale=kind>11.5;
          vec3 a=abs(face);
          // Along the grain, and across it on whichever face this is.
          float along=up?p.y:p.x;
          float across=up?(a.x>a.z?p.z:p.x):(a.y>a.z?p.z:p.y);
          bool end=up?a.y>.7:a.x>.7;
          if(end){along=p.z*.3;across=up?p.x:p.y;}
          vec2 uv=vec2(along,across)*(pale?2.1:1.55)+vec2(shift,shift*1.37);
          vec3 c=(pale?texture2D(oak,uv).rgb:texture2D(walnut,uv).rgb)*paint.rgb;
          if(end)c*=.72;
          float pores=dot(c,vec3(.4,.5,.1));
          vec3 N=normalize(n),V=normalize(eye);
          mat3 view=mat3(viewMatrix);
          vec3 lamp;
          #ifdef CUPBOARD
            // One warm strip under the front of every shelf, a little of the
            // room from the front, and darker corners.
            const float wide=${(box?.half??1).toFixed(4)},back=${(box?.back??-1).toFixed(4)},nose=${(box?.nose??1).toFixed(4)},pitch=${(box?.pitch??1).toFixed(4)},cell=${(box?.cell??1).toFixed(4)};
            float h=mod(p.y+.0001,pitch), over=pitch-.024-h;
            vec3 to=vec3(0.,max(over,.004),nose-.05-p.z);
            float d=length(to), hit=max(0.,dot(face,to/d));
            // Pools under the lamps, softer further off.
            float pool=1.+.24*cos(6.2832*(p.x+wide)/cell-3.1416)*smoothstep(.0,.2,d);
            float strip=hit*pool*.085/(d+.05);
            float dim=1.;
            dim*=1.-.55*near(h,.035)*(1.-a.y);
            dim*=1.-.5*near(over,.03)*(1.-a.y);
            dim*=1.-.5*near(wide-abs(p.x),.05)*(1.-a.x);
            dim*=1.-.6*near(p.z-back,.07)*(1.-a.z);
            if(face.y<-.5)strip+=.05;
            float front=smoothstep(back,nose,p.z);
            lamp=vec3(1.,.84,.64)*strip*4.6+vec3(.5,.51,.54)*(.35+.65*front)*dim*(.62+.38*max(0.,face.z)+.2*max(0.,face.y));
            lamp*=mix(1.,dim,.55);
            if(p.z>nose-.002)lamp=vec3(.78,.75,.7);
            // The outside stands in daylight.
            if(abs(p.x)>wide+.012&&face.x*p.x>0.)lamp=vec3(.74,.73,.72)+.16*smoothstep(back,nose,p.z);
          #else
            vec3 sun=view*normalize(vec3(-.45,.85,.35));
            float day=max(0.,dot(N,sun));
            lamp=vec3(.46,.47,.5)+vec3(.72,.66,.54)*day;
          #endif
          // Oiled, not varnished: a broad soft sheen that the pores break up.
          vec3 L=normalize(view*vec3(-.2,.8,.55)), H=normalize(V+L);
          float sheen=pow(max(0.,dot(N,H)),22.)*(.05+.35*pores)+.1*pow(1.-max(0.,dot(N,V)),4.);
          gl_FragColor=vec4(c*lamp+sheen*vec3(1.,.95,.87)*min(1.,dot(lamp,vec3(.4))),1.);
          #include <colorspace_fragment>
        }`});
  }
  return {ready,material,dispose(){life.gone=true;for(const t of Object.values(textures))t.value.dispose();}};
}

