import { BoxGeometry, Color, CylinderGeometry, InstancedMesh, Object3D, SphereGeometry, TorusGeometry } from 'three';
import { beat, shift, MACHINES, GAGS, STUNTS } from './obstacles.js';
import { paint, RED, GOLD, IVORY, INK, PI } from './paint.js';

const BLUE=0x1975f1, MINT=0x14e6cb, PINK=0xff479b, LIME=0x88dc36, SILVER=0xc7d6f2, WOOD=0xab4b26;
const candy=[RED,GOLD,BLUE,MINT,PINK,LIME], fair=new Set([...MACHINES,...GAGS,...STUNTS]);
const clamp=x=>Math.max(0,Math.min(1,x));

// At most two rows in the window. Batch the moving pieces by primitive, so
// a whole rack of pins costs the same number of draws as one.
export function attractions(road,lane,depth) {
  const batches=[], pose=new Object3D(), tint=new Color();
  function pool(geometry,count) {
    const p=paint();
    p.add(geometry,0xffffff,0,0,0);
    const model=p.mesh();
    const mesh=new InstancedMesh(model.geometry,model.material,count);
    mesh.frustumCulled=false;
    mesh.setColorAt(0,tint);
    mesh.count=0;
    batches.push(mesh);
    road.add(mesh);
    return mesh;
  }
  const cube=pool(new BoxGeometry(),72), sphere=pool(new SphereGeometry(1,10,7),144);
  const cylinder=pool(new CylinderGeometry(1,1,1,14),56), hoop=pool(new TorusGeometry(1,.22,6,20),24);
  let X,Y,Z;
  function at(x,y,z) { X=x;Y=y;Z=z; }
  function part(mesh,col,x,y,z,w,h,d,a=0,b=0,c=0) {
    if(Z+z>-.035||Z+z< -3.52 || w<=0||h<=0||d<=0) return;
    pose.position.set(X+x,Y+y,Z+z);
    pose.rotation.set(a,b,c);
    pose.scale.set(w,h,d);
    pose.updateMatrix();
    mesh.setColorAt(mesh.count,tint.setHex(col));
    mesh.setMatrixAt(mesh.count++,pose.matrix);
  }
  const box=(col,x,y,z,w,h,d,a,b,c)=>part(cube,col,x,y,z,w,h,d,a,b,c);
  const ball=(col,x,y,z,r,h=r,d=r)=>part(sphere,col,x,y,z,r,h,d);
  const drum=(col,x,y,z,r,len,a=0,b=0,c=0)=>part(cylinder,col,x,y,z,r,len,r,a,b,c);
  const ring=(col,x,y,z,r,a=0,b=0)=>part(hoop,col,x,y,z,r,r,r,a,b);
  function eyes(y,z,r=.012) {
    for(const k of [-1,1]) {
      ball(IVORY,r*1.1*k,y,z,r);
      ball(INK,r*1.1*k,y,z+r*.77,r*.52);
    }
  }
  function base(col) {
    drum(INK,0,.009,0,.092,.016);
    drum(col,0,.019,0,.085,.008);
  }
  function tyre(t) {
    ring(INK,0,.072,0,.058,0,PI/2);
    drum(SILVER,0,.072,0,.046,.036,0,0,PI/2);
    for(let j=0;j<12;j++) {
      const a=j*PI/6+t*7;
      box(j%3?0x413b58:GOLD,0,.072+.069*Math.sin(a),.069*Math.cos(a),.047,.017,.008,-a);
    }
  }
  function duck(x,y,z,k) {
    ball(GOLD,x,y,z,.052*k,.041*k,.06*k);
    ball(0xffcf15,x,y+.043*k,z+.021*k,.038*k);
    ball(0xff6413,x,y+.038*k,z+.058*k,.029*k,.01*k,.024*k);
    for(const side of [-1,1]) {
      ball(INK,x+side*.018*k,y+.052*k,z+.051*k,.005*k);
      ball(0xf0880c,x+side*.043*k,y,z,.015*k,.021*k,.032*k);
    }
  }
  function machine(row,t,v,hit) {
    const spin=t*6, h=.02+.137*v;
    switch(row.hazard) {
      case 'roller':
        drum(WOOD,0,.062,0,.058,.124,0,0,PI/2);
        drum(RED,0,.062,0,.019,.184,0,0,PI/2);
        for(let j=-1;j<=1;j++) ring(GOLD,j*.049,.062,0,.051,0,PI/2);
        for(let j=0;j<4;j++) box(IVORY,0,.062+.058*Math.sin(spin+j*PI/2),.058*Math.cos(spin+j*PI/2),.093,.007,.007);
        break;
      case 'sweeper':
        base(GOLD);
        drum(BLUE,0,.067,0,.019,.104);
        box(RED,0,.076,0,.182,.044,.042,0,spin);
        for(const k of [-1,1]) ball(IVORY,k*.077*Math.cos(spin),.076,-k*.077*Math.sin(spin),.023);
        break;
      case 'mole':
        base(LIME);
        ball(WOOD,0,h*.57,0,.061,h*.57,.052);
        if(v>.32) {
          for(const k of [-1,1]) ball(WOOD,k*.046,h-.011,0,.016);
          eyes(h*.77,.046);
          ball(PINK,0,h*.6,.056,.017);
          box(IVORY,0,h*.49,.055,.018,.015,.009);
        }
        break;
      case 'trap': case 'seesaw': case 'trampoline': {
        const trap=row.hazard==='trap', spring=row.hazard==='trampoline';
        const angle=spring?0:trap?1.38*hit:.44*Math.sin(t*3+hit*PI);
        const height=spring?.033+.05*hit:trap?.019+.07*hit:.062;
        drum(INK,0,.022,0,.027,.132,0,0,PI/2);
        if(spring) {
          for(let i=0;i<3;i++) ring(SILVER,0,height*i/3,0,.045,PI/2);
          drum(BLUE,0,height,0,.089,.012);
          ring(MINT,0,height+.008,0,.071,PI/2);
        } else {
          box(trap?WOOD:MINT,0,height,0,.157,.019,.236,angle);
          for(const k of [-1,1]) box(GOLD,k*.066,height+.01,0,.012,.01,.213,angle);
          if(trap) box(GOLD,0,height+.027,0,.057,.033,.055);
        }
        break;
      }
      case 'boot':
        base(RED);
        for(let i=0;i<4;i++) ring(SILVER,0,.029+i*v*.02,0,.038,PI/2);
        ball(0xad371f,0,h*.68,0,.05,h*.49,.049);
        ball(RED,0,h,.046,.06,.042,.067);
        box(INK,0,h-.025,.044,.111,.015,.129);
        for(let i=0;i<3;i++) box(IVORY,0,h+.039,i*.014,.061,.006,.005);
        break;
      case 'scissors': case 'flippers':
        for(const side of [-1,1]) {
          const sc=row.hazard==='scissors', a=side*(.09+v*.83);
          const x=side*.078-.062*Math.sin(a);
          box(sc?SILVER:PINK,x,.061,.007,.036,.041,.139,0,-a);
          drum(sc?BLUE:IVORY,side*.078,.059,-.049,.026,.065);
          ball(GOLD,side*.078,.094,-.049,.013);
        }
        break;
      case 'belt':
        box(INK,0,.011,0,.181,.02,.29);
        for(let i=0;i<7;i++) {
          const z=(((i/7+t*1.3)%1)-.5)*.26*(row.reverse?1:-1);
          for(const k of [-1,1]) box(row.reverse?RED:MINT,k*.036,.025,z,.079,.006,.014,0,k*(row.reverse?.38:-.38));
        }
        break;
      case 'fan':
        ring(BLUE,0,.102,0,.08);
        for(let i=0;i<5;i++) {
          const a=spin*2+i*2*PI/5;
          box(MINT,.044*Math.cos(a),.102+.044*Math.sin(a),.002,.061,.025,.019,0,0,a+.31);
          box(IVORY,.047*Math.cos(a),.102+.047*Math.sin(a),.034+(t+i*.1)%.13,.004,.004,.041);
        }
        drum(RED,0,.102,.018,.023,.033,PI/2);
        break;
      case 'crusher': {
        const y=.322-.274*v;
        box(INK,0,.35,0,.17,.027,.084);
        drum(SILVER,0,(y+.35)/2,0,.031,.35-y);
        box(GOLD,0,y,0,.184,.068,.113);
        for(let i=-2;i<=2;i++) box(INK,.034*i,y,.058,.014,.065,.005,0,0,.37);
        break;
      }
    }
  }
  function gag(row,t,v,hit) {
    switch(row.hazard) {
      case 'banana':
        for(let i=0;i<5;i++) for(let j=1;j<6;j++) {
          const a=i*PI*.4;
          ball(j===5?WOOD:GOLD,j*.016*Math.cos(a),.012+.068*(1-j/5)**2,j*.016*Math.sin(a),.017);
        }
        drum(GOLD,0,.066,0,.018,.071);
        eyes(.067,.017,.008);
        break;
      case 'jelly':
        base(IVORY);
        for(let j=0;j<8;j++) ball(j%2?PINK:0xf52096,.039*Math.sin(j*PI/4),.068,.039*Math.cos(j*PI/4),.042,.061+.013*v-.038*hit,.042);
        eyes(.08,.077);
        ball(RED,0,.148-.044*hit,0,.023);
        break;
      case 'balloons':
        for(let i=0;i<3;i++) {
          const x=(i-1)*.051,y=.104+.04*(i%2)+.01*Math.sin(7*t+i);
          drum(IVORY,x,y*.45,0,.002,y);
          ball(candy[i],x,y,0,.047,.06,.047);
          ball(IVORY,x-.018,y+.029,.034,.009);
        }
        break;
      case 'sleeper':
        ball(0x984aca,0,.061,0,.065,.059,.085);
        ball(0xb687fe,0,.086,.044,.055);
        for(const k of [-1,1]) {
          ball(0x9556db,k*.039,.13,.043,.018);
          box(INK,k*.021,.09,.097,.019,.004,.004,0,0,k*.14);
        }
        ball(IVORY,0,.077,.097,.023,.015,.011);
        ball(INK,0,.082,.107,.011);
        break;
      case 'donut':
        ring(WOOD,0,.11,0,.089);
        ring(PINK,0,.11,.015,.086);
        for(let j=0;j<12;j++) {
          const a=j*PI/6+t;
          box(candy[j%6],.087*Math.cos(a),.11+.087*Math.sin(a),.034,.016,.005,.005,0,0,3*a);
        }
        break;
      case 'popcorn':
        box(RED,0,.07,0,.154,.137,.099);
        for(let j=-2;j<=2;j++) box(IVORY,j*.032,.07,.051,.013,.136,.004);
        for(let j=0;j<16;j++) {
          const u=(t*1.7+j*.38)%1;
          ball(j%2?GOLD:IVORY,.069*Math.cos(j*5),.143+.097*u*(1-u)*4,.04*Math.sin(j*5),.015);
        }
        break;
      case 'pins':
        for(let i=0;i<6;i++) {
          const x=i<3?(i-1)*.055:i===5?0:(i-3.5)*.055,z=i<3?-.053:i===5?.053:0;
          const a=hit*(i%2?1:-1)*(4+i), cx=x+hit*.23*Math.sin(i*5);
          const cy=.043+hit*(1-hit)*(.37+.056*i), cz=z-hit*(.11+.024*i);
          part(sphere,IVORY,cx,cy,cz,.024,.043,.024,0,0,a);
          drum(RED,cx-.041*Math.sin(a),cy+.041*Math.cos(a),cz,.013,.028,0,0,a);
          ball(IVORY,cx-.064*Math.sin(a),cy+.064*Math.cos(a),cz,.017);
        }
        break;
      case 'duck':
        duck(0,.046+.01*v,0,1);
        for(const k of [-1,1]) duck(k*.035,.029,.084,.5);
        break;
      case 'fountain':
        base(BLUE);
        for(let j=0;j<9;j++) {
          const u=(t*2.7+j*.16)%1;
          ball(j%2?MINT:0x81daff,.04*Math.cos(j*5),.026+u*.257*v,.037*Math.sin(j*5),.019);
        }
        drum(0x4ddaff,0,.025+.107*v,0,.033,.214*v);
        break;
      case 'cake':
        for(let i=0;i<2;i++) {
          drum(GOLD,0,.029+.055*i,0,.085-i*.027,.054);
          drum(IVORY,0,.056+.055*i,0,.088-i*.027,.018);
        }
        for(let k=-1;k<=1;k++) {
          drum(PINK,.034*k,.139,0,.006,.049);
          ball(0xff8620,.034*k,.17,0,.007,.01+.004*v,.007);
        }
        break;
      case 'pinball':
        base(BLUE);
        drum(RED,0,.058,0,.058,.076);
        drum(GOLD,0,.097,0,.084,.016);
        ring(IVORY,0,.105,0,.057,PI/2);
        ball(RED,0,.113,0,.035,.022,.035);
        break;
      case 'wall':
        for(let j=0;j<4;j++) for(let i=-1;i<=1;i++)
          box((i+j)%2?RED:0xff7356,i*.065,.023+.044*j,0,.062,.041,.047);
        break;
      case 'tyre': tyre(t); break;
      case 'crate':
        box(0xf77b15,0,.076,0,.146,.146,.146);
        for(const k of [-1,1]) {
          box(GOLD,k*.071,.076,.074,.012,.143,.01);
          box(IVORY,k*.021,.076,.076,.023,.075,.007,0,0,.62*k);
        }
        break;
    }
  }
  return s=>{
    for(const mesh of batches) mesh.count=0;
    const p=s.cars[0], t=s.age;
    for(let i=Math.max(0,p.next-1);i<s.count;i++) {
      const row=s.rows[i], z=p.d-row.d-depth;
      if(z< -3.42) break;
      if(row.kind==='monster' && !row.broken && z-.88> -3.46) {
        at(row.pad*lane,0,z-.88);
        for(let j=-1;j<=1;j++) box(j?RED:IVORY,.061*j,.049,0,.061,.096,.062);
      }
      if(!fair.has(row.hazard)||z>-.14) continue;
      if(row.hazard==='pins' && row.hit) {
        at(row.blocked*lane,0,-depth);
        gag(row,t,0,clamp((t-row.struckAt)*1.7));
        continue;
      }
      const hit=row.hit?clamp((t-row.struckAt)*4):0;
      if(row.hit && !['trap','seesaw','trampoline','jelly'].includes(row.hazard)) continue;
      at(row.blocked*lane+shift(row,t),0,z);
      const v=beat(row,t);
      if(MACHINES.includes(row.hazard)||['seesaw','trampoline'].includes(row.hazard)) machine(row,t,v,hit);
      else gag(row,t,v,hit);
    }
    if(s.tyre) { at(s.tyre.x*lane,0,p.d-s.tyre.d-depth); tyre(t); }
    if(s.splatter) {
      at(p.x*lane,p.lift,-depth);
      for(let j=0;j<13;j++) {
        const k=Math.min(1,s.splatter*2);
        ball(s.stain==='balloons'?candy[j%6]:j%3?IVORY:GOLD,.057*Math.sin(j*4),.054+.075*(j%4)/4,.05+.03*Math.cos(j*4),.016*k,.022*k,.015*k);
      }
    }
    for(const mesh of batches) if(mesh.count) mesh.instanceColor.needsUpdate=mesh.instanceMatrix.needsUpdate=true;
  };
}
