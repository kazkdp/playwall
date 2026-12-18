import {
  CatmullRomCurve3, Group, LatheGeometry, Mesh, Path, ShaderMaterial,
  SphereGeometry, TubeGeometry, Vector3, Shape, ExtrudeGeometry,
} from '@iwsdk/core';
import { candy, finish, gold } from './sugar.js';
import { clamp, tops } from './play.js';

function bodyShape(i) {
  const p = new Path();
  p.moveTo(0, .052);
  p.bezierCurveTo(.21, .039, .382, .048, .417, .225);
  if (i === 0) {
    p.bezierCurveTo(.492,.492, .308,.831, .139,.849);
    p.quadraticCurveTo(.08,.86, 0,.86);
  } else if (i === 1) {
    p.bezierCurveTo(.46,.41, .345,.566, .329,.73);
    p.bezierCurveTo(.316,.977, .237,1.16, 0,1.16);
  } else {
    p.bezierCurveTo(.493,.542,.34,.859,.111,.82);
    p.quadraticCurveTo(.05,.808,0,.804);
  }
  const geo = new LatheGeometry(p.getPoints(14), 64);
  const pos = geo.attributes.position;
  // The lower edge pools into soft scallops like jelly coming out of a mould.
  for (let j = 0; j < pos.count; j++) {
    const x = pos.getX(j), y = pos.getY(j), z = pos.getZ(j);
    const t = Math.atan2(x,z), a = 1 + .035*Math.cos(t*6)*Math.exp(-y*3);
    pos.setXYZ(j,x*a, y, z*a*.88);
  }
  geo.computeVertexNormals();
  // Weld just the normals at the lathe seam on the face.
  const count = pos.count / 65, normal = geo.attributes.normal;
  for (let j = 0; j < count; j++) {
    const k = j + count * 64;
    const m = new Vector3().fromBufferAttribute(normal, j)
      .add(new Vector3().fromBufferAttribute(normal, k)).normalize();
    normal.setXYZ(j, m.x, m.y, m.z);
    normal.setXYZ(k, m.x, m.y, m.z);
  }
  return geo;
}

function ball(parent, geo, mat, x, y, z, w, h, d) {
  const m = new Mesh(geo,mat);
  m.position.set(x,y,z);
  m.scale.set(w,h,d);
  parent.add(m);
  return m;
}

function hat(parent) {
  const root = new Group();
  root.position.set(-.068,.789,-.012);
  root.rotation.z = .32;
  parent.add(root);
  const wool = new ShaderMaterial({
    vertexShader: `
      varying vec2 st; varying vec3 n;
      void main() {
        st=uv; n=normalMatrix*normal;
        gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 st; varying vec3 n;
      void main() {
        vec3 N=normalize(n);
        float row=st.x*46., ridge=.5+.5*cos(row*6.283);
        float knit=st.y*54.+1.34*abs(fract(row)-.5);
        float stitch=.5+.5*cos(6.283*knit)*(1.-smoothstep(.22,.6,fwidth(knit)));
        float value=.66+.22*ridge+.12*stitch;
        float lit=.5+.5*dot(N,normalize(vec3(-.48,.77,.67)));
        vec3 c=mix(vec3(.52,.012,.048),vec3(1.,.206,.094),lit)*value;
        c+=vec3(.38,.19,.105)*pow(lit,3.);
        c+=vec3(.34,.07,.02)*pow(1.-abs(N.z),3.);
        ${finish}
      }`,
  });
  const profile = new Path();
  profile.moveTo(0,-.018);
  profile.lineTo(.179,-.018);
  profile.bezierCurveTo(.262,-.038,.263,.085,.204,.076);
  profile.bezierCurveTo(.211,.166,.114,.207,.02,.207);
  profile.lineTo(0,.207);
  root.add(new Mesh(new LatheGeometry(profile.getPoints(10),64),wool));
  const pin=new Shape();
  for (let i=0;i<10;i++) {
    const a=i*Math.PI/5, r=i%2 ? .021 : .039;
    pin[i ? 'lineTo' : 'moveTo'](r*Math.sin(a),r*Math.cos(a));
  }
  pin.closePath();
  const badge=new Mesh(new ExtrudeGeometry(pin,{depth:.005,bevelSize:.003,
    bevelThickness:.003,bevelSegments:2}),gold());
  badge.position.set(.024,.026,.242);
  root.add(badge);
  const pom = new SphereGeometry(1,38,24), pos = pom.attributes.position;
  for (let j=0; j<pos.count; j++) {
    const r = 1+.113*Math.sin(j*35.31)+.054*Math.cos(j*.64);
    pos.setXYZ(j,r*pos.getX(j),r*pos.getY(j),r*pos.getZ(j));
  }
  pom.computeVertexNormals();
  const tuft = new Mesh(pom,wool);
  tuft.position.set(0,.23,0);
  tuft.scale.setScalar(.073);
  root.add(tuft);
  return {root,tuft};
}

function forelock(parent, mat) {
  const path = new CatmullRomCurve3([
    [0,1.115,0], [.044,1.195,0], [.033,1.25,0], [-.015,1.29,0],
    [-.085,1.28,0], [-.113,1.226,.006], [-.081,1.198,.03], [-.062,1.22,.046],
  ].map(xyz => new Vector3(...xyz)));
  const geo = new TubeGeometry(path,48,1,14,false);
  const pos = geo.attributes.position;
  for (let j=0; j<=48; j++) {
    const pt = path.getPointAt(j/48), r = .073*(1-j/49)**.73;
    for (let k=j*15; k<j*15+15; k++) {
      const p = new Vector3().fromBufferAttribute(pos,k).lerp(pt,1-r);
      pos.setXYZ(k,p.x,p.y,p.z);
    }
  }
  geo.computeVertexNormals();
  geo.translate(0,-1.115,0);
  const curl = new Mesh(geo,mat);
  curl.position.y = 1.115;
  parent.add(curl);
  return curl;
}

export function singer(parent, i) {
  const root = new Group(), jelly = new Group();
  root.position.x = i-1;
  root.rotation.y = (1-i)*.22;
  parent.add(root);
  root.add(jelly);
  const mat = candy(i,tops[i]), candyTrim = candy(i,1,false);
  const face = mat.uniforms;
  jelly.add(new Mesh(bodyShape(i),mat));
  const beanie = i === 0 && hat(parent), unit = new Vector3(1,1,1);
  const curl = i === 1 && forelock(jelly,candyTrim);
  const arms = [], toes = [];
  const sphere=new SphereGeometry(1,22,14);
  for (const sign of [-1,1]) {
    const toe = ball(jelly,sphere,candyTrim,sign*.225,.077,.191,.121,.077,.131);
    toe.rotation.y = sign*.25;
    toes.push(toe);
    if (i === 1) arms.push(ball(jelly,sphere,candyTrim,sign*.349,.57,0,.077,.175,.096));
  }
  let lag=0,velocity=0,armsLag=0,footLag=0,hair=0,hairSpeed=0;
  const reach=[0,0];
  return function pose(t, state, show, dt) {
    const {blend,energy,beat:accent,hat:flight,hatArc} = show;
    const { squish, song, speed, dx, gaze, sleepy, hop, blink, glance, lift, release, trill } = state;
    const {roll,melt,nod,dance,wave,conduct,surprise}=state;
    // A second, softer spring keeps the extremities moving after a pat.
    const steps=Math.max(1,Math.ceil(dt*120));
    for(let k=0;k<steps;k++) {
      velocity+=((squish-lag)*210-velocity*12)*dt/steps;
      lag+=velocity*dt/steps;
      if (curl) {
        hairSpeed+=((Math.max(0,state.stretch)-hair)*464-hairSpeed*11)*dt/steps;
        hair+=hairSpeed*dt/steps;
      }
    }
    armsLag+=(song-armsLag)*(1-Math.exp(-dt*11));
    footLag+=(lag-footLag)*(1-Math.exp(-dt*15));
    const beat = t*[2.7,3.6,4.6][i]+i*1.84;
    const breath = Math.sin(beat)*.017 + Math.sin(beat*1.4)*sleepy*.032;
    const sway = Math.sin(t*5.9)*Math.max(blend,energy);
    const lean = (Math.sin(beat*.59)*.03 + speed*.002 - glance*.061 + sway*.052 +
      .096*dance + .082*conduct*Math.sin(17*t) + .078*wave*Math.sin(13*t))*(1-melt);
    const squash = Math.max(0,squish);
    const turn=roll*2*Math.PI;
    root.position.y = hop + .404*(1-Math.cos(turn));
    // Compensate for the floor-level pivot so Pip turns over in place.
    root.position.x = i-1-.35*Math.sin(turn)+.032*dance;
    root.rotation.y = (1-i)*.22 + glance*.19 + gaze*.072;
    root.rotation.x = nod + .16*sleepy - .066*surprise;
    root.rotation.z = -turn;
    jelly.rotation.z = lean - dx*squash*.21 + trill*(i===2 ? .091 : .036);
    const wobble = .044*trill + .042*sleepy+.029*conduct+.028*accent;
    jelly.scale.set(1+squish*.22-breath*.47+wobble+.15*melt,
      (1-squish*.435+breath-wobble)*(1-.79*melt),1+squish*.18-breath*.4+.24*melt);
    const pull=Math.max(0,state.stretch), balloon=show.inhale;
    jelly.scale.x*=1+.117*balloon-.18*pull-.16*state.cheeks;
    jelly.scale.y*=1+.19*balloon+pull*(i===0 ? 1.06 : .35)+.13*state.cheeks;
    jelly.scale.z*=1+.135*balloon-.097*pull+.097*state.cheeks;
    face.press.value = squash;
    face.offsetX.value = dx;
    // Convert the wall-space poke to the deforming model's own surface.
    face.front.value = state.front ? 1 : 0;
    face.pokeY.value = clamp(state.pokeY/jelly.scale.y,.09,tops[i]*.93);
    face.pokeX.value = dx/jelly.scale.x - .31*Math.sin(root.rotation.y);
    face.wobble.value = clamp(speed*.0035+(squish-lag)*.066,-.074,.074);
    face.clock.value=t;
    face.ripple.value=state.ripple;
    face.surprise.value=Math.max(surprise,state.five*.81,state.cheeks*.7);
    face.rainbow.value=candyTrim.uniforms.rainbow.value=show.rainbow;
    candyTrim.uniforms.clock.value=t;
    face.squeeze.value=state.cheeks;
    face.brightness.value=candyTrim.uniforms.brightness.value=show.hint===i ? show.glow : 0;
    face.up.value=state.gazeY;
    face.roundVowel.value=['woo','boop','boom','dum','oh','oo','mm','doo','snore'].includes(state.syllable) ? song : 0;
    face.fingerCount.value=Math.min(face.fingers.value.length,state.points.length);
    const c=Math.cos(root.rotation.y), s=Math.sin(root.rotation.y);
    for (let k=0;k<face.fingerCount.value;k++) {
      const hit=state.points[k];
      face.fingers.value[k].set((hit.dx*c-hit.z*s)/jelly.scale.x,
        hit.down ? (hit.dx*s+hit.z*c)/jelly.scale.z : hit.y/jelly.scale.y,
        hit.down ? 1 : -1, .28+.72*hit.depth);
    }
    face.delight.value = clamp(trill+blend*.54+release);
    face.attention.value = clamp(state.near + Math.abs(glance)*.68+face.brightness.value);
    face.song.value = clamp(song*(state.syllable==='mm' ? .28 : 1));
    face.blink.value = Math.max(blink,sleepy,melt);
    face.gaze.value = gaze;
    face.sleepy.value = sleepy;
    if (beanie) {
      const hat=beanie.root;
      const spin=state.spin*state.spin*(3-2*state.spin);
      const toss=Math.sin(Math.PI*spin);
      root.updateMatrix();
      jelly.updateMatrix();
      hat.position.set(-.068,.789-.032*squash+.07*release+.07*lift,-.012)
        .applyMatrix4(jelly.matrix).applyMatrix4(root.matrix);
      hat.position.x+=(1.075-hat.position.x)*flight;
      hat.position.y+=(.768+show.players[2].hop-hat.position.y)*flight;
      const cover=Math.max(0,-state.stretch);
      hat.position.y+=.704*hatArc+.19*toss-.73*cover+.268*show.baby-.533*show.hide;
      hat.position.z+=.36*cover;
      hat.position.z+=.285*hatArc+.045*flight;
      hat.scale.copy(jelly.scale).lerp(unit,flight);
      hat.scale.x*=1+1.87*cover+.87*show.hide;
      hat.scale.z*=1+1.82*cover+.88*show.hide;
      hat.scale.y*=1+.46*show.hide;
      hat.rotation.set(nod+.08*lift,root.rotation.y+spin*Math.PI*2+flight*(Math.PI*2-.44),
        .31-lean*1.4+.007*velocity+.24*release-.59*flight+.37*toss);
      beanie.tuft.position.x = clamp(.012*velocity,-.04,.04)+.016*Math.sin(beat*2)*song;
    }
    if (curl) {
      curl.position.y = 1.115 - .085*squash;
      curl.rotation.z = lean*1.7 + .064*velocity + .31*trill + .039*hairSpeed;
      curl.scale.set(1-hair*.38,clamp(1+hair*3.76,.43,2.59),1-hair*.24);
    }
    for (let j=0; j<2; j++) {
      const kick = (j ? 1 : -1)*Math.sin(beat*3);
      toes[j].position.y = .077 + Math.max(0,kick)*(.046*lift+.056*trill+.027*wave);
      toes[j].rotation.x = kick*(.33*lift+.28*trill)+.24*(footLag-squish);
    }
    for (const [j, arm] of arms.entries()) {
      const sign = j*2-1;
      const cue = Math.max(0,glance*sign);
      const angle = .92+.35*Math.cos(beat+sign*.58)+armsLag*1.39+cue*1.15+
        .39*blend+.18*trill + conduct*(1.28+sign*.42*Math.sin(t*18))+
        wave*(.82+.61*Math.cos(t*18))+.22*dance;
      arm.position.set(sign*(.324+.062*Math.sin(angle)),.59-.113*Math.cos(angle),.02);
      arm.rotation.z = sign*angle;
      const grip=state.grips.find(g=>g.side===sign);
      const salute=state.fiveSide===sign ? state.five : 0;
      reach[j]+=((grip ? 1 : salute)-reach[j])*(1-Math.exp(-dt*28));
      const dy=grip ? grip.pull : salute*.24;
      const spread=.174+(grip ? sign*grip.dx*.38 : 0);
      const toward=reach[j];
      arm.position.x+=(sign*(.30+spread*.5)-arm.position.x)*toward;
      arm.position.y+=(.58+dy*.55-arm.position.y)*toward;
      arm.position.z+=.077*toward;
      arm.rotation.z+=(sign*Math.atan2(spread,-dy)-arm.rotation.z)*toward;
      arm.scale.y=.175+.24*Math.abs(dy)*toward;
    }
  };
}
