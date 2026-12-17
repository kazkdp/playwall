// Two rooted, woody boughs. The moving sap is shaded into their skin.
// Each one is already carrying its lantern before the first dose. The
// young paired leaves open behind the advancing coloured seam.
import { BufferGeometry, DoubleSide, Float32BufferAttribute, Mesh, ShaderMaterial, Vector3 } from 'three';
import { STEM_REACH } from './room-garden.js';
import { BARK_MOTION } from './tree/pulse.js';
import { LAMINA } from './leaf-collection.js';
import { bladePoint } from './tree/shape.js';
import { SUN_DIRECTION } from './lighting.js';

const { sin, cos, PI }=Math;
const rings=48, sides=12;

function boughGeometry(paths) {
  const positions=[], joints=[], coords=[], index=[], roots=[];
  const p=new Vector3(), local=new Vector3();
  const tips=paths.flatMap(({shoots})=>shoots.filter(s=>s.route).map(s=>s.path.getPointAt(1)));
  function grid(cols,rows,sample) {
    const offset=positions.length/3;
    for(let i=0;i<=rows;i++) for(let j=0;j<=cols;j++) {
      sample(i,j/cols,i/rows);
      if(i===rows || j===cols) continue;
      const a=offset+i*(cols+1)+j, b=a+cols+1;
      index.push(a,a+1,b,b,a+1,b+1);
    }
  }
  for(const {side,bough} of paths) {
    const {normal,flow}=bough, k=Number(side>0);
    const scale=bough.place.scale;
    const frames=bough.computeFrenetFrames(rings,false);
    function add(centre,point,t,u,v) {
      positions.push(point.x,point.y,point.z);
      joints.push(centre.x,centre.y,centre.z);
      coords.push(k,t,u,v);
      roots.push(normal.x,normal.y,normal.z,flow);
    }
    const centre=new Vector3();
    grid(sides,rings,(i,u,t)=>{
      if(!u) {
        bough.getPointAt(t,centre);
        // Bury the first ring under the bark, even on a grazing slope.
        centre.addScaledVector(normal,-.027*scale*(1-Math.min(1,12*t))**2);
      }
      const a=2*PI*u+1.9*t;
      const collar=.014*(1-Math.min(1,6*t))**2;
      const size=scale*(.0055+.0095*(1-t)+collar);
      const r=size*(1+.09*sin(3*a+9*t)+.13*cos(33*t)**8);
      p.copy(centre).addScaledVector(frames.normals[i],r*cos(a))
        .addScaledVector(frames.binormals[i],r*sin(a));
      add(centre,p,t,u,-1);
    });
    // Use exact stem rings. Leave the inner edge facing the seed bare.
    for(const row of [16,32]) for(const sign of [-1,1]) {
      const t=row/rings;
      if(bough.getLength()<.29 && row===16) continue;
      bough.getPointAt(t,centre);
      const bound=side<0 ? bough.place.left : bough.place.right;
      // Reserve the whole pendant as it sags and comes forward to be
      // picked. A compact scan can fold the tip back towards this node.
      let room=bound-Math.abs(centre.x)-.015;
      for(const tip of tips) {
        const z=Math.max(0,tip.z-centre.z,centre.z-tip.z-STEM_REACH);
        const y=Math.max(0,centre.y-tip.y+.095,tip.y-.121-centre.y);
        room=Math.min(room,Math.hypot(centre.x-tip.x,y,z)-.065);
      }
      const size=Math.min(.83*scale,room/.104);
      if(size<.24) continue;
      grid(6,10,(_,u,v)=>{
        bladePoint(sign,u*2-1,v,local);
        const tilt=side*(row===16 ? -.41 : .29);
        p.set(local.x*cos(tilt)-local.y*sin(tilt),local.y*cos(tilt)+local.x*sin(tilt),local.z+.031*v);
        p.multiplyScalar(size).add(centre);
        add(centre,p,t,u,v);
      });
    }
  }
  const geo=new BufferGeometry();
  for(const [key,values,size] of [['position',positions,3],['joint',joints,3],['along',coords,4],['root',roots,4]]) {
    geo.setAttribute(key,new Float32BufferAttribute(values,size));
  }
  geo.setIndex(index);
  geo.computeVertexNormals();
  geo.computeBoundingSphere();
  geo.boundingSphere.radius+=.04;
  return geo;
}

export function createBoughs(parent,magic,paths,mesh) {
  function fit(surface) {
    for(const {bough} of paths) bough.fit(surface);
    return boughGeometry(paths);
  }
  const material=new ShaderMaterial({
    uniforms:{
      tissue:magic.tissue,tissueReady:magic.tissueReady,
      time:magic.time,bursts:magic.bursts,sap:magic.boughSap,
      growth:magic.boughGrowth,treeScale:{value:paths[0].bough.place.scale},
    },
    side:DoubleSide,
    vertexShader:/* glsl */`
      uniform float time,treeScale;
      uniform vec2 growth;
      uniform vec4 bursts[3],sap[2];
      attribute vec3 joint;
      attribute vec4 along,root;
      varying vec3 N,dye;
      varying vec4 st;
      ${BARK_MOTION}
      void main(){
        int side=int(along.x);
        float t=along.y;
        bool blade=along.w>=0.;
        float delay=blade?.023+.11*along.w:0.;
        float age=growth[side]-t-delay;
        float open=smoothstep(0.,.18,age);
        vec3 p=position-joint;
        if(blade) {
          p.x*=.18+.82*open;
          p.z+=.023*along.w*(1.-open)+.002*sin(2.*time+joint.x*8.)*along.w;
          p*=open;
        } else p*=1.+.16*open;
        p+=joint+root.xyz*barkMotion(root.w)*treeScale*(1.-smoothstep(0.,.19,t));
        vec4 wave=sap[side];
        st=vec4(t,along.zw,wave.w-t-delay);
        dye=wave.rgb;
        N=normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:/* glsl */`
      ${LAMINA}
      varying vec3 N,dye;
      varying vec4 st;
      void main(){
        float t=st.x,x=st.y,v=st.z,d=st.w;
        float sun=dot(normalize(N),${SUN_DIRECTION});
        vec3 c;
        float vein;
        if(v<0.) {
          float fibre=.5+.5*cos(x*37.699+t*7.+sin(11.*t));
          vein=pow(fibre,6.);
          c=mix(vec3(.138,.052,.019),vec3(.096,.17,.024),smoothstep(.19,.96,t));
          c*=.38+.93*max(0.,sun)+.24*fibre+.11*sin(x*81.6814+11.*t);
        } else {
          float w=abs(2.*x-1.);
          vec3 leaf=lamina(vec2(2.*x-1.,v),3.);
          vein=leaf.g;
          c=mix(vec3(.027,.112,.026),vec3(.23,.41,.048),v)*(.63+.59*abs(sun));
          c*=.44+1.12*leaf.r;
          c+=vec3(.46,.53,.095)*(.46*vein+.12*w*w);
        }
        float pulse=exp(-d*d*69.);
        float tail=smoothstep(-.015,.024,d)*(1.-smoothstep(.1,.68,d));
        c+=dye*((.39+1.49*vein)*pulse+.41*vein*tail);
        c+=vec3(1.,.84,.57)*.28*pulse*vein;
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const wood=new Mesh(fit(mesh),material);
  wood.name='Heartwood boughs';
  parent.add(wood);
  return {fit(surface) {
    const next=fit(surface);
    wood.geometry.dispose();
    wood.geometry=next;
  }};
}
