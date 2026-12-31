import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, DoubleSide, Euler,
  Float32BufferAttribute, IcosahedronGeometry, Matrix3, Matrix4, Mesh,
  OctahedronGeometry, Quaternion, ShaderMaterial, SphereGeometry, TorusGeometry, Vector3,
} from '@iwsdk/core';

export const TAU=Math.PI*2;
export const vec=(x,y,z)=>new Vector3(x,y,z);
export function random(seed) {
  return ()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296);
}

// Wrap an artist's profile around Y. The warp is also used for curled roofs,
// billowing hems and fluting. The shared seam keeps the highlight continuous.
export function turn(profile,segments,warp) {
  const points=[], index=[];
  for(let j=0;j<profile.length;j++) {
    const [r,y]=profile[j];
    for(let i=0;i<segments;i++) {
      const a=TAU*i/segments, p=vec(r*Math.sin(a),y,r*Math.cos(a));
      warp?.(p,a,j);
      points.push(p.x,p.y,p.z);
      if(j) {
        const b=j*segments+i, c=j*segments+(i+1)%segments;
        index.push(b-segments,c-segments,b,c-segments,c,b);
      }
    }
  }
  const geo=new BufferGeometry();
  geo.setAttribute('position',new Float32BufferAttribute(points,3));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return geo;
}

// One indexed draw per articulated assembly. Shape templates are CPU-only
// and go out of scope when construction ends.
export function foundry() {
  const cache=new Map(), v=vec(), q=new Quaternion(), m=new Matrix4(), nm=new Matrix3();
  const up=vec(0,1,0), e=new Euler(), tint=new Color();
  function template(key,build) {
    if(!cache.has(key)) cache.set(key,build());
    return cache.get(key);
  }
  return function cast() {
    const xyz=[],normals=[],pigment=[],finish=[],indices=[];
    function add(geo,col,x,y,z,w=1,h=1,d=1,rx=0,ry=0,rz=0) {
      if(rx.isQuaternion) q.copy(rx);
      else q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
      m.compose(v.set(x,y,z),q,up.set(w,h,d));
      nm.getNormalMatrix(m);
      const {position,normal}=geo.attributes, base=xyz.length/3;
      tint.set(col);
      for(let i=0;i<position.count;i++) {
        v.fromBufferAttribute(position,i).applyMatrix4(m);
        xyz.push(v.x,v.y,v.z);
        if(b.dye) b.dye(tint.set(col),v,b);
        v.fromBufferAttribute(normal,i).applyNormalMatrix(nm);
        normals.push(v.x,v.y,v.z);
        pigment.push(tint.r,tint.g,tint.b);
        finish.push(b.tag,b.gloss,b.light);
      }
      if(geo.index) for(const n of geo.index.array) indices.push(base+n);
      else for(let i=0;i<position.count;i++) indices.push(base+i);
    }
    const b={
      tag:0, gloss:.08, light:0, dye:null, add,
      box(...args) {add(template('b',()=>new BoxGeometry()),...args);},
      oval(c,x,y,z,w,h=w,d=w,n=10,...rot) {
        add(template('o'+n,()=>new SphereGeometry(1,n,Math.max(4,n>>1))),c,x,y,z,w,h,d,...rot);
      },
      shard(c,x,y,z,w,h,d,...rot) {
        add(template('s',()=>new OctahedronGeometry(1)),c,x,y,z,w,h,d,...rot);
      },
      nugget(c,x,y,z,w,h,d,...rot) {
        add(template('i',()=>new IcosahedronGeometry(1)),c,x,y,z,w,h,d,...rot);
      },
      ring(c,x,y,z,r,t,...rot) {
        const k=+(t/r).toFixed(3);
        add(template('r'+k,()=>new TorusGeometry(1,k,5,24)),c,x,y,z,r,r,r,...rot);
      },
      tube(c,x,y,z,r,h,top=r,n=16,...rot) {
        const k=+(top/r).toFixed(3);
        add(template('t'+n+':'+k,()=>new CylinderGeometry(k,1,1,n)),c,x,y,z,r,h,r,...rot);
      },
      line(c,x,y,z,X,Y,Z,r,end=r,n=6) {
        v.set(X-x,Y-y,Z-z);
        const len=v.length();
        q.setFromUnitVectors(up.set(0,1,0),v.normalize());
        b.tube(c,(x+X)/2,(y+Y)/2,(z+Z)/2,r,len,end,n,q);
      },
      geometry(){
        const g=new BufferGeometry();
        for(const [name,data] of [['position',xyz],['normal',normals],['color',pigment],['finish',finish]])
          g.setAttribute(name,new Float32BufferAttribute(data,3));
        g.setIndex(indices);
        return g;
      },
      mount(parent,material) {
        const obj=new Mesh(b.geometry(),material);
        parent.add(obj);
        return obj;
      },
    };
    return b;
  };
}

// One eye-to-fragment segment per view. Only the portion of a travelling
// object still behind the glass has to pass through the rounded opening.
export const crossClip=`
  uniform vec3 aperture;
  varying vec3 local, toEye;
  void clipGlass(){
    if(local.z>=0.) return;
    if(local.z+toEye.z<=0.) discard;
    vec2 q=abs(local.xy-local.z*toEye.xy/toEye.z)-aperture.xy+aperture.z;
    if(length(max(q,vec2(0.)))>aperture.z) discard;
  }`;

export function lacquer(uniforms,{motion='',surface='',cross=false,alpha='1.', varyings=''}={}) {
  return new ShaderMaterial({
    uniforms,vertexColors:true,side:DoubleSide,
    vertexShader:`
      uniform mat4 glass;
      uniform float clock;
      uniform vec4 pose, face;
      uniform vec3 lip;
      attribute vec3 finish;
      ${varyings}
      varying vec3 paint, details, N, toEye, local;
      mat2 spin(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        vec3 p=position, n=normal;
        paint=color; details=finish;
        float part=finish.x;
        ${motion}
        mat4 rel=glass*modelMatrix;
        local=(rel*vec4(p,1.)).xyz;
        toEye=(glass*vec4(cameraPosition,1.)).xyz-local;
        N=normalize(mat3(rel)*n);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${crossClip}
      ${varyings}
      varying vec3 paint,details,N;
      uniform float clock;
      uniform vec4 pose;
      void main(){
        ${cross?'clipGlass();':''}
        vec3 n=normalize(N), v=normalize(toEye);
        vec3 l=vec3(-.39,.78,.49);
        float rim=pow(max(0.,1.-abs(dot(n,v))),2.);
        float high=max(0.,dot(n,normalize(l+v)));
        vec3 shade=mix(vec3(.40,.35,.59),vec3(1.2,1.12,1.),smoothstep(-.6,.84,dot(n,l)));
        vec3 c=paint*mix(shade,vec3(1.),details.z);
        c+=details.y*(vec3(1.,.93,.7)*(pow(high,56.)*1.23+.14*pow(high,8.))
          +vec3(.18,.55,.87)*(.53*rim+.45*pow(max(0.,dot(n,normalize(v+vec3(.72,.43,-.57)))),31.)));
        ${surface}
        gl_FragColor=vec4(c,${alpha});
        #include <colorspace_fragment>
      }`,
  });
}
