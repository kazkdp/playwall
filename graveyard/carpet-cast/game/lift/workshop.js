import * as T from 'three';
import {sculpt,tau} from '../geometry.js';
import {vertexSpace,fragmentSpace} from '../portals.js';
import {lightField} from '../water.js';

export const oak=0xd78339,heart=0x8c4018,brass=0xffbe56,bronze=0x995323,
  teal=0x159793,cord=0xffda91,cane=0xfabc62;
export const V=(...v)=>new T.Vector3(...v);

// Grain runs along the authored sweep, including around the curved flume.
// R = latewood, G = scuffs, B = end grain. All three share one mip chain.
function timber(){
  const n=256,data=new Uint8Array(n*n*4);
  let seed=719;
  for(let j=0,k=0;j<n;j++)for(let i=0;i<n;i++){
    seed=seed*16807%2147483647;
    const noise=seed/2147483647;
    const u=i*tau/n,v=j*tau/n;
    const d=Math.hypot(Math.sin(u-.7)*.48,Math.sin(v-1.6));
    const warp=v+.027*Math.sin(u+Math.sin(v*7))+.011*Math.cos(3*u+v*8)
      +.17*Math.sin(v-1.6)/(1+35*d*d);
    const grain=.51+.14*Math.sin(17*warp+Math.sin(u))+.092*Math.sin(87*warp)+
      .09*Math.cos(51*warp+u)-.25*Math.sin(23*warp)**10+.14*(noise-.5)-.32/(1+830*d*d);
    data[k++]=255*Math.max(0,grain);
    data[k++]=255*(.5+.15*Math.sin(4*u+Math.cos(v*13))+.18*Math.sin(v*30+u)+.31*(noise-.5));
    data[k++]=255*(.5+.38*Math.cos(97*d));data[k++]=255;
  }
  const tex=new T.DataTexture(data,n,n);
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.magFilter=T.LinearFilter;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}

export function finish(shared){
  return new T.ShaderMaterial({side:T.DoubleSide,vertexColors:true,
    uniforms:{...shared,grain:{value:timber()},wet:{value:0},invite:{value:0},gate:{value:0}},
    vertexShader:vertexSpace+`
      varying vec3 dye,N;
      varying vec2 st,part;
      attribute vec2 joint;
      void main(){
        st=uv;part=joint;dye=color;
        vec3 p=position,n=normal;
        #ifdef USE_INSTANCING
          p=(instanceMatrix*vec4(position,1.)).xyz;
          n=mat3(instanceMatrix)*n;
          st.x*=length(instanceMatrix[1].xyz);
        #endif
        projectPoint(p);
        N=normalize(mat3(stage*modelMatrix)*n);
      }`,
    fragmentShader:fragmentSpace+lightField+`
      uniform sampler2D grain;
      uniform float wet,invite,gate;
      varying vec3 dye,N;
      varying vec2 st,part;
      void main(){
        if(localP.y<hole.y-.001)aperture(1.);
        if(localP.z<pane.z)aperture(0.);
        vec3 n=normalize(N),v=normalize(eyeP-localP);
        if(dot(n,v)<0.)n=-n;
        vec3 L=vec3(-.45,.79,.41);
        float sun=clamp(.48+.52*dot(n,L),0.,1.);
        float rim=pow(1.-max(0.,dot(v,n)),3.);
        float spec=max(0.,dot(normalize(v+L),n));
        vec3 sampleG=texture2D(grain,st).rgb;
        float kind=part.x;
        float metal=float(kind>.5&&kind<1.5 || kind>4.5);
        float rope=float(kind>1.5&&kind<2.5);
        float paint=float(kind>2.5&&kind<4.5);
        vec3 base=dye;
        if(paint>.5)base=mix(base,vec3(.74,.31,.066),smoothstep(.812,.925,sampleG.y+.06*part.y));
        if(kind>3.5&&kind<4.5)base+=vec3(.04,.44,.37)*invite;
        if(kind>4.5)base+=gate*vec3(1.,.69,.19);
        float wood=mix(.32+1.32*sampleG.r,.51+.39*sampleG.b,part.y);
        float twist=cos(6.283*(st.x*88.-3.*st.y));
        float fibre=.83+.21*twist+.07*cos(6.283*(st.x*315.+st.y*8.));
        base*=mix(mix(wood,.86+.24*sampleG.g,metal),fibre,rope);
        float damp=wet*float(localP.y<hole.y+2.2 && (kind==2. || dye.r>.86 && metal<.5));
        float ao=.68+.32*smoothstep(0.,.13,localP.y-hole.y);
        vec3 c=base*mix(vec3(.25,.20,.19),vec3(1.28,1.17,1.02),sun*sun)*ao*(1.-.22*damp);
        vec3 R=reflect(-v,n);
        c+=vec3(1.,.75,.36)*metal*(.38*smoothstep(.76,.98,abs(R.y+.27*R.x))+.65*pow(spec,28.));
        c+=vec3(1.,.86,.64)*(.16+.44*metal+.27*damp)*pow(spec,52.);
        c+=vec3(.27,.21,.12)*rim*(1.+metal)+vec3(.014,.046,.05)*max(-n.y,0.);
        if(localP.y<hole.y+.012){
          c=mix(c,vec3(.01,.39,.53),.26)+lightAt(localP).x*vec3(.12,.48,.48);
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`});
}

function kind(c){
  return c===brass||c===bronze?1:c===cord?2:c===teal?3:0;
}

// Turned stock and rounded rectangular stock use the same cross-section
// sweep. Creased ends have their own loops to keep the bevel highlight.
export function stock(){
  const g=sculpt();
  function bar(a,b,r,c=oak,w=0,k=kind(c),sides=16){
    const d=b.clone().sub(a),len=d.length();d.normalize();
    const normal=Math.abs(d.z)<.96?V(0,0,1):V(0,1,0);
    const u=V().crossVectors(d,normal).normalize(),v=V().crossVectors(u,d);
    const bevel=Math.min(len*.19,r*.24,.009),m=w?16:sides;
    const stations=[0,0,bevel*.29,bevel,len-bevel,len-bevel*.29,len,len];
    const edge=[0,.79,.94,1,1,.94,.79,0],pos=V();
    // Small turnings need one chamfer only. Hidden sleeve ends can
    // terminate on the rail instead of closing back to the centre.
    const steps=w||r>.024?[0,1,2,3,4,5,6,7]:len<.013&&r<.017&&sides<=10?[1,3,4,6]:[0,1,3,4,6,7];
    g.patch(steps.length-1,m,(t,f)=>{
      const i=steps[Math.round(t*(steps.length-1))],j=Math.round(f*m);
      const angle=w?(Math.floor(j/4)+(j%4)/3)*tau*.25:f*tau;
      const ca=Math.cos(angle),sa=Math.sin(angle);
      const x=w?Math.sign(Math.cos((Math.floor(j/4)+.5)*tau*.25))*(r-bevel)+ca*bevel:ca*r;
      const y=w?Math.sign(Math.sin((Math.floor(j/4)+.5)*tau*.25))*(w-bevel)+sa*bevel:sa*r;
      const scale=w&&i>0&&i<7?1-(1-edge[i])*.38:edge[i];
      pos.copy(a).addScaledVector(d,stations[i]).addScaledVector(u,x*scale).addScaledVector(v,y*scale);
      return [pos.x,pos.y,pos.z,c,stations[i]*(k===2?1:1.7),f*(k===2?1:Math.max(.38,26*r)),k,i===0||i===7?1:0];
    });
  }
  function mesh(parent,material,name){
    const obj=new T.Mesh(g.finish(),material);
    obj.name=name;parent.add(obj);return obj;
  }
  return {bar,mesh,patch:g.patch,oval:g.oval};
}

export function cables(root,material){
  const g=sculpt();
  g.patch(1,9,(u,v)=>[Math.cos(tau*v),u,Math.sin(tau*v),cord,u,v,2,0]);
  const m=new T.InstancedMesh(g.finish(),material,5);
  m.name='Running rigging';m.frustumCulled=false;root.add(m);
  const q=new T.Quaternion(),scale=V(),d=V(),up=V(0,1,0),matrix=new T.Matrix4();
  return (i,a,b,r)=>{
    d.subVectors(b,a);scale.set(r,d.length(),r);
    q.setFromUnitVectors(up,d.normalize());matrix.compose(a,q,scale);
    m.setMatrixAt(i,matrix);m.instanceMatrix.needsUpdate=true;
  };
}
