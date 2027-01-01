import { Bone, Matrix4, Sphere, Vector2, Vector3, Skeleton, SkinnedMesh, ShaderMaterial, Float32BufferAttribute, Uint8BufferAttribute } from '@iwsdk/core';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { painted, finish } from './toys.js';

// One rigid bone per pivot. Vertices start in joint space (identity inverses).
// Only the face needs another draw. The bones carry the normal scene hierarchy,
// including the actual hand used for the high five and the moving diaphragms.
export function workshop(root) {
  const bones=[], parts=[];
  const stereo={value:new Vector2()},light={value:0},bass={value:0};
  function joint(parent,name,x=0,y=0,z=0){
    const b=new Bone();b.name=name;b.position.set(x,y,z);parent.add(b);bones.push(b);
    return b;
  }
  // finish = enamel gloss, emission, directional cue (-1/+1 local side).
  function add(bone,geometry,color,x=0,y=0,z=0,gloss=.55,emit=0,side=0,roll=0){
    const g=painted(geometry,color,x,y,z,roll),p=g.attributes.position;
    const finish=new Float32Array(p.count*3);
    const indices=new Uint8Array(p.count*4),weights=new Uint8Array(p.count*4);
    const id=bones.indexOf(bone);
    for(let i=0;i<p.count;i++){
      indices[4*i]=id;weights[4*i]=1;
      finish[i*3]=gloss;finish[i*3+1]=emit;finish[i*3+2]=side;
    }
    g.setAttribute('skinIndex',new Uint8BufferAttribute(indices,4));
    g.setAttribute('skinWeight',new Uint8BufferAttribute(weights,4));
    g.setAttribute('surface',new Float32BufferAttribute(finish,3));
    parts.push(g);
    return g;
  }
  function build(){
    const mat=new ShaderMaterial({
      vertexColors:true,uniforms:{light,bass,stereo},
      vertexShader:`
        #include <skinning_pars_vertex>
        attribute vec3 surface;
        uniform float light,bass;
        uniform vec2 stereo;
        varying vec3 N,V,albedo;
        varying vec2 coat;
        void main(){
          mat4 M=getBoneMatrix(skinIndex.x);
          vec4 w=M*vec4(position,1.);
          vec3 n=normalize(mat3(M)*normal);
          N=n;
          V=cameraPosition-w.xyz;
          float cue=max(0.,surface.z*light);
          float glow=surface.y;
          albedo=mix(color,vec3(.13,1.,.86),cue*.78);
          if(glow< -1.5){
            float pulse=glow< -2.5?stereo.y:stereo.x;
            albedo=mix(.29*color,mix(vec3(.21,1.,.9),vec3(1.,.42,.16),step(-2.5,glow)),pulse);
            glow=.16+1.32*pulse;
          }else if(glow<0.)glow=.45+bass*.8;
          coat=vec2(surface.x,glow+cue*.86);
          gl_Position=projectionMatrix*viewMatrix*w;
        }`,
      fragmentShader:`
        varying vec3 N,V,albedo;
        varying vec2 coat;
        void main(){
          vec3 n=normalize(N),v=normalize(V);
          vec3 key=normalize(vec3(-.55,.86,.62));
          float l=dot(n,key),up=n.y*.5+.5;
          float nv=clamp(dot(n,v),0.,1.);
          vec3 r=reflect(-v,n);
          float edge=pow(1.-nv,3.);
          float h=max(dot(normalize(key+v),n),0.);
          float g=coat.x;
          vec3 fill=mix(vec3(.50,.34,.33),vec3(.75,.84,1.02),up);
          vec3 c=albedo*(fill+vec3(.62,.55,.46)*smoothstep(-.36,1.,l));
          c+=albedo*vec3(.10,.13,.18)*max(0.,dot(n,vec3(.8,.4,-.4)));
          // Two broad studio cards in the gloss, tight pin light and cool water edge.
          float card=smoothstep(.47,.79,r.y)*(1.-smoothstep(.83,.94,r.y));
          float strip=smoothstep(.87,.99,dot(r,normalize(vec3(.93,.14,-.45))));
          c+=g*(.21*pow(h,12.)+.74*pow(h,96.)+.13*card+.34*strip);
          c+=vec3(.38,.74,.89)*edge*(.1+g*.56)*(.42+.58*up);
          // Soft shoulder on bright paint keeps the glove seams readable.
          c-=.45*max(vec3(0.),c-.79);
          c+=albedo*coat.y;
          gl_FragColor=vec4(c,1.);
          ${finish}
        }`,
    });
    const skin=new SkinnedMesh(mergeGeometries(parts),mat);
    const skeleton=new Skeleton(bones,bones.map(()=>new Matrix4()));
    skin.bind(skeleton,new Matrix4());skin.frustumCulled=false;
    // Conservative fixed bounds avoid a CPU skinning pass for transparent sorting.
    skin.boundingSphere=new Sphere(new Vector3(0,218,0),460);
    root.add(skin);
    parts.length=0;
    return {skin,light,bass,stereo,dispose:()=>skeleton.dispose()};
  }
  return {joint,add,build};
}
