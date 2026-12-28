import { nooks } from './nooks.js';
// An indexed vertex-colour batch for static terrain and wind-blown foliage.
// Tags select the world's own vertex animation. Keep the search props separate.
import * as T from 'three';
import { windowed } from './fracture.js';

export function landscapeKit(seed){
  const xyz=[],colors=[],tags=[],indices=[],palette=new Map();
  const random=()=>((seed=seed*16807%2147483647)/2147483647);
  function point(x,y,z,hex,light=1,tag=0){
    let c=palette.get(hex);
    if(!c){c=new T.Color(hex);palette.set(hex,c);}
    xyz.push(x,y,z);
    colors.push(c.r*light,c.g*light,c.b*light);
    return tags.push(tag)-1;
  }
  const tri=(a,b,c)=>indices.push(a,b,c);
  const quad=(a,b,c,d)=>indices.push(a,b,c,a,c,d);
  // A profile can bend, taper or change colour between successive rings.
  function rings(count,levels,vertex){
    let prev;
    for(let j=0;j<levels;j++){
      const row=[];
      for(let i=0;i<count;i++)row.push(vertex(j,i,i*2*Math.PI/count));
      if(prev)for(let i=0;i<count;i++){
        const k=(i+1)%count;
        quad(prev[i],prev[k],row[k],row[i]);
      }
      prev=row;
    }
  }
  // Compare the positions the GPU actually sees. Coincident points are
  // only interchangeable for area tests if their motion tags agree.
  function buffers(){
    const position=new Float32Array(xyz),tag=new Float32Array(tags);
    const same=(a,b)=>tag[a]===tag[b] && position[3*a]===position[3*b] &&
      position[3*a+1]===position[3*b+1] && position[3*a+2]===position[3*b+2];
    let end=0;
    for(let j=0;j<indices.length;j+=3){
      const a=indices[j],b=indices[j+1],c=indices[j+2];
      if(same(a,b)||same(b,c)||same(c,a))continue;
      indices[end++]=a;indices[end++]=b;indices[end++]=c;
    }
    indices.length=end;
    const Index=tag.length>=65536?Uint32Array:Uint16Array;
    return {position,color:new Float32Array(colors),tag,index:new Index(indices)};
  }
  return {random,point,tri,quad,rings,buffers};
}

export function geometry({position,color,tag,index},attribute='kind'){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.BufferAttribute(position,3));
  g.setAttribute('color',new T.BufferAttribute(color,3));
  g.setAttribute(attribute,new T.BufferAttribute(tag,1));
  g.setIndex(new T.BufferAttribute(index,1));
  g.computeBoundingSphere();
  return g;
}

// Two seamless noise fields, smooth cloud cover and finer broken brushwork.
// One small mipmapped texture, shared by sky and terrain. No file loading.
export function weatherPixels(random){
  const n=128,bytes=new Uint8Array(n*n*4);
  const field=new Float32Array(n*n);
  function octave(size,amount){
    const grid=Float32Array.from({length:size*size},random);
    const step=n/size;
    for(let y=0,k=0;y<n;y++){
      const b=Math.floor(y/step),v=y/step-b,fy=v*v*(3-2*v);
      const s=b*size,t=(b+1)%size*size;
      for(let x=0;x<n;x++,k++){
        const a=Math.floor(x/step),r=(a+1)%size,u=x/step-a,fx=u*u*(3-2*u);
        field[k]+=amount*((grid[s+a]*(1-fx)+grid[s+r]*fx)*(1-fy)+(grid[t+a]*(1-fx)+grid[t+r]*fx)*fy);
      }
    }
  }
  octave(8,.51);octave(16,.255);octave(32,.135);octave(64,.07);octave(128,.03);
  for(let i=0;i<field.length;i++){
    bytes[4*i]=field[i]*255;
    bytes[4*i+1]=random()*255;
    bytes[4*i+2]=field[(i+7311)%field.length]*255;
    bytes[4*i+3]=255;
  }
  return bytes;
}
export function weatherMap(bytes){
  const map=new T.DataTexture(bytes,128,128);
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.magFilter=T.LinearFilter;map.minFilter=T.LinearMipMapLinearFilter;
  map.generateMipmaps=true;map.needsUpdate=true;
  return map;
}

// Only the active backdrop draws. Both meshes follow the same portal mask,
// and PlayWall frees their geometry, materials and texture on game exit.
export function layers(parent,data,time,moves,surround,id,{
  name,skyFragment,vertexShader,fragmentShader,weather=weatherMap(data.weather),params={}
}){
  const roots=nooks[id].map(p=>new T.Vector3(p.x,p.width,p.z));
  if(roots.length<3)roots.push(new T.Vector3(100,.1,0));
  const visitLight={value:new T.Vector3(1,1,1)};
  const uniforms={time,moves,surround,visitLight,roots:{value:roots},weather:{value:weather},...params};
  const sky=new T.Mesh(new T.SphereGeometry(12,24,16),windowed(new T.ShaderMaterial({
    uniforms,side:T.BackSide,depthWrite:false,
    vertexShader:`
      varying vec3 ray;
      void main(){
        ray=position-transpose(mat3(modelViewMatrix))*(-modelViewMatrix[3].xyz);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        gl_Position.z=gl_Position.w;
      }`,
    fragmentShader:skyFragment
  })));
  // Draw sky last among opaque surfaces so terrain masks its cloud shader.
  sky.renderOrder=3;
  const hills=new T.Mesh(geometry(data),windowed(new T.ShaderMaterial({
    uniforms,side:T.DoubleSide,vertexColors:true,vertexShader,fragmentShader
  })));
  hills.name=name;
  sky.visible=hills.visible=false;
  parent.add(sky,hills);
  return {
    arrange(beds){
      beds.forEach((p,i)=>roots[i].set(p.x,p.width,p.z));
    },
    show(active,inside,tint){
      if(tint)visitLight.value.copy(tint);
      sky.visible=hills.visible=active;
      if(active){windowed(sky.material,inside);windowed(hills.material,inside);}
    }
  };
}
