// The hollow is one part of Elderbloom. Give its outer buttresses a
// deeper fluted silhouette without moving the nectar or its inner wall.
import { Vector3 } from 'three';

const { cos,sin,atan2,hypot,min,max }=Math;
function fade(lo,hi,x) {
  const t=min(1,max(0,(x-lo)/(hi-lo)));
  return t*t*(3-2*t);
}

function contour(x,y,z,out) {
  const r=hypot(x/.078,z/.060);
  const outside=fade(.99,1.22,r)*fade(-.135,-.059,z);
  const a=atan2(x/.078,z/.060);
  const bend=a-.36*sin(17*y+a)-.12*sin(36*y-a);
  const ridge=.56*cos(7*bend)+.29*sin(11*bend+1.6)+.15*cos(17*bend);
  const under=fade(-.016,-.073,y);
  const flute=outside*(.003+.009*ridge+.004*under);
  const notch=.004*sin(5*a+.7)+.002*cos(9*a);
  return out.set(x+sin(a)*flute, y+outside*(notch-.011*under*(1.+.61*ridge)),z+cos(a)*flute);
}

// Transform the artist's smooth normals along with the relief, including
// at duplicated UV seam vertices. The root weld is outside the blend.
export function shapeHeartwood(position,normal,first,end,seat) {
  const p=new Vector3(), n=new Vector3(), u=new Vector3(), v=new Vector3();
  const [cx,cy,cz]=seat;
  for(let i=first;i<end;i++) {
    const x=position.getX(i)-cx, y=position.getY(i)-cy, z=position.getZ(i)-cz;
    if(z<=-.135) continue;
    contour(x,y,z,p);
    n.fromBufferAttribute(normal,i);
    if(Math.abs(n.y)<.9) u.set(0,1,0);
    else u.set(1,0,0);
    u.cross(n).normalize().multiplyScalar(.0001);
    v.crossVectors(n,u);
    contour(x+u.x,y+u.y,z+u.z,u).sub(p);
    contour(x+v.x,y+v.y,z+v.z,v).sub(p);
    n.crossVectors(u,v).normalize();
    position.setXYZ(i,p.x+cx,p.y+cy,p.z+cz);
    normal.setXYZ(i,n.x,n.y,n.z);
  }
}

// Continue the window's bark around the shoulders. Close to the cut,
// switch from long fibres to worn end grain and reflected potion light.
export const HEART_LIGHT=/* glsl */ `
  uniform sampler2D rootBark;
  vec3 heartLight(vec3 wood,vec3 h,vec3 dye,vec3 albedo) {
    vec2 q=h.xz/vec2(.078,.060);
    float r=length(q);
    float lift=h.y+.46*h.z+.052*h.x-.025;
    float side=h.x+.009*sin(29.*h.y+4.*q.x)+.009*sin(16.*h.y+3.*q.y);
    vec2 grainUV=vec2(side*4.1+h.z*1.45,(h.y-.41*h.z)*1.56);
    vec3 fibre=texture2D(rootBark,grainUV).rgb;
    float tooth=smoothstep(.006,.033,albedo.r);
    float curl=r+.058*fibre.r+.014*sin(79.*side);
    float lip=(1.-smoothstep(.027,.14,abs(curl-1.085)))
             *(1.-smoothstep(.009,.036,abs(lift)));
    float ring=.6+.25*sin(99.*curl)+.15*sin(202.*curl);
    float basin=1.-smoothstep(.935,1.11,r);
    float ridge=smoothstep(.12,.49,fibre.r);
    float moss=smoothstep(.38,.82,r-.56)*smoothstep(.62,1.,tooth)
              *smoothstep(.004,.036,h.y-.31*h.z)*(.32+.68*ridge);
    vec3 rough=wood*(.67+.69*ridge)+fibre*vec3(.136,.178,.21)*(.52+.48*tooth);
    rough=mix(rough,vec3(.082,.121,.024)*(.64+ridge),moss*.72);
    vec3 cut=vec3(.24,.105,.031)*(.55+.65*ring+.23*tooth);
    vec3 c=mix(rough*(1.-.51*basin),cut,(.5+.28*tooth)*lip);
    float bounce=(.69*basin+.61*lip)*(1.-smoothstep(.004,.074,abs(h.y)));
    c+=dye*bounce*(.42+.64*tooth);
    return mix(wood,c,smoothstep(-.103,-.054,h.z));
  }
`;
