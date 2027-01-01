import { Group, Mesh, MeshBasicMaterial, SphereGeometry, TorusGeometry,
  ShaderMaterial, AdditiveBlending } from 'three';

export function createCharge(parent) {
  const root=new Group();
  parent.add(root);
  const ball=new Mesh(new SphereGeometry(1,20,14), new MeshBasicMaterial({color:0xedffff,toneMapped:false}));
  const aura=new Mesh(new SphereGeometry(2.1,20,14),new ShaderMaterial({
    transparent:true, depthWrite:false, blending:AdditiveBlending,
    vertexShader:`varying float facing;
      void main(){
        vec4 p=modelViewMatrix*vec4(position,1.);
        facing=dot(normalize(normalMatrix*normal),normalize(-p.xyz));
        gl_Position=projectionMatrix*p;
      }`,
    fragmentShader:`varying float facing;
      void main(){gl_FragColor=vec4(.06,.68,1.,pow(max(facing,0.),5.));}`
  }));
  const rings=[0,1,2].map(i=>new Mesh(new TorusGeometry(1.35,.036,5,36,4.8),
    new MeshBasicMaterial({color:i===1?0xeaffff:0x54dfff,toneMapped:false})));
  root.add(ball,aura,...rings);
  root.visible=false;
  return {
    show(p,t,power){
      root.visible=power>0;
      if(!root.visible) return;
      root.position.set(p.lastX+.085*p.lastNx,p.lastY+.085*p.lastNy,p.lastZ+.085*p.lastNz);
      root.scale.setScalar((.013+.053*power)*(1+.04*Math.sin(t*23)));
      rings.forEach((ring,i)=>ring.rotation.set(i*1.13+t*2,i*2.1+t,t*(4+power*6)+i));
    },
    dispose(){
      root.removeFromParent();
      for(const m of root.children){m.geometry.dispose();m.material.dispose();}
    }
  };
}
