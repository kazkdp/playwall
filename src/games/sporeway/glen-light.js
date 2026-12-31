import { DoubleSide,InstancedMesh,Object3D,ShaderMaterial } from 'three';
import { Clay,paint,TAU } from './craft.js';
import { ease,clamp } from './layout.js';

// Sun through a loose canopy. Use the same footprint on the boards,
// the moss and the narrow strip of real floor just beyond the moss.
export const dapple=`
  float sunlight(vec2 p,float t,float gust){
    vec2 q=p*vec2(16.,21.)+vec2(t*.24+.56*gust,.51*sin(t*.75+p.y));
    float light=sin(q.x+1.2*sin(q.y*.67))+cos(q.y+.73*sin(q.x*1.7));
    light+=.51*cos(q.x*2.7+q.y*1.86)+.24*sin(q.y*4.-q.x*2.);
    return smoothstep(.42,1.85,light);
  }`;

// Only the irregular contact strip is translucent. Follow the sampled
// moss contour, including the clear pocket at the pickup end of the log.
export function threshold(verge,l,hill,u){
  const g=new Clay(),span=Math.min(.24,l.depth*.19);
  g.grid(hill.columns,1,(v,t)=>{
    const x=l.radius*(v*2-1),z=hill.border(x);
    g.tag=z;
    g.vertex(x,hill.floor+.0007,t?0:z+span,0xffffff);
  },false);
  // Reuse the contact draw for the outlying floor patches. Encode a
  // local radial coordinate in colour only for these small quads.
  g.tag=-1;
  for(const {x,z,w,d} of hill.islands)g.grid(1,1,(u,v)=>{
    const a=2*u-1,b=2*v-1;
    g.vertex(x+1.53*w*a,hill.floor+.0006,z+1.53*d*b,0xffffff);
    g.colors[g.colors.length-3]=a;
    g.colors[g.colors.length-2]=b;
  },false);
  const mat=new ShaderMaterial({
    vertexColors:true,
    side:DoubleSide,transparent:true,depthWrite:false,
    uniforms:{...u,reach:{value:span}},
    vertexShader:`
      attribute float part;
      varying vec3 footprint;
      void main(){
        footprint=vec3(part<0.?color.xy:position.xz,part);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      uniform float clock,wind,night,veil,reach;
      uniform vec3 leaf,nod;
      varying vec3 footprint;
      ${dapple}
      void main(){
        vec2 p=footprint.xy;
        if(footprint.z<0.){
          float a=.47*(1.-smoothstep(.17,1.,dot(p,p)))*(1.-veil);
          gl_FragColor=vec4(.016,.011,.006,a);
          return;
        }
        float d=p.y-footprint.z;
        float fade=(1.-smoothstep(.47,1.,d/reach))*(1.-veil);
        fade*=smoothstep(0.,.024,p.y)*(1.-smoothstep(${(.78*l.radius).toFixed(5)},${l.radius.toFixed(5)},abs(p.x)));
        float base=.46*(1.-smoothstep(-.006,.055,d));
        vec2 q=(p-leaf.xz-nod.xz)*vec2(6.,9.);
        float shadow=.2*(1.-smoothstep(.13,1.,dot(q,q)));
        float sun=sunlight(p,clock,wind)*.145*(1.-night)*smoothstep(.015,.089,d);
        float a=base+shadow+sun;
        vec3 c=mix(vec3(.016,.011,.006),vec3(1.,.72,.187),sun/max(a,.001));
        gl_FragColor=vec4(c,a*fade);
        #include <colorspace_fragment>
      }`
  });
  g.mesh(verge,mat).name='Moss contact';
}

// A gentle eddy lifts a few petals from the upstream flower. The two
// draws use the same poses and clip at Z=0, just like the dock. This
// lets a petal pass through the opening without punching through its rim.
export function petals(stage,interior,l,flower,u,test){
  const g=new Clay(),total=4;
  g.grid(4,8,(v,t)=>{
    const s=v*2-1,k=Math.sin(t*Math.PI)**.59;
    g.vertex(.011*s*k,.002*(s*s+k)-.001,.052*(t-.5),0xfff4ce,.7+.43*t);
  },false);
  const geo=g.geometry();
  function layer(parent,inside){
    const material=paint(u,'','local=(instanceMatrix*vec4(p,1.)).xyz;',
      `if(local.z${inside?'>=':'<'}0.)discard;
       c=mix(c,pigment,.46);
       c=mix(c,vec3(1.,.53,.14),harvest*.69);`,inside?test:{});
    const mesh=new InstancedMesh(geo,material,total);
    mesh.name=inside?'Daisy breeze':'Room petals';
    mesh.frustumCulled=false;
    parent.add(mesh);
    return mesh;
  }
  const bank=layer(interior,true),room=layer(stage,false);
  const pose=new Object3D(),p=pose.position;
  return (s,active,quality,mist)=>{
    bank.count=room.count=0;
    const t=s.world.time;
    if(active && quality>.51)for(let i=0;i<total;i++){
      const age=t-7.64-i*.58;
      if(age<0)continue;
      const lap=Math.floor(age/18),seed=i*2.4+lap*1.77;
      const life=age%18,flight=4.1+i*.617;
      if(life>flight+4.8)continue;
      const q=clamp(life/flight,0,1),drift=ease(q),rise=Math.sin(q*Math.PI);
      const eddy=rise*Math.sin(seed+q*TAU*1.6);
      const x=-l.sign*(l.radius*.61+.136*Math.cos(seed));
      const z=l.depth*(.34+.37*((i*3)%4)/3);
      p.x=flower.x+(x-flower.x)*drift+.123*eddy;
      p.z=flower.z+(z-flower.z)*drift+.045*rise*Math.cos(q*14+seed);
      p.y=flower.y+(l.floor+.002-flower.y)*drift+rise*(.39+.061*i+.055*eddy);
      const size=(.66+.09*i)*ease(life/.44)*ease((flight+4.8-life)*1.38)
        *ease((p.distanceTo(s.eye)-.31)/.19)*(1-mist);
      if(size<.004)continue;
      pose.rotation.set((.41+.81*Math.sin(q*23+seed))*rise,seed+q*TAU,
        rise*Math.cos(q*15+seed),'YXZ');
      pose.scale.setScalar(size);
      pose.updateMatrix();
      if(p.z<.03)bank.setMatrixAt(bank.count++,pose.matrix);
      if(p.z>-.03)room.setMatrixAt(room.count++,pose.matrix);
    }
    bank.visible=bank.count>0;room.visible=room.count>0;
    if(bank.visible)bank.instanceMatrix.needsUpdate=true;
    if(room.visible)room.instanceMatrix.needsUpdate=true;
  };
}
