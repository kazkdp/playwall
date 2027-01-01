import { PlaneGeometry, ShaderMaterial, Vector3 } from '@iwsdk/core';
import { group, mesh, lathe, rounded, disc, ring, badge, paint, ceramic, lit, stencil,
  cream, ink, gold, coral, aqua, finish, tau } from './toys.js';
import { clamp, targetZ } from './score.js';

// A curved UV patch over the shell, with both eyes on the same piece of glass.
function face(parent) {
  const geo=new PlaneGeometry(1,1,24,12), p=geo.attributes.position;
  for(let i=0;i<p.count;i++){
    const u=p.getX(i)*2, v=p.getY(i)*2;
    const x=u*.127*(1-.124*v**6),y=v*.079*(1-.15*u**6);
    p.setXYZ(i,x,y,.136-.034*u*u-.022*v*v);
  }
  geo.computeVertexNormals();
  const uniforms={gaze:{value:new Vector3()}, expression:{value:0}, lid:{value:1}, clock:{value:0}};
  const mat=new ShaderMaterial({
    ...stencil,uniforms,
    vertexShader:`
      varying vec2 uv0;
      void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}
    `,
    fragmentShader:`
      uniform vec3 gaze;
      uniform float lid,clock,expression;
      varying vec2 uv0;
      void main(){
        vec2 q=(uv0-.5)*2.;
        if (length(max(abs(q)-vec2(.72,.59),0.)*vec2(1.4,1.))>.395)discard;
        vec3 c=mix(vec3(.002,.005,.019),vec3(.027,.065,.136),smoothstep(.18,.9,q.y));
        c+=.12*smoothstep(.61,.65,q.y+.18*q.x*q.x);
        c+=.38*exp(-110.*dot(q-vec2(-.665,.645),q-vec2(-.665,.645)));
        vec2 e=q-gaze.xy;
        e.x=(abs(e.x)-.376)*1.52; e.y=(e.y+.025)/max(.05,lid);
        float d=length(vec2(e.x,max(abs(e.y)-.135,0.)))-.16;
        vec3 light=vec3(.042,.98,1.);
        if(expression==1.){
          d=max(abs(length(e+vec2(0.,.143))-.233)-.075,-e.y-.114);
        } else if(expression==2.){
          float a=atan(e.y,e.x);
          d=length(e)-.247-.092*cos(5.*(a-1.571));
          light=vec3(1.,.74,.036);
        } else if(expression==3.){
          d=abs(length(e)-.27)-.055;
        } else if(expression==4.){
          float a=atan(e.y,e.x)+clock*10.;
          d=max(abs(sin(a-24.*length(e)))*.16-.095,length(e)-.305);
          light=vec3(1.,.24,.6);
        }
        c+=light*(1.-smoothstep(-.019,.02,d)+.26*exp(-14.*abs(d)));
        gl_FragColor=vec4(c,1.);
        ${finish}
      }`,
  });
  mesh(parent,geo,mat,0,0,.006);
  return uniforms;
}

function glove(sign) {
  const g=paint();
  g.add(rounded(.09,.083,.056,.026,2),cream);
  for(let i=0;i<4;i++)
    g.add(rounded(.024,.057-i*.004,.041,.012,2),cream,sign*(i-1.5)*.022,.046-i*.003,0,-sign*(i-1.5)*.11);
  g.add(rounded(.036,.061,.048,.017,2),cream,-sign*.048,.007,0,sign*.55);
  g.add(lathe([[0,-.015],[.041,-.014],[.046,-.006],[.046,.01],[.041,.016],[0,.016]],16).scale(1,1,.8),coral,0,-.039,0);
  g.add(ring(.039,.005).rotateX(Math.PI/2).scale(1,1,.8),gold,0,-.05,0);
  g.add(disc(.027,.007),ink,0,0,.027);
  g.add(badge(.022,.003),gold,0,0,.032);
  return g.build();
}

// The deck carries the body. Only the offered hand has a separate room-space
// copy so leaning past the edge of the glass never uncovers a second Captain.
export function captain(deck,room,inside) {
  const root=group(deck,-.219,.007,.042);
  const torso=group(root), head=group(torso,0,.224,0), parts=paint();
  const boots=[], hands=[];
  parts.add(lathe([[0,0],[.057,0],[.076,.022],[.081,.085],[.07,.119],[.038,.14],[0,.14]]),cream,0,.025,0);
  parts.add(lathe([[.07,0],[.086,.028],[.075,.045],[.045,.056]]),ink,0,.115,0);
  parts.add(ring(.076,.006).rotateX(Math.PI/2),aqua,0,.15,0);
  parts.add(rounded(.056,.043,.022,.01),coral,0,.095,.074);
  parts.add(badge(.016,.003),cream,0,.095,.088);
  parts.at(torso,inside);
  for(const sign of [-1,1]){
    parts.add(rounded(.074,.055,.1,.022,2),ink,0,.029,.015);
    parts.add(rounded(.075,.023,.102,.011),coral,0,.012,.016);
    parts.add(rounded(.05,.011,.006,.003),aqua,0,.027,.064);
    boots.push(parts.at(root,inside,sign*.043,0,0));
    const hand=mesh(root,glove(sign),inside);
    hands.push(hand);
  }
  for(const sign of [-1,1]){
    const ear=disc(.041,.036,16).rotateY(Math.PI/2);
    parts.add(ear,coral,sign*.147,0,.002);
    parts.add(disc(.029,.038,16).rotateY(Math.PI/2),gold,sign*.147,0,.002);
  }
  parts.add(rounded(.292,.194,.199,.081,4),cream);
  parts.add(rounded(.264,.164,.122,.054,3),ink,0,0,.045);
  parts.at(head,inside);
  const visor=face(head);
  // Glazed sailcloth, visor brim, braid and a brass anchor.
  const cap=group(head,0,.084,0);
  parts.add(lathe([[0,0],[.104,0],[.116,.017],[.13,.036],[.129,.052],[.108,.065],[.067,.072],[0,.074]],26).scale(1,1,.82),cream);
  parts.add(lathe([[.107,.002],[.115,.009],[.119,.025],[.118,.028]]).scale(1,1,.83),ink);
  parts.add(rounded(.208,.014,.106,.007),coral,0,.003,.065);
  parts.add(ring(.116,.004).rotateX(Math.PI/2).scale(1,1,.83),gold,0,.018,0);
  parts.add(disc(.028,.01),ink,0,.034,.104);
  parts.add(ring(.025,.003),gold,0,.034,.11);
  parts.add(ring(.005,.002,12),gold,0,.044,.112);
  parts.add(rounded(.004,.023,.005,.002),gold,0,.028,.112);
  parts.add(rounded(.023,.004,.005,.002),gold,0,.022,.112);
  parts.add(rounded(.008,.077,.008,.004),ink,.079,.076,0,-.29);
  parts.add(rounded(.032,.032,.032,.014,2),coral,.09,.119,0);
  parts.at(cap,inside);
  const splash=group(head);
  for(let i=0;i<9;i++){
    const a=i*2.4;
    parts.add(rounded(.052+i*.002,.042,.009,.005),0xffffff,.032+.042*Math.cos(a),.036*Math.sin(a),.148,a);
    if(i%3===0)parts.add(rounded(.014,.066,.009,.004),0xffffff,.028+i*.007,-.036,.146);
  }
  const goo=lit(aqua,true); parts.at(splash,goo);
  const offer=group(room);
  mesh(offer,hands[1].geometry,ceramic());
  const teaching=group(room);
  const gloveMat=ceramic();
  const demo=[mesh(teaching,hands[0].geometry,gloveMat),mesh(teaching,hands[1].geometry,gloveMat)];
  const halo=mesh(offer,ring(.102,.003,36),lit(0x84fff8),0,.009,-.009);
  for(let i=0;i<8;i++){
    const a=i*tau/8;
    parts.add(rounded(.006,.02,.006,.003),cream,-.115*Math.sin(a),.009+.115*Math.cos(a),-.009,a);
  }
  const rays=parts.at(offer,lit(0xffda40));
  let pose='idle', spring=0, speed=0, lastBeat=-1;
  const eye=new Vector3(), origin=new Vector3();
  return {
    root,offer,
    setPose(value){ pose=value; },
    update(dt,t,b,energy,viewer,level,scale,act,water=false) {
      const a=tau*b, k=.5+.5*Math.cos(a), bob=Math.sin(a*.5), wave=Math.sin(a);
      const frozen=pose==='freeze', happy=pose==='cheer'||pose==='victory', slap=pose==='highfive';
      const look=act.glance,tip=act.trip,copy=pose==='copy';
      const waveBack=pose==='wave'||pose==='listen'||
        slap&&(act.mirror[0].wave>0||act.mirror[1].wave>0);
      const statue=frozen?act.statue:-1;
      const duck=pose==='duck', lean=pose==='leanL'?-1:pose==='leanR'?1:0;
      const inked=act.splat>0, victory=pose==='victory';
      const dance=frozen?0:copy?.018+.04*energy:happy?.036:.011+.02*energy;
      const slide=copy?.034*wave:victory?.049*bob:0;
      if(Math.floor(b)!==lastBeat){lastBeat=Math.floor(b);if(!frozen)speed=.59+energy*.47;}
      speed+=(-spring*175-speed*14)*dt;
      spring+=speed*dt;
      torso.position.set(lean*.082+(slap?.023:0)+slide-.048*tip,
        (duck?-.049:0)+dance*k-.029*tip,slap?.035:0);
      torso.rotation.z=-lean*.38+(frozen?0:bob*dance*2)-(slap?.067:0)+.61*tip+
        (statue===0?.25:statue===1?-.26:copy?.17*bob:victory?.24*wave:0);
      torso.scale.y=duck?.74:1;
      torso.rotation.x=(slap?.11:0)-tip*.79+act.demo*.135;
      cap.rotation.z=-.105+spring*3.9;
      cap.position.y=.084+spring-.032*act.bonk;
      eye.copy(viewer); root.getWorldPosition(origin);
      // Viewer and deck are expressed in wall space, including the boat bob.
      level.worldToLocal(origin);
      const dx=eye.x-origin.x,dy=eye.y-origin.y-.226*scale,dz=Math.max(.1,eye.z-origin.z);
      const yaw=Math.atan2(dx,dz), pitch=Math.atan2(dy,dz);
      head.rotation.set(-pitch*.8+(slap?.105:duck?.29:0)+look*.21+act.demo*.23,
        yaw*.84+.51*look+.24*act.demo,inked?.26*Math.sin(t*23):slap?-.115-.22*look:
        pose==='listen'?.31:copy?.17*wave:statue===2?.39:0,'YXZ');
      visor.gaze.value.set(.12*Math.sin(yaw)+.16*look,.17*Math.sin(pitch)-.17*look,0);
      visor.lid.value=frozen?1:clamp(Math.abs((t%3.19)-1.53)*12);
      visor.clock.value=t;
      visor.expression.value=inked||tip>.26?4:frozen||act.bonk>.25||look>.6?3:victory||pose==='cheer'?2:slap||waveBack||copy||dance>.024?1:0;
      splash.visible=inked; goo.color.setHex(water?0x29dcff:0x9225e5);
      for(let i=0;i<2;i++){
        const sign=i?1:-1, hand=hands[i], up=happy||slap&&i===1;
        boots[i].position.y=frozen?0:Math.max(0,sign*bob)*dance;
        boots[i].rotation.x=-boots[i].position.y*8;
        hand.visible=!slap||i!==1;
        hand.position.set(sign*(frozen?.156:.182)+lean*.048,
          frozen?.146:up?.29+.032*wave:duck?.047:.114+sign*wave*dance*1.8,
          .068+(frozen?0:sign*bob*dance));
        hand.rotation.z=sign*(up?-.58:frozen?-.97:-2.45)+.18*lean;
        const glove=act.mirror[i];
        if(copy){
          const h=glove.lift;
          hand.position.set(sign*(.18+.024*bob)+glove.swing*.056+slide,
            .077+h*.246+.02*k,.094+.037*sign*bob);
          hand.rotation.z=sign*(-2.2+2.01*h)+glove.swing*.73;
        } else if(waveBack&&i===0){
          hand.position.set(pose==='listen'?-.158:-.208,pose==='listen'?.228:.314,.109);
          hand.rotation.z=pose==='listen'?-.34:.21+.71*wave;
        } else if(statue>=0){
          const high=statue===3||i===statue;
          hand.position.set(sign*(statue===2?.085:.19),high?.328:statue===2?.113:.066,.105);
          hand.rotation.z=sign*(high?.28:statue===2?-1.49:-2.59);
        } else if(victory){
          hand.position.y+=.082*sign*bob;hand.rotation.z+=.63*wave;
        } else if(tip>0){
          hand.position.y+=.204*tip;hand.rotation.z+=sign*tip*2.68;
        }
        const m=demo[i];
        m.visible=act.demo>0&&(act.prompt===i||act.prompt===2);
        if(m.visible){
          hand.visible=false;
          const at=act.practice?act.practice:act.cones[i];
          const x=at.x+sign*(1-act.demo)*.094,y=at.y+.123*(1-act.demo)+.018;
          m.position.set(x,y,Math.min(at.z+.032,targetZ(eye.z,x-eye.x,y-eye.y)));
          if(m.position.z<.025){m.visible=false;hand.visible=true;}
          m.rotation.set(.23,Math.PI,sign*-.26);
          m.scale.setScalar(.68+.17*act.demo);
        }
      }
      act.hat.set(0,.094,0);
      cap.localToWorld(act.hat);level.worldToLocal(act.hat);
      offer.visible=slap;
      offer.rotation.z=-.13+.11*bob;
      offer.scale.setScalar(1.12+k*.08);
      halo.scale.setScalar(.86+k*.2); rays.rotation.z=t*.34;
    },
  };
}
