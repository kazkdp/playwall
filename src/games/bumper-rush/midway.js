import { AlwaysStencilFunc, EqualStencilFunc, Group, Mesh, MeshBasicMaterial,
  BoxGeometry, PlaneGeometry, ReplaceStencilOp, CanvasTexture, SRGBColorSpace } from 'three';
import { GOLD, INK, IVORY, PI, RED, paint } from './paint.js';

function skyline(world) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const g = canvas.getContext('2d');
  const sky = g.createLinearGradient(0,96,0,310);
  sky.addColorStop(0,'#151245'); sky.addColorStop(.4,'#513697');
  sky.addColorStop(.73,'#fe7494'); sky.addColorStop(1,'#ffd07e');
  g.fillStyle = sky; g.fillRect(0,0,1024,512);
  for (let i=0;i<360;i++) {
    const x=i*323%1024, y=i*137%256;
    g.fillStyle = i%3 ? '#ffe794' : '#fffbe7';
    g.fillRect(x,y,1.7,1.7);
    if (i%9===0) { g.fillRect(x-2,y,6,1); g.fillRect(x,y-2,1,6); }
  }
  g.fillStyle = '#ffe694';
  g.beginPath(); g.arc(512,282,40,0,PI*2); g.fill();
  for (let row=0;row<3;row++) {
    g.fillStyle = ['#c74d89','#7b367c','#3c255d'][row];
    for (let i=0;i<27;i++) {
      const x=i*40, h=302+row*15+Math.sin(i*1.67+row)*14;
      g.beginPath(); g.arc(x,h,32,0,PI*2); g.fill();
      g.fillRect(x-32,h,64,512-h);
    }
  }
  const map = new CanvasTexture(canvas);
  map.colorSpace = SRGBColorSpace;
  const skyPanel = new Mesh(new PlaneGeometry(9,4.5),new MeshBasicMaterial({map}));
  skyPanel.position.set(0,.265,-3.64);
  world.add(skyPanel);
}

function fair(world) {
  const p = paint();
  p.box(0x472256,0,-.59,-1.8,12,.6,4.5);
  for (const side of [-1,1]) {
    for (let i=0;i<8;i++) {
      const z = -.48-i*.43, x = side*(.72+.095*i);
      const col = [RED,0x00b8cd,0xf56189,GOLD][i%4];
      p.drum(col,x,-.19,z,.23,.29,0,.23,12);
      p.drum(IVORY,x,-.116,z,.231,.046,0,.231,12);
      p.drum(col,x,.042,z,.27,.21,0,.006,12);
      p.drum(GOLD,x,.151,z,.006,.127,0,.006,6);
      p.box(col,x+.04,.201,z,.08,.04,.006);
      for (let k=0;k<6;k++) {
        const a = PI*k/3;
        p.ball(IVORY,x+.24*Math.cos(a),-.052,z+.24*Math.sin(a),.011,.011,.011,6,false);
      }
    }
    // Lit spectator terraces with strings of bulbs and scalloped bunting.
    for (let i=0;i<34;i++) {
      const z=-.1*i, y=-.157+.002*i;
      p.box(i%2 ? 0x763677 : 0x873c7f,side*.48,y-.065,z,.145,.16,.1);
      p.ball(i%2?0xffb12e:IVORY,side*.43,y+.025,z,.012,.012,.012,6,false);
      if (i%6===0) p.drum(GOLD,side*.465,y+.075,z,.006,.17,0,.006,6);
      const top=y+.165-.052*Math.sin(i%6*PI/6);
      if (i) {
        const prev=top-.002+.052*(Math.sin(i%6*PI/6)-Math.sin((i-1)%6*PI/6));
        p.add(new BoxGeometry(.006,.006,Math.hypot(.1,prev-top)).rotateX(Math.atan2(top-prev,.1)),
          INK,side*.465,(top+prev)/2,z+.05);
      }
      p.ball(i%3?IVORY:GOLD,side*.465,top,z,.012,.012,.012,6,false);
    }
  }
  // Ferris wheel on a splayed frame, across the midway from the tents.
  for (const side of [-1,1]) p.box(GOLD,-.812+side*.091,-.074,-1.48,.027,.42,.032,side*.46);
  p.mesh(world);
  const rim = paint();
  rim.ring(0xff9553,0,0,0,.25,.012,0,36);
  rim.ring(IVORY,0,0,.003,.196,.004,0,36);
  rim.ball(GOLD,0,0,.014,.044,.044,.023);
  for (let i=0;i<12;i++) {
    const a = i*PI/6, x = Math.cos(a), y = Math.sin(a);
    rim.box(IVORY,x*.125,y*.125,0,.25,.006,.008,a);
    rim.ball([RED,0x48e5ff,GOLD][i%3],x*.25,y*.25,.02,.035,.029,.024,8);
    rim.ball(IVORY,x*.25,y*.25,.042,.014,.01,.006,8,false);
  }
  const wheel = rim.mesh(world);
  wheel.position.set(-.812,.104,-1.46);
  return wheel;
}

export function midway(root) {
  const mask = new Mesh(new PlaneGeometry(.934,.45),new MeshBasicMaterial({
    colorWrite:false, depthWrite:false, depthTest:false,
    stencilWrite:true, stencilRef:0x80, stencilFunc:AlwaysStencilFunc, stencilZPass:ReplaceStencilOp,
  }));
  mask.renderOrder = -90;
  mask.position.y = -.02;
  const world = new Group(), road = new Group();
  root.add(mask,world);
  world.add(road);
  road.position.y = -.233;
  road.rotation.x = .058;
  skyline(world);
  const wheel = fair(world);
  return {
    road,
    seal() {
      world.traverse(o => {
        if (!o.material) return;
        o.material.stencilWrite = true;
        o.material.stencilRef = o.material.stencilFuncMask = 0x80;
        o.material.stencilFunc = EqualStencilFunc;
      });
    },
    update(time) { wheel.rotation.z = time*.21; },
  };
}
