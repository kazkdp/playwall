import * as T from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { wet } from './optics.js';
import { capacities } from './debris.js';

// Inside the marble a twisted ribbon shows its spin. The narrower stripe is
// seen through the far side, with a bright caustic under the equator.
const sphere=`
  if(data.x<.5){
    float twist=p.y*2.3+p.z*.47;
    float band=p.x*cos(twist)+p.z*sin(twist);
    float inner=1.-smoothstep(.27,.36,abs(band));
    float seam=1.-smoothstep(.026,.086,abs(band+.19));
    float shine=pow(max(0.,-N.y),4.);
    vec3 core=mix(tint*.53,tint*1.46,inner)+vec3(.8,.91,1.)*seam*.67;
    c=core*(.71+.29*light)+vec3(.21,.49,.81)*fres+gloss*1.15;
    c+=shine*(.76*tint+.27)+.14*pow(max(0.,dot(N,V)),7.);
    c*=1.-.42*smoothstep(.49,.95,fres);
  } else {
    float wave=abs(p.y+.165*sin(p.x*5.+p.z*4.));
    float ink=1.-smoothstep(.125,.154,wave);
    ink+=1.-smoothstep(.022,.039,abs(wave-.24));
    c=mix(tint,vec3(1.,.94,.71),ink)*(.63+.39*light)+gloss*.42;
  }
`;
// Select one local face, then combine the centre, diagonal and side pairs.
// Opposite faces add to seven.
const dice=`
  vec3 a=abs(p);
  float face; vec2 st;
  if(a.y>a.x && a.y>a.z){ face=p.y>0.?1.:6.; st=p.xz; }
  else if(a.x>a.z){ face=p.x>0.?2.:5.; st=p.yz; }
  else {face=p.z>0.?3.:4.; st=p.xy;}
  float d=mod(face,2.)>.5 ? length(st):2.;
  if(face>=2.) d=min(d,length(abs(st)-vec2(.49))+step(.0,st.x*st.y)*step(face,3.));
  if(face>5.) d=min(d,length(vec2(abs(st.x)-.49,st.y)));
  float pip=1.-smoothstep(.135,.192,d);
  c=mix(tint,vec3(1.,.98,.85),pip)*(.7+.37*light)+gloss*.39;
`;

export function cargoView(part,inside) {
  const n=capacities.cargo+36*9;
  const balls=part('Cat eyes and bouncers',new T.SphereGeometry(1,18,12),wet(`
    vec3 vert=normalize(vec3(instanceMatrix[0].y,instanceMatrix[1].y,instanceMatrix[2].y));
    p=p*(1.+.47*params.y)-1.47*params.y*dot(vert,p)*vert;
  `,sphere,1,inside),n);
  const cubes=part('Tumbling dice',new RoundedBoxGeometry(2,2,2,1,.19),wet('',dice,1,inside),n);
  const centre=new T.Vector3();
  function put(type,p,q,r,color,compression=0) {
    if(type==='die') cubes.put(p,q,r,r,r,color);
    else {
      centre.copy(p); centre.y-=r*compression;
      balls.put(centre,q,r,r,r,color,type==='ball'?1:0,compression);
    }
  }
  return put;
}
