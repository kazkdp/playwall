import {
  BoxGeometry, BufferGeometry, Color, CylinderGeometry, Float32BufferAttribute,
  Mesh, MeshStandardMaterial, SphereGeometry, TorusGeometry,
} from 'three';

export const INK = 0x241d42, IVORY = 0xfff2cc, BRASS = 0xffb630;
export const PAINT = [0xfa233b,0x964dfc,0xffbf19,0x45d878];
export const CHEEKS = [0xff8277,0xd29aff,0xffe277,0x93ef9c];

// Bake a group of rigid pieces once. Keep indices and shade the undersides in the paint.
export function carving() {
  const positions = [], normals = [], colors = [], indices = [], rgb = new Color();
  function add(g,c,x,y,z,rx=0,ry=0,rz=0) {
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z);
    const p = g.attributes.position, n = g.attributes.normal, base = positions.length/3;
    rgb.setHex(c);
    for (let i=0; i<p.count; i++) {
      const a = p.getX(i), b = p.getY(i), d = p.getZ(i);
      const grain = Math.sin(b*720+3*Math.sin(28*a+17*d));
      const k = .92+.1*n.getY(i)+.028*grain;
      positions.push(a,b,d);
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(rgb.r*k,rgb.g*k,rgb.b*k);
    }
    const ix = g.index;
    for (let i=0; i<(ix?.count ?? p.count); i++) indices.push(base+(ix ? ix.getX(i) : i));
    g.dispose();
  }
  return {
    add,
    ball(c,x,y,z,w,h=w,d=w,rz=0) {
      const fine = Math.max(w,h,d)>.025;
      add(new SphereGeometry(1,fine ? 14 : 8,fine ? 9 : 5).scale(w,h,d),c,x,y,z,0,0,rz);
    },
    box(c,x,y,z,w,h,d,rx=0,ry=0,rz=0) {
      add(new BoxGeometry(w,h,d),c,x,y,z,rx,ry,rz);
    },
    drum(c,x,y,z,r,h,bottom=r,n=32,rx=0) {
      add(new CylinderGeometry(r,bottom,h,n),c,x,y,z,rx);
    },
    ring(c,x,y,z,r,thickness,n=48) {
      add(new TorusGeometry(r,thickness,7,n),c,x,y,z,Math.PI/2);
    },
    mesh(parent, material = new MeshStandardMaterial({ vertexColors: true, roughness: .93 })) {
      const geometry = new BufferGeometry();
      geometry.setAttribute('position',new Float32BufferAttribute(positions,3));
      geometry.setAttribute('normal',new Float32BufferAttribute(normals,3));
      geometry.setAttribute('color',new Float32BufferAttribute(colors,3));
      geometry.setIndex(indices);
      const m = new Mesh(geometry,material);
      parent.add(m);
      return m;
    },
  };
}
