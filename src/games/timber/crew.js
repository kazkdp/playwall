import { paint, gloss, mesh, PAT } from './art.js';

export const names = ['Bumbo', 'Wiggle', 'Pip', 'Soufflé', 'Rosie', 'Sprout'];
// Each pair shares a skeleton, voice and face animation. No stage needs
// both members of a pair. The second costumes ride the squashing body.
const flavours = [
  [[.04,.32,.98],[.26,.76,1],[.06,.58,1]],
  [[.99,.05,.24],[1,.48,.62],[1,.19,.34]],
  [[.27,.81,.03],[.69,1,.16],[.38,.98,.08]],
];

function costume(i) {
  const a = paint();
  a.state.pattern = PAT.jello;
  if (i === 0) {
    // Pleated cream toque with a raspberry band.
    a.drum(0xfff3cf, 0,.89,0, .48,.22,.43);
    a.drum(0xff3660, 0,.83,0, .51,.068,.45);
    for (let k = 0; k < 7; k++) {
      const r = k * 2 * Math.PI / 7;
      a.oval(0xfff9e4, .207*Math.sin(r),1.01,.17*Math.cos(r), .29,.27,.29);
    }
    a.oval(0xffffff, 0,1.085,0, .41,.24,.42);
  } else if (i === 1) {
    // Daisy tucked beside Wiggle's curl.
    for (let k = 0; k < 8; k++) {
      const r = k * Math.PI / 4;
      a.oval(0xfff6dc, .2-.137*Math.sin(r),1.065+.137*Math.cos(r),.115, .125,.227,.09,0,0,r);
    }
    a.oval(0xffbc14, .2,1.065,.174, .21,.21,.13);
  } else {
    a.drum(0x397e32, 0,.875,0, .056,.21,.056);
    for (const side of [-1,1]) {
      a.oval(side < 0 ? 0x12a473 : 0x23da77, side*.16,.99,0, .41,.145,.205,0,0,side*.48);
      a.oval(0xc4f858, side*.14,.985,.092, .26,.022,.017,0,0,side*.48);
    }
  }
  return a.geometry();
}

export function wardrobe(i, body, hat, limbs, mood, glass) {
  const prop = mesh(body, costume(i), gloss(mood, glass));
  prop.visible = false;
  const materials = new Set();
  body.traverse(o => { if (o.material?.uniforms?.base) materials.add(o.material.uniforms); });
  const own = limbs.filter(l => l.owner.kind === i);
  const u = own[0].owner.mat.uniforms;
  const original = [u.base, u.light, u.foot].map(v => v.value.toArray());
  return alternate => {
    prop.visible = alternate;
    if (hat) hat.visible = !alternate;
    const palette = alternate ? flavours[i] : original;
    for (const m of materials) {
      m.base.value.fromArray(palette[0]);
      m.light.value.fromArray(palette[1]);
      m.foot.value.fromArray(palette[2]);
    }
    for (const l of own) {
      if (l.mesh.parent === hat) l.hidden = alternate;
      else l.color.setRGB(...palette[1], 'srgb');
    }
  };
}

// The tray hugs the front lip, below the ball's path. Its slots keep
// rescued friends out of the way of the remaining low supports.
export function partyTray(root, half, floor, glass, mood) {
  const a = paint(), width = Math.min(.55, half * 1.78);
  a.state.pattern = PAT.gold;
  a.soft(0xffae1c, 0,.014,0, width,.028,.205);
  a.soft(0xfff2cf, 0,.029,0, width-.018,.014,.189);
  a.soft(0xef376f, 0,.016,.1, width-.02,.017,.012);
  for (const side of [-1,1]) {
    a.oval(0xffcb39, side*width*.49,.027,0, .055,.055,.16);
  }
  const tray = mesh(root, a.geometry(), gloss(mood, glass));
  tray.name = 'PartyTray';
  tray.position.set(-Math.min(.33, half - width*.55), floor, -.66);
  return {
    slot(i, count) { return tray.position.x + (i - (count - 1)/2) * width / 3; },
    update(age, intro) {
      const pulse = intro ? Math.max(0, Math.sin((age - .55)*8)) : 0;
      tray.position.y = floor + .035 * pulse;
      return pulse;
    },
  };
}
