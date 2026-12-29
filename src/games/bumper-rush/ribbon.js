import {
  BufferGeometry, CanvasTexture, Float32BufferAttribute, Mesh, MeshBasicMaterial,
  LinearMipmapLinearFilter, RepeatWrapping, SRGBColorSpace,
} from 'three';

// Metres of track per turn of the painted belt. Both shoulders and the
// rounded rubber rails are part of the same sheet, with one depth per pixel.
export const PERIOD=3.2, RAIL=.355, FAR=5.64;
const SEGMENTS=144;
const rim=[
  // distance from centre, height, distance across the artwork in pixels
  [.320,0,320],[.349,0,349],[RAIL,.004,355],[.359,.018,369],
  [.356,.028,379],[.356,.042,393],[.359,.053,404],[.366,.061,415],
  [.376,.065,426],[.391,.065,441],[.403,.06,454],[.410,.048,467],
  [.410,-.034,508],
];
const section=[...rim.slice().reverse().map(([x,y,u])=>[-x,y,-u]),[0,0,0],...rim];

export function ribbonGeometry() {
  const points=[],uv=[],index=[], n=section.length;
  for(let j=0;j<=SEGMENTS;j++) {
    const z=-j*FAR/SEGMENTS;
    for(let i=0;i<n;i++) {
      const [x,y,pixel]=section[i];
      points.push(x,y,z);
      uv.push(.5+pixel/1024,-z/PERIOD);
      if (i && j) {
        const k=j*n+i;
        index.push(k-n-1,k-n,k-1,k-1,k-n,k);
      }
    }
  }
  // Seal the two open ends against the cabinet sill. Use the unmarked
  // band of the texture so a reflector can't scroll across either cap.
  for(const side of [-1,1]) {
    const centre=points.length/3;
    const outline=[...rim.slice(1),[.349,-.034]];
    for(const [x,y] of [[.382,.021],...outline]) {
      points.push(side*x,y,0);
      uv.push(.5+side*(364+Math.max(0,y)*60)/1024,0);
    }
    for(let i=0;i<outline.length;i++) {
      const a=centre+1+i,b=centre+1+(i+1)%outline.length;
      index.push(centre,side===1?b:a,side===1?a:b);
    }
  }
  const g=new BufferGeometry();
  g.setAttribute('position',new Float32BufferAttribute(points,3));
  g.setAttribute('uv',new Float32BufferAttribute(uv,2));
  g.setIndex(index);
  return g;
}

function enamel() {
  const canvas=document.createElement('canvas');
  canvas.width=1024; canvas.height=2048;
  const g=canvas.getContext('2d');
  let seed=253;
  const rand=()=>((seed=seed*16807%2147483647)/2147483647);
  g.translate(512,0);
  g.fillStyle='#454763';
  g.fillRect(-512,0,1024,2048);
  // Soft, worn pairs of wheel paths flank each lane.
  for(const x of [-235,0,235]) {
    const sheen=g.createLinearGradient(x-113,0,x+113,0);
    for(const [u,c] of [[0,'#484b67'],[.22,'#3e425e'],[.5,'#4c506d'],[.78,'#40445d'],[1,'#484b67']])
      sheen.addColorStop(u,c);
    g.fillStyle=sheen;
    g.fillRect(x-113,0,226,2048);
  }
  for(let i=0;i<13000;i++) {
    g.fillStyle=i%2?'#a1a0b41e':'#140e2d20';
    g.fillRect(rand()*700-350,rand()*2048,rand()*2+1,rand()*5+1);
  }
  for(let i=0;i<3;i++) for(const dx of [-49,49]) {
    const x=dx+140*i-262, y=280+i*520;
    g.strokeStyle='#1d18332e';
    g.lineWidth=13;
    g.beginPath();
    g.moveTo(x,y);
    g.quadraticCurveTo(x+105,y+164,x+132,y+368);
    g.stroke();
  }
  for(const sign of [-1,1]) {
    g.save();
    g.scale(sign,1);
    const band=(color,x,w,y=0,h=2048)=>{
      g.fillStyle=color;
      g.fillRect(x,y,w,h);
    };
    const shadow=g.createLinearGradient(260,0,355,0);
    shadow.addColorStop(0,'#18142b00');
    shadow.addColorStop(1,'#130e29c0');
    band(shadow,260,95);
    band('#d9d5be',305,6);
    band('#efab57',326,9);
    band('#12192e',349,163);
    band('#29354c',359,10);
    band('#152338',369,9);
    band('#15515e',378,32);
    band('#19848b',391,18);
    band('#28a5a2',402,16);
    band('#7cdec6',415,12);
    band('#ffe7a5',425,6);
    band('#43b9ac',431,17);
    band('#227b85',448,8);
    band('#173859',456,10);
    for(let i=0;i<8;i++) {
      const y=i*256+36;
      band('#f9edca',113,9,y,122);
      band('#3d425c',115,5,y+3,3);
    }
    for(let i=0;i<4;i++) {
      const y=i*512+40;
      band('#153452',378,75,y,6);
      band('#3dada8',383,33,y+6,3);
      band('#172539',385,56,y+155,130);
      band('#fd9944',390,46,y+161,117);
      band('#fff1a4',398,30,y+168,105);
      band('#ffc768',317,17,y+165,108);
    }
    g.restore();
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;
  map.wrapT=RepeatWrapping;
  map.minFilter=LinearMipmapLinearFilter;
  map.anisotropy=4;
  return map;
}

export function circuit(road) {
  const map=enamel();
  const deck=new Mesh(ribbonGeometry(),new MeshBasicMaterial({map,toneMapped:false}));
  deck.userData.ribbon=true;
  deck.name='Sunset Valley • tarmac and rails';
  road.add(deck);
  return d=>{map.offset.y=(d%PERIOD)/PERIOD;};
}
