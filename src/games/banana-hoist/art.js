import {
  AlwaysStencilFunc, BoxGeometry, BufferAttribute, BufferGeometry, CatmullRomCurve3, Color,
  CylinderGeometry, DoubleSide, EqualStencilFunc, Euler, IcosahedronGeometry, Matrix3,
  Matrix4, Mesh, MeshBasicMaterial, Quaternion, ReplaceStencilOp, ShaderMaterial, Shape,
  ShapeGeometry, SphereGeometry, TorusGeometry, TubeGeometry, Vector3,
} from '@iwsdk/core';

export const gold=0xffb733, light=0xffe991, walnut=0x753121, dark=0x391a2a, teal=0x08767a,
  red=0xed223c, cream=0xfff6cb, pi=Math.PI, tau=pi*2;

export function windowMask(root,w,h) {
  const x=w*.5-.004,y=h*.5-.004,r=Math.min(.05,.08*Math.min(w,h)), path=new Shape();
  path.moveTo(-x,-y+r);path.quadraticCurveTo(-x,-y,-x+r,-y);
  path.lineTo(x-r,-y);path.quadraticCurveTo(x,-y,x,-y+r);path.lineTo(x,y-r);
  path.quadraticCurveTo(x,y,x-r,y);path.lineTo(-x+r,y);path.quadraticCurveTo(-x,y,-x,y-r);
  const mask=new Mesh(new ShapeGeometry(path,6),new MeshBasicMaterial({
    colorWrite:false,depthWrite:false,depthTest:false,stencilWrite:true,
    stencilRef:0x80,stencilFunc:AlwaysStencilFunc,stencilZPass:ReplaceStencilOp,
  }));
  mask.renderOrder=-90;
  root.add(mask);
}

export function recessed(material) {
  material.stencilWrite=true;
  material.stencilRef=material.stencilFuncMask=0x80;
  material.stencilFunc=EqualStencilFunc;
  material.stencilWriteMask=0;
  return material;
}

// A build-local stamp library. Static pieces become one indexed surface.
// Each articulated character uses a small array of rigid joint transforms.
export function studio() {
  const shapes=new Map(), m=new Matrix4(), q=new Quaternion(), e=new Euler(), nmat=new Matrix3();
  const v=new Vector3(),n=new Vector3(),up=new Vector3(0,1,0),size=new Vector3(),c=new Color();
  function cached(key,make) {
    if(!shapes.has(key)) shapes.set(key,make());
    return shapes.get(key);
  }
  return function sculpt() {
    const pos=[], normals=[], colors=[], info=[], indices=[];
    function stamp(geo,col,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
      if(rx?.isQuaternion) q.copy(rx);
      else q.setFromEuler(e.set(rx,ry,rz,'YXZ'));
      m.compose(v.set(x,y,z),q,size.set(w,h,d));
      nmat.getNormalMatrix(m);
      const start=pos.length/3, a=geo.attributes;
      const surface=b.pattern || (col===gold || col===light ? 4 : 0);
      c.set(col);
      for(let i=0;i<a.position.count;i++) {
        v.fromBufferAttribute(a.position,i).applyMatrix4(m);
        n.fromBufferAttribute(a.normal,i).applyNormalMatrix(nmat);
        pos.push(v.x,v.y,v.z);
        normals.push(n.x,n.y,n.z);
        const k=1+.17*n.y;
        colors.push(c.r*k,c.g*k,c.b*k);
        info.push(b.joint,b.gloss,surface);
      }
      if(geo.index) for(const i of geo.index.array) indices.push(i+start);
      else for(let i=0;i<a.position.count;i++) indices.push(i+start);
    }
    const b={
      joint:0, gloss:.05, pattern:0,
      finish(gloss,pattern=0) { b.gloss=gloss; b.pattern=pattern; },
      ball(col,x,y,z,w,h=w,d=w,s=10,...angles) {
        stamp(cached('b'+s,()=>new SphereGeometry(1,s,Math.max(4,s>>1))),col,x,y,z,w,h,d,...angles);
      },
      stone(col,x,y,z,w,h,d,...angles) {
        stamp(cached('i',()=>new IcosahedronGeometry(1)),col,x,y,z,w,h,d,...angles);
      },
      box(col,x,y,z,w,h,d,...angles) {
        stamp(cached('x',()=>new BoxGeometry()),col,x,y,z,w,h,d,...angles);
      },
      cylinder(col,x,y,z,r,h,top=r,s=12,...angles) {
        const taper=top/r;
        stamp(cached('c'+s+'x'+taper,()=>new CylinderGeometry(taper,1,1,s)),col,x,y,z,r,h,r,...angles);
      },
      line(col,a,end,r,s=6) {
        v.set(end[0]-a[0],end[1]-a[1],end[2]-a[2]);
        const h=v.length();
        q.setFromUnitVectors(up,v.normalize());
        b.cylinder(col,(a[0]+end[0])/2,(a[1]+end[1])/2,(a[2]+end[2])/2,r,h,r,s,q);
      },
      tube(col,points,r,steps=10,s=6) {
        const path=new CatmullRomCurve3(points.map(p=>new Vector3(...p)));
        stamp(new TubeGeometry(path,steps,r,s),col,0,0,0,1,1,1);
      },
      ring(col,x,y,z,r,t,s=16,...angles) {
        stamp(cached('o'+s+'x'+t/r,()=>new TorusGeometry(1,t/r,5,s)),col,x,y,z,r,r,r,...angles);
      },
      // Curved double-sided blades with a raised midrib and shaded halves.
      blade(col,base,tip,width,bow,tilt=0) {
        const dx=tip[0]-base[0],dy=tip[1]-base[1],len=Math.hypot(dx,dy)||1;
        c.set(col);
        for(let i=0;i<=6;i++) {
          const t=i/6, curve=Math.sin(t*pi), start=pos.length/3;
          for(let j=-1;j<=1;j++) {
            const w=width*curve**.64*j;
            pos.push(base[0]+dx*t-w*dy/len,base[1]+dy*t+w*dx/len+bow*curve,
              base[2]+(tip[2]-base[2])*t+width*curve*(j===0 ? .48:j*tilt));
            normals.push(.43*j*dy/len,.44-.43*j*dx/len,.85);
            const k=(.46+.64*t+.37*curve)*(1+j*.19);
            colors.push(c.r*k,c.g*k,c.b*k);
            info.push(b.joint,b.gloss,b.pattern);
          }
          if(i) for(let j=0;j<2;j++) {
            const k=start+j;
            indices.push(k-3,k,k+1,k-3,k+1,k-2);
          }
        }
      },
      geometry() {
        const geometry=new BufferGeometry();
        for(const [key,a] of Object.entries({position:pos,normal:normals,color:colors,detail:info}))
          geometry.setAttribute(key,new BufferAttribute(new Float32Array(a),3));
        geometry.setIndex(indices);
        return geometry;
      },
      mesh(root,material) {
        const mesh=new Mesh(b.geometry(),material);
        root.add(mesh); return mesh;
      },
    };
    return b;
  };
}

// Objects that fly through the opening test their projected intersection
// with the glass for each eye. Static recessed sets only need stencil.
export function lacquer(base,{bones=0,cross=false,animate='',posed='',uniforms={},declarations='',surface=''}={}) {
  const pose=Array.from({length:bones},()=>new Matrix4());
  const mat=new ShaderMaterial({
    side:DoubleSide,vertexColors:true,
    uniforms:{...base,...uniforms,pose:{value:pose}},
    vertexShader:`
      attribute vec3 detail;
      uniform mat4 wall;
      uniform float clock,ascent,marquee,charge,summit;
      ${bones?'uniform mat4 pose['+bones+'];':''}
      ${declarations}
      varying vec3 local,shade,N,raw;
      varying vec2 finish;
      void main(){
        vec3 p=position,n=normal;
        raw=p; shade=color; finish=detail.yz;
        float joint=detail.x;
        ${animate}
        ${bones?'mat4 j=pose[int(joint)]; p=(j*vec4(p,1.)).xyz; n=mat3(j)*n;':''}
        ${posed}
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(p,1.)).xyz;
          n=mat3(instanceMatrix)*n;
          #ifdef USE_INSTANCING_COLOR
            shade*=instanceColor;
          #endif
        #endif
        mat4 transform=wall*modelMatrix;
        local=(transform*vec4(p,1.)).xyz;
        N=normalize(mat3(transform)*n);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform mat4 wall;
      uniform float clock,ascent,marquee,charge,summit;
      uniform vec3 rim;
      varying vec3 local,shade,N,raw;
      varying vec2 finish;
      ${declarations}
      void main(){
        vec3 eye=(wall*vec4(cameraPosition,1.)).xyz;
        ${cross?`if(local.z<0.) {
          vec2 edge=abs(mix(eye.xy,local.xy,eye.z/max(.00001,eye.z-local.z)))-rim.xy+rim.z;
          if(eye.z<=0. || length(max(edge,vec2(0.)))>rim.z) discard;
        }`:''}
        vec3 n=normalize(N),v=normalize(eye-local);
        vec3 key=normalize(vec3(-.56,.74,.49-.18*summit));
        float bright=smoothstep(-.52,.78,dot(n,key));
        vec3 albedo=shade;
        if(finish.y>.5 && finish.y<1.5) {
          // Offset the crossing reeds by a half-period on alternate rows.
          float u=atan(raw.x,raw.z)*16.;
          float row=(raw.y+.9)*59.;
          float weft=sin(row-.27*sin(u)*cos(row*.5));
          float warp=cos(u)*cos(.5*row);
          float overlap=smoothstep(.48,.94,warp);
          float ridge=sqrt(.5+.5*weft);
          float interlace=mix(.42+.66*ridge,.76+.39*cos(u*2.),overlap);
          float detail=1.-smoothstep(.52,2.5,fwidth(row));
          albedo*=mix(.81,interlace+.052*sin(u*5.+row),detail);
          albedo*=.71+.29*smoothstep(-.75,-.39,raw.y);
          albedo*=1.-.39*smoothstep(-.37,-.16,raw.y);
        } else if(finish.y>1.5 && finish.y<2.5) {
          float grain=raw.y*285.+sin(raw.x*28.)*3.+sin(7.*raw.x+raw.z*38.);
          albedo*=vec3(1.,.93,.82)*(.91+.10*sin(grain)+.046*sin(2.8*grain));
        }
        // A cool river bounce gives way to warm, low-angle summit light.
        vec3 ambient=mix(vec3(.42,.45,.62),vec3(.56,.37,.42),ascent);
        vec3 sun=mix(vec3(1.28,1.16,1.),vec3(1.46,1.09,.79),ascent);
        vec3 col=albedo*mix(ambient,sun,bright);
        float spec=max(0.,dot(n,normalize(v+key)));
        float edgeLight=1.-abs(dot(n,v));
        float shine=finish.x;
        float rimLight=edgeLight*edgeLight;
        vec3 bounce=mix(vec3(.15,.66,.82),vec3(1.,.66,.19),ascent);
        col+=vec3(1.,.93,.78)*shine*(.19*pow(spec,9.)+1.12*pow(spec,76.));
        col+=rimLight*(.054+shine*.35)*mix(bounce,vec3(1.,.74,.24),bright);
        col+=max(-n.y,0.)*bounce*(.025+.11*albedo);
        // Thin honey-coloured edge on top-left silhouettes.
        float edge=max(0.,dot(n,vec3(-.62,.62,-.48)));
        col+=vec3(1.,.65,.19)*edge*edge*edge*(.19+.44*ascent);
        if(abs(finish.y-3.)<.1) col+=albedo*.76;
        if(abs(finish.y-4.)<.1) {
          vec3 ref=reflect(-v,n);
          float reflection=smoothstep(-.15,.09,ref.y);
          float strip=1.-smoothstep(.02,.24,abs(ref.y-.54));
          col=col*mix(vec3(.77,.51,.3),vec3(1.22,1.14,.87),reflection);
          col+=(.38*strip+.28*rimLight)*vec3(1.,.82,.43);
        }
        ${surface}
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
      }`,
  });
  return cross?mat:recessed(mat);
}

export function pivot(m,x,y,z,rx,ry,rz,sx=1,sy=1,sz=1) {
  quat.setFromEuler(angles.set(rx,ry,rz,'YXZ'));
  m.compose(point.set(x,y,z),quat,scale.set(sx,sy,sz));
  point.set(-x,-y,-z).applyMatrix4(m);
  return m.setPosition(point);
}
const quat=new Quaternion(), angles=new Euler(), point=new Vector3(), scale=new Vector3();
