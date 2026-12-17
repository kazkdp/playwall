// At assembly time only. Rasterise the front of the actual fitted assets
// into a small metric height field. This seats the understory in solid
// surfaces and shades contacts without a shadow map or render target.
import { Uint8BufferAttribute } from 'three';

const {floor,ceil,min,max,round,abs}=Math;

export function reliefField(w,h,space,stone,xyz,contact,tint) {
  const bottom=-h/2;
  const ppm=144, cols=ceil((w+.52)*ppm), rows=ceil((h*.5+.45-bottom)*ppm);
  const field=new Float32Array(cols*rows).fill(-1);
  const ledge=field.slice(), bark=field.slice();
  const offset=cols*.5;

  function stamp(p,ix,layer) {
    for(let i=0;i<ix.length;i+=3) {
      const a=ix[i]*3,b=ix[i+1]*3,c=ix[i+2]*3;
      const z=p[a+2], dz=p[b+2]-z,ez=p[c+2]-z;
      if(z<-.14 && z+dz<-.14 && z+ez<-.14) continue;
      const x=p[a]*ppm+offset,y=(p[a+1]-bottom)*ppm;
      const dx=(p[b]-p[a])*ppm,dy=(p[b+1]-p[a+1])*ppm;
      const ex=(p[c]-p[a])*ppm,ey=(p[c+1]-p[a+1])*ppm;
      const det=dx*ey-ex*dy;
      if(abs(det)<1e-5) continue;
      const left=max(0,ceil(x+min(0,dx,ex))),right=min(cols-1,floor(x+max(0,dx,ex)));
      const low=max(0,ceil(y+min(0,dy,ey))),high=min(rows-1,floor(y+max(0,dy,ey)));
      for(let j=low;j<=high;j++) for(let k=left;k<=right;k++) {
        const u=((k-x)*ey-(j-y)*ex)/det,v=((j-y)*dx-(k-x)*dy)/det;
        if(u<0 || v<0 || u+v>1) continue;
        const id=j*cols+k;
        layer[id]=max(layer[id],z+u*dz+v*ez);
        field[id]=max(field[id],layer[id]);
      }
    }
  }
  const rock=stone.attributes.position.array;
  stamp(rock,stone.index.array,ledge);
  stamp(xyz,contact,bark);
  function sample(x,y,layer=field) {
    const col=round(x*ppm+offset);
    if(col<0 || col>=cols) return -1;
    return layer[round((y-bottom)*ppm)*cols+col]??-1;
  }
  // The upper hemisphere is the dominant source. Weight the near
  // horizon more than the broad penumbra of an overhanging bough.
  function shadow(x,y,z) {
    if(z<-.15) return 1;
    let blocked=0;
    for(const step of [.021,.068]) {
      const limit=step*1.28;
      blocked+=min(1,max(0,(sample(x,y+step)-z)/limit));
      blocked+=min(1,max(0,(sample(x-step,y+.48*step)-z)/limit));
      blocked+=min(1,max(0,(sample(x+step,y+.48*step)-z)/limit));
    }
    return 1-.098*blocked;
  }
  sample.ledge=(x,y)=>sample(x,y,ledge);
  sample.bark=(x,y)=>sample(x,y,bark);
  // The two atlases know their own cavities. Bake the missing shade
  // between separate fitted surfaces into one byte per vertex. The
  // field is temporary and never travels to the headset GPU.
  if(!tint) {
    sample.contacts=(plants,faces,...surfaces)=>{
      stamp(plants,faces,field);
      for(const geo of surfaces) {
        const p=geo.attributes.position.array;
        const light=new Uint8Array(p.length/3);
        for(let i=0;i<p.length;i+=3) {
          const v=shadow(p[i],p[i+1],p[i+2]);
          light[i/3]=round(255*v);
        }
        geo.setAttribute('exposure',new Uint8BufferAttribute(light,1,true));
      }
    };
    return sample;
  }
  const mineral=stone.attributes.stone.array;
  for(let i=0;i<rock.length;i+=3) mineral[i/3*2]*=shadow(rock[i],rock[i+1],rock[i+2]);
  for(let i=0;i<xyz.length;i+=3) {
    const ao=shadow(xyz[i],xyz[i+1],xyz[i+2]);
    tint[i]*=ao; tint[i+1]*=ao; tint[i+2]*=ao;
  }
  return sample;
}
