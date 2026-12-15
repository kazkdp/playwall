import {MathUtils,Vector3,IcosahedronGeometry} from 'three';
import {kit,group} from './art.js';

const ease=MathUtils.smoothstep;
const {sin,cos,PI}=Math;

// A round calf with a cream bib, moon spots and a hinged pair of flukes.
// The parent shares the same geometry and vertex colours.
function calf(root){
  const body=group(root),k=kit(body,true);
  body.name='Mooncalf';
  const blue=0x256498,aqua=0x36c7be,ivory=0xffedc1;
  function oval(batch,c,x,y,z,a,b,d,angle=0,n=0){
    batch.add(new IcosahedronGeometry(1,n).scale(a,b,d),c,x,y,z,angle);
  }
  oval(k,blue,.007,.044,0,.064,.042,.041,0,2);
  oval(k,ivory,.019,.03,0,.052,.031,.04,0,1);
  oval(k,aqua,-.042,.049,0,.038,.023,.022,-.2,1);
  for(const s of [-1,1]){
    oval(k,0x122335,.036,.048,.034*s,.008,.01,.007,0,1);
    oval(k,0xffffff,.04,.052,.04*s,.003,.003,.002);
    oval(k,0xff9073,.025,.038,.04*s,.009,.004,.003);
    oval(k,aqua,-.019,.025,.042*s,.027,.01,.014,.52,1);
    for(let i=0;i<4;i++)oval(k,0xffdb66,-.01+i*.01,.077+.004*sin(i*3),s*.021,.004,.004,.004);
  }
  k.finish(true);
  const tail=kit(body,true);
  for(const s of [-1,1])tail.add(new IcosahedronGeometry(1,1).scale(.027,.007,.014),
    aqua,-.012,.002,s*.018,0,0,s*.58);
  const fluke=tail.finish(true);
  fluke.position.set(-.068,.054,0);
  return body;
}

export function skyFamily({root,note,fly,car}){
  const item=calf(root),mother=item.clone();
  mother.name='Moon whale';
  root.add(mother);
  const target=new Vector3(),home=new Vector3(),launch=new Vector3();
  let call;
  function song(high){
    note(high?784:294,high?1175:440,.73);
    note(high?1175:440,high?880:330,.64,.54);
  }
  function swim(body,t,glow){
    body.children[1].rotation.z=.55*sin(6*t);
    const p=body.position,r=body.scale.x;
    for(let i=0;i<5;i++){
      const u=(i/5+t*.64)%1;
      glow(p.x+r*(.01+.036*u*sin(5*i)),p.y+r*(.075+.066*u),p.z,.012*r*sin(PI*u));
    }
  }
  return {
    item,
    setup(site){
      target.copy(site.deck);
      target.y+=.037;
      item.rotation.set(0,0,0);
      mother.visible=call=false;
      return target;
    },
    arrive(){song(true)},
    wait(t,mode,glow){
      if(mode==='arrive'||mode==='invite'){
        fly(item,target,t/3,-1);
        item.position.y+=.016*sin(t*4);
      }
      item.rotation.z=.16*cos(t*4);
      item.rotation.y=-.48+.32*sin(t*2);
      swim(item,t,glow);
    },
    resolve(hit){
      song(hit);
    },
    send(t,hit,seat,from,glow){
      const u=ease(t,0,hit?.77:3.4);
      if(hit){
        item.position.lerpVectors(from,seat,u);
        item.position.y+=.13*sin(PI*u);
        item.scale.setScalar(1-(car.userData.roof?.66:.21)*u);
      }else{
        fly(item,from,1-u);
        item.position.x+=.091*sin(PI*2*u);
      }
      item.rotation.z=.53*sin(PI*2*u);
      swim(item,t,glow);
      return u===1;
    },
    ride(seat,car,t,glow){
      item.position.copy(seat);
      item.position.y+=(car.userData.roof?.004:.013)*Math.abs(sin(4*t));
      item.rotation.z=.14*sin(4*t);
      launch.copy(item.position);
      swim(item,t,glow);
    },
    payoff(t,seat,wharf,glow){
      // The distant answer grows nearer. They touch noses, wheel around
      // together, then follow the same current beyond the back of the set.
      if(!call){call=true;song(false)}
      const meet=ease(t,0,2.63),leave=ease(t,3.48,7.4);
      home.copy(wharf);
      home.y+=.40+.036*sin(4*t)+.64*leave;
      home.z-=.24+5.8*leave;
      home.x+=.08-2.4*leave;
      const fade=1-ease(leave,.77,1);
      mother.visible=true;
      mother.position.copy(home);
      mother.position.x+=.233+2.55*(1-meet);
      mother.position.z-=4.7*(1-meet);
      mother.rotation.y=PI-.59*(1-meet)-.83*leave;
      mother.rotation.z=-.09*cos(t*3);
      mother.scale.setScalar(2.5*ease(t,0,.84)*fade);
      item.position.lerpVectors(launch,home,meet);
      item.position.y+=.055*meet+.2*sin(PI*meet)+.18*leave;
      item.position.z+=.29*leave;
      item.rotation.y=-.48+.48*meet+2.31*ease(t,3.16,4.9);
      item.rotation.z=.23*sin(4*t);
      item.scale.setScalar(MathUtils.lerp(car.userData.roof?.34:.79,1,meet)*fade);
      swim(item,t,glow);swim(mother,t*.62,glow);
      const echo=ease(t,2.34,3.79);
      if(echo>0&&echo<1)for(let i=0;i<14;i++){
        const a=i*PI/7;
        glow(home.x+.07+.26*echo*cos(a),home.y+.1+.22*echo*sin(a),home.z,.028*sin(PI*echo));
      }
      return leave===1;
    }
  };
}
