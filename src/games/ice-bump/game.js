import { Group, Vector3 } from '@iwsdk/core';
import { layout, FISH } from './rink.js';
import { createMatch } from './match.js';
import { windowMask } from './art.js';
import { cast } from './cast.js';
import { village } from './village.js';
import { makeTable } from './table.js';
import { tracks } from './tracks.js';
import { sound } from './sound.js';

export default {
  create({ PW, PH, group, room, head, listener, space }) {
    const glass = new Group(), rink = new Group(), world = new Group();
    glass.position.z = room.glassZ;
    group.add(glass); glass.add(world, rink);
    room.setPortal(false);
    windowMask(glass, PW, PH);
    const eye = head ? group.worldToLocal(head.getWorldPosition(new Vector3())).y : .24;
    const size = layout(PW, PH, space().floorY, eye);
    const { scale, y, z } = size;
    rink.position.set(0, y, z - room.glassZ);
    rink.scale.setScalar(scale);
    rink.userData.seam = rink.position.z / scale;
    world.position.y = y; world.scale.setScalar(scale);
    const query = new URLSearchParams(location.search);
    const weather = village(world, query.get('iceWorld') || 'alpine');
    const birds = cast(rink), marks = tracks(rink);
    let audio, clock = 0, last = 0;
    function event(kind, state, a, b, impact, nx, ns) {
      if (kind === 'hit') {
        birds.hit(a, impact);
        if (b) birds.hit(b, impact);
        marks.spray(a.x - nx * .066, a.s - ns * .066);
      }
      if (kind === 'cheer') marks.spray(0, FISH, true);
      audio?.event(kind, state, a, b, impact);
    }
    const match = createMatch(size, query.get('iceMode'), event);
    const { state } = match;
    const table = makeTable(rink, state.ice);
    function draw(dt) {
      table.tick(dt);
      weather(clock);
      birds.update(state, dt, clock);
      marks.update(state, birds.actors, dt, clock);
    }
    draw(0);
    return {
      state,
      update(dt, t, touches, hands) {
        const now = performance.now();
        const frameGap = last ? (now - last) / 1000 : 0;
        last = now;
        if (audio === undefined) audio = sound(rink, listener);
        clock += dt;
        match.update(dt, hands, touches, frameGap);
        draw(dt);
        audio?.update(state, clock);
      },
      dispose() {
        audio?.dispose();
        table.dispose(); marks.dispose(); birds.dispose();
      },
    };
  },
};
