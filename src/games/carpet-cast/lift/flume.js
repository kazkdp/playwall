import * as T from 'three';
import {vertexSpace,fragmentSpace} from '../portals.js';
import {sculpt,tau} from '../geometry.js';
import {track} from './layout.js';
import {stock,V,oak,heart,brass} from './workshop.js';

// Section centres coincide with the fish spline. The bed widens slightly
// at the lip to catch the stream falling off the bamboo.
export function flume(root,l,mat,shared){
  const g=stock(),p=V(),w=l.trough,floor=l.hole.y;
  for(const leg of l.legs){
    g.bar(leg.clone().setY(floor),leg,.019,oak,.022);
    g.bar(leg.clone().setY(floor),leg.clone().setY(floor+.035),.03,heart);
    g.bar(leg.clone().setY(floor+.029),leg.clone().setY(floor+.038),.031,brass);
    g.bar(leg.clone().setY(leg.y-.089),leg.clone().setY(leg.y-.038),.027,heart,.025);
  }
  const profile=[[-.012,-.045],[-.016,-.039],[-.016,.021],[-.012,.029],
    [-.006,.032],[.005,.032],[.011,.029],[.014,.023],[.014,-.039],[.009,-.045],[-.012,-.045]];
  const len=l.inlet.distanceTo(l.exit);
  for(const sign of [-1,1]){
    g.patch(32,10,(u,v)=>{
      const [x,y]=profile[Math.round(v*10)];
      track(p,l,u);
      return [p.x+sign*(w+x),p.y+y,p.z,oak,u*len*1.72,v];
    });
    for(let i=0;i<=Math.ceil(len/.19);i++){
      const u=.04+.86*i/Math.ceil(len/.19);
      track(p,l,u);
      g.oval(p.x+sign*(w+.014),p.y-.009,p.z,.004,.008,.008,brass,1);
    }
    track(p,l,0);
    g.bar(V(p.x+sign*w,p.y-.046,p.z),V(p.x+sign*w,p.y+.033,p.z),.017,heart,.018);
    g.oval(p.x+sign*w,p.y+.033,p.z,.012,.005,.012,brass,1);
  }
  g.patch(32,14,(u,v)=>{
    const a=tau*v;
    track(p,l,u);
    return [p.x+w*Math.cos(a),p.y-.022+.012*Math.sin(a),p.z,heart,u*len,v];
  });
  g.mesh(root,mat,'Oak return flume');
  const flow=sculpt();
  flow.patch(40,12,(u,v)=>{
    track(p,l,u);
    return [p.x+(v*2-1)*(w-.012),p.y,p.z,0xffffff,u*len,v];
  });
  const current=new T.Mesh(flow.finish(),new T.ShaderMaterial({
    side:T.DoubleSide,uniforms:shared,
    vertexShader:vertexSpace+`
      varying vec2 st;
      uniform float time;
      void main(){
        st=uv;vec3 p=position;
        p.y+=.003*sin(42.*uv.x-19.*time+uv.y*9.)+.01*pow(abs(2.*uv.y-1.),5.);
        projectPoint(p);
      }`,
    fragmentShader:fragmentSpace+`
      varying vec2 st;
      uniform sampler2D water,slopes;
      uniform float time;
      void main(){
        aperture(0.);
        vec2 uv=vec2(st.x-.59*time,st.y*.63);
        vec3 a=texture2D(water,uv*2.).rgb;
        vec3 b=texture2D(slopes,uv*1.26+a.gb*.16).rgb;
        float edge=abs(2.*st.y-1.);
        float foam=smoothstep(.67,1.06,edge+.41*a.r+.16*b.x);
        vec3 c=mix(vec3(.002,.23,.39),vec3(.07,.82,.82),b.z*.76+a.r*.4);
        c+=vec3(.83,.97,1.)*(foam+.66*smoothstep(.62,.94,b.x+.21*a.r));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }));
  current.name='Running tide';root.add(current);
}
