// Quiet visitors share a single batch. A wren can cross into the room.
// The little mushroom picker always stays on the path behind the glass.
import {
  Color, DynamicDrawUsage, IcosahedronGeometry, InstancedMesh, Object3D, ShaderMaterial, Vector3,
} from '@iwsdk/core';
import { clearView, sway } from './vines.js';
import { smooth } from './valley-layout.js';

const {sin,cos,PI,min,max,abs}=Math;
export function createVisitors(room,paths,magic,fit,space) {
  const mat=new ShaderMaterial({
    uniforms:magic,
    vertexShader:`
      varying vec3 p,eye,c;
      void main() {
        p=(instanceMatrix*vec4(position,1.)).xyz;
        eye=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;
        vec3 n=normalize(mat3(instanceMatrix)*(normal/vec3(
          dot(instanceMatrix[0].xyz,instanceMatrix[0].xyz),
          dot(instanceMatrix[1].xyz,instanceMatrix[1].xyz),
          dot(instanceMatrix[2].xyz,instanceMatrix[2].xyz))));
        float sun=.57+.68*max(0.,dot(n,vec3(-.47,.81,.35)));
        c=mix(instanceColor*sun,vec3(.53,.65,.66),.12*smoothstep(.55,3.36,-p.z));
        gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);
      }`,
    fragmentShader:`
      uniform vec2 wallSize;
      varying vec3 p,eye,c;
      void main(){
        if(p.z<0.) {
          vec2 hit=mix(eye.xy,p.xy,eye.z/max(.001,eye.z-p.z));
          if(eye.z<=0. || any(greaterThan(abs(hit),wallSize*.5))) discard;
        }
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`,
  });
  const mesh=new InstancedMesh(new IcosahedronGeometry(1,1),mat,40);
  mesh.name='Wren and mushroom picker';
  mesh.frustumCulled=false;
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  room.add(mesh);
  const pose=new Object3D(), base=new Object3D(), paint=new Color(), p=new Vector3();
  function part(hex,x,y,z,sx,sy,sz,roll=0,pitch=0) {
    pose.position.set(x,y,z);
    pose.scale.set(sx,sy,sz);
    pose.rotation.set(pitch,0,roll);
    pose.updateMatrix();
    const n=mesh.count++;
    mesh.setMatrixAt(n,pose.matrix.premultiply(base.matrix));
    mesh.setColorAt(n,paint.setHex(hex));
  }
  const perch=new Vector3();
  function wren(t) {
    const time=t%24;
    if(time>10 || magic.growth.value<.63) return;
    const branch=paths[Math.floor(t/24)%2], side=branch.side;
    const land=smooth(0,2.45,time)*(1-smooth(7.6,10,time));
    const fly=1-land;
    branch.crown.getPointAt(.68,p);
    sway(p,t,.68,magic);
    p.x+=side*fly*(.09+.039*sin(t*3));
    p.y+=.009+.19*fly+.041*fly*sin(5*t)+.023*max(0,sin((time-4.4)*10))*Number(time>4.4&&time<4.71);
    p.z+=.34*fly;
    if(space?.scanned) p.x=max(space.x0+.10,min(space.x1-.10,p.x));
    const k=smooth(ceiling,ceiling-.08,p.y)*clearView(p,magic)*smooth(0,.55,time)*smooth(10,9.5,time)*smooth(.63,.73,magic.growth.value);
    if(k<.02 || p.y>ceiling) return;
    base.position.copy(p);
    base.rotation.set(0,-side*(time>7.6 ? -1.09 : .91),0);
    base.scale.setScalar(k);
    base.updateMatrix();
    const nod=.005*sin(t*5)+.007*cos(t*2);
    part(0x245990,0,.035,0,.032,.032,.046,.05,-.22);
    part(0xffbd54,0,.031,.019,.028,.025,.029);
    part(0x197699,0,.063+nod,.025,.026,.026,.026);
    part(0xf3ad39,0,.060+nod,.054,.008,.005,.014);
    part(0x1f416e,0,.038,-.055,.012,.007,.039,0,.38);
    for(const s of [-1,1]) {
      part(0xd89756,s*.012,.003,.004,.004,.010,.006);
      part(0xffefc3,s*.016,.062+nod,.037,.011,.011,.010);
      part(0x201422,s*.019,.065+nod,.044,.005,.005,.005);
      const beat=fly*sin(t*37);
      part(0x258ec0,s*(.029+.022*fly),.037+beat*.018,-.009,.009+.032*fly,.021,.037,s*beat, .25);
      part(0x65e4cf,s*.034,.031,-.019,.006,.009,.022,0,.46);
    }
    if (time>3 && time<7 && k>.6) return perch.copy(p);
  }
  const ceiling=(space?.ceilY ?? 1.2)-.109;
  function picker(t) {
    const time=(t+7)%38;
    if(time>17) return;
    const l=fit.source, u=smooth(0,6,time)*(1-smooth(10,17,time));
    const d=l.depth-.19-u*.84;
    const x=l.path(d);
    const k=min(l.scale*fit.sy,l.scale*fit.houseY)*smooth(0,1,time)*smooth(17,16,time);
    if(k<.01) return;
    const step=sin(u*PI*11);
    base.position.set(fit.xAt(x,d),fit.yAt(l.ground(x,d)+.012)+.009*k*abs(step),-d);
    base.scale.setScalar(k);
    base.rotation.set(0,-.44-.34*sin(time*1.8)+PI*smooth(8.7,10,time),.052*step);
    base.updateMatrix();
    part(0x167b70,0,.096,0,.065,.078,.053);
    part(0xffc17d,0,.187,.013,.058,.055,.057);
    part(0xaa2330,0,.221,0,.103,.022,.096);
    part(0xeb4827,0,.239,0,.086,.049,.080);
    part(0xffedaf,0,.279,.029,.017,.009,.015);
    for(const s of [-1,1]) {
      part(0xffedaf,.047*s,.254,.058,.014,.011,.013);
      part(0x24162a,.022*s,.188,.065,.006,.009,.006);
      part(0x492528,.025*s,.018+.012*max(0,s*step),s*.034*step,.024,.018,.028);
      const wave=s>0 && time>6 && time<8.6;
      part(0xf4bc7a,s*.070,wave ? .16+.019*sin(9*t) : .1,.015-s*.021*step,.017,.026,.018);
    }
    part(0x8f5028,-.083,.064,.034,.029,.039,.027);
    part(0xffda63,-.083,.065,.054,.023,.025,.017);
  }
  function update(t) {
    mesh.count=0;
    const singing=wren(t);
    picker(t);
    mesh.visible=mesh.count>0;
    if(mesh.visible) mesh.instanceMatrix.needsUpdate=mesh.instanceColor.needsUpdate=true;
    return singing;
  }
  update(0);
  return {update,dispose(){ mesh.dispose(); }};
}
