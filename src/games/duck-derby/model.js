import {
  BoxGeometry, BufferAttribute, BufferGeometry, Color, CylinderGeometry, DoubleSide,
  Euler, IcosahedronGeometry, Matrix3, Matrix4, Mesh, Quaternion, ShaderMaterial,
  SphereGeometry, TorusGeometry, Vector3,
} from '@iwsdk/core';

// Small indexed geometry painter. The cache belongs to a single build and
// contains CPU templates only. Copies are baked into the destination mesh.
export function workshop() {
  const shapes=new Map();
  const cached=(id,make)=>{
    if (!shapes.has(id)) shapes.set(id,make());
    return shapes.get(id);
  };
  const up=new Vector3(0,1,0), v=new Vector3(), n=new Vector3(), q=new Quaternion();
  const sc=new Vector3(), m=new Matrix4(), nm=new Matrix3(), c=new Color(), e=new Euler();
  return function batch() {
    const positions=[], normals=[], colors=[], tags=[], index=[];
    const transform=new Matrix4();
    function put(g,color,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
      if (rx?.isQuaternion) q.copy(rx);
      else q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
      m.compose(v.set(x,y,z),q,sc.set(w,h,d)).premultiply(transform);
      nm.getNormalMatrix(m);
      c.set(color);
      const start=positions.length/3, a=g.attributes;
      for (let i=0;i<a.position.count;i++) {
        v.fromBufferAttribute(a.position,i).applyMatrix4(m);
        n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nm);
        positions.push(v.x,v.y,v.z);
        normals.push(n.x,n.y,n.z);
        colors.push(c.r,c.g,c.b);
        tags.push(b.part,b.shine);
      }
      if (g.index) for (const j of g.index.array) index.push(j+start);
      else for (let i=0;i<a.position.count;i++) index.push(i+start);
      return b;
    }
    const b={
      part:0,shine:.08,put,
      origin(x=0,y=0,z=0,angle=0,k=1) {
        transform.makeRotationY(angle).scale(v.setScalar(k)).setPosition(x,y,z);
        return b;
      },
      box(color,x,y,z,w,h,d,...rot) {
        return put(cached('box',()=>new BoxGeometry()),color,x,y,z,w,h,d,...rot);
      },
      ball(color,x,y,z,w,h=w,d=w,seg=10,...rot) {
        // Reserve tessellation for close silhouettes, not rivets and fruit.
        if (Math.max(w,h,d)<.014) seg=Math.min(seg,6);
        else if (Math.max(w,h,d)<.033) seg=Math.min(seg,9);
        const g=cached('s'+seg,()=>new SphereGeometry(1,seg,Math.max(4,Math.round(seg*.49))));
        return put(g,color,x,y,z,w,h,d,...rot);
      },
      rock(color,x,y,z,w,h,d,detail=0,...rot) {
        return put(cached('r'+detail,()=>new IcosahedronGeometry(1,detail)),color,x,y,z,w,h,d,...rot);
      },
      cyl(color,x,y,z,r,h,rt=r,seg=12,...rot) {
        if(r<.024) seg=Math.min(seg,12);
        const ratio=+(rt/r).toFixed(3);
        const g=cached('c'+seg+'/'+ratio,()=>new CylinderGeometry(ratio,1,1,seg));
        return put(g,color,x,y,z,r,h,r,...rot);
      },
      ring(color,x,y,z,r,t,seg=16,...rot) {
        const ratio=+(t/r).toFixed(3);
        return put(cached('t'+seg+'/'+ratio,()=>new TorusGeometry(1,ratio,4,seg)),color,x,y,z,r,r,r,...rot);
      },
      // Thin details such as a barrel band don't need buried end caps.
      band(color,x,y,z,r,h,seg,...rot) {
        const g=cached('band'+seg,()=>new CylinderGeometry(1,1,1,seg,1,true));
        return put(g,color,x,y,z,r,h,r,...rot);
      },
      rod(color,x,y,z,x2,y2,z2,r,seg=6) {
        v.set(x2-x,y2-y,z2-z);
        const len=v.length();
        q.setFromUnitVectors(up,v.normalize());
        return b.cyl(color,(x+x2)*.5,(y+y2)*.5,(z+z2)*.5,r,len,r,seg,q);
      },
      geometry() {
        const g=new BufferGeometry();
        const attr=(key,a,size)=>g.setAttribute(key,new BufferAttribute(new Float32Array(a),size));
        attr('position',positions,3); attr('normal',normals,3);
        attr('color',colors,3); attr('tag',tags,2);
        g.setIndex(index);
        return g;
      },
      mesh(parent,mat) {
        const obj=new Mesh(b.geometry(),mat);
        parent.add(obj);
        return obj;
      },
    };
    return b;
  };
}

// Dynamic objects can straddle the portal. Project their fragments back
// onto the glass separately for each eye. The town uses stencil instead.
export const clipping=`
  uniform mat4 wall;
  uniform vec3 aperture;
  uniform float waterline;
  varying vec3 local;
  void windowClip() {
    if(local.z>=0.) return;
    vec3 eye=(wall*vec4(cameraPosition,1.)).xyz;
    vec2 edge=abs(mix(eye.xy, local.xy,eye.z/max(.0001,eye.z-local.z))+vec2(0.,waterline))-aperture.xy+aperture.z;
    if(eye.z<=0. || length(max(edge,vec2(0.)))>aperture.z) discard;
  }
`;

export function enamel(uniforms,animation='',back=false,finish='') {
  return new ShaderMaterial({
    uniforms, vertexColors:true, side:DoubleSide,
    vertexShader:`
      uniform mat4 wall;
      uniform float clock;
      attribute vec2 tag;
      varying vec3 local, tint, N, eye;
      varying float polish;
      uniform vec4 pose;
      uniform vec4 motion;
      uniform vec4 beat;
      mat2 rotate(float a){return mat2(cos(a),sin(a),-sin(a),cos(a));}
      void main(){
        vec3 p=position, n=normal;
        ${animation}
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=mat3(instanceMatrix)*n;
          #ifdef USE_INSTANCING_COLOR
            tint=color*instanceColor;
          #else
            tint=color;
          #endif
        #else
          tint=color;
        #endif
        mat4 rel=wall*modelMatrix;
        local=(rel*vec4(p,1.)).xyz;
        N=normalize(mat3(rel)*n);
        eye=(wall*vec4(cameraPosition,1.)).xyz-local;
        polish=tag.y;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      ${clipping}
      uniform float clock;
      varying vec3 tint,N,eye;
      varying float polish;
      void main(){
        ${back?'':'windowClip();'}
        vec3 n=normalize(N), v=normalize(eye);
        vec3 sun=vec3(-.46,.81,.36);
        float lit=smoothstep(-.32,.62,dot(n,sun));
        vec3 shade=mix(vec3(.60,.63,.78),vec3(1.17,1.07,.93),lit);
        shade*=.9+.15*n.y;
        vec3 col=tint*shade;
        vec3 h=normalize(sun+v);
        float hi=max(0.,dot(n,h));
        float rim=1.-max(0.,dot(n,v));
        col+=polish*(vec3(1.,.94,.8)*(.9*pow(hi,68.)+.21*pow(hi,12.))
          +vec3(.35,.74,.97)*(.31*rim*rim+.34*pow(max(0.,dot(n,normalize(v+vec3(.8,.55,-.52)))),40.)));
        col+=vec3(.016,.105,.115)*max(0.,-n.y)*(1.-smoothstep(.0,.03,abs(local.y)));
        col=mix(col,vec3(.66,.86,.94),smoothstep(1.45,10.,-local.z)*.86);
        ${finish}
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
}
