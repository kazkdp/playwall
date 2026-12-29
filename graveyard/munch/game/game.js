import { Group, Matrix4, Vector3 } from '@iwsdk/core';
import { disposeGame } from '../kit.js';
import { cableSpan, fitTown, roomBounds, scanRoom, stillFits, toRoom } from './room.js';
import { steering } from './steering.js';
import { makeTown } from './town.js';
import { advance } from './simulation.js';
import { createView } from './renderer.js';
import { windowArt } from './diorama.js';
import { sound } from './audio.js';

export default {
  create({ PW, PH, group, head, space, world, listener }) {
    const inverse = new Matrix4(),
      player = new Vector3(0, 0, 1.55),
      position = {};
    const free = new Group();
    const entity = world?.createTransformEntity?.(free);
    if (!entity) group.add(free);
    const view = createView(free),
      panorama = windowArt(group, PW, PH);
    const audio = sound(view.group, listener);
    const state = {
      phase: 'waiting',
      round: 1,
      swallowed: 0,
      total: 0,
      portalStencilRef: 128,
      pitStencilRef: 192,
    };
    let town,
      move,
      room,
      floor,
      disposed = false,
      clock = 0,
      activeHand,
      nextBuzz = 0,
      untilScan = 0;
    function sync() {
      group.updateWorldMatrix(true, false);
      inverse.copy(group.matrixWorld).invert();
      if (entity) group.matrixWorld.decompose(free.position, free.quaternion, free.scale);
      if (head) head.getWorldPosition(player).applyMatrix4(inverse);
    }
    function scan() {
      const s = scanRoom(world, inverse, space?.() ?? { width: PW, floorY: -group.matrixWorld.elements[13] });
      const next = roomBounds(s);
      state.furniture = next.blocks.length - 1;
      if (!Number.isFinite(floor) || Math.abs(floor - s.floorY) > 0.015) floor = s.floorY;
      const keep = town && stillFits(town.frame, next);
      const f = keep ? town.frame : fitTown(next, player, town?.frame);
      view.group.visible = !!f;
      if (!f) {
        state.phase = 'waiting';
        return;
      }
      if (!town) {
        town = makeTown(f, next, player, state.round);
        state.district = town.district;
        state.spills = 0;
        state.delivered = false;
        view.bind(town);
      } else if (!keep) {
        town.frame = f;
        town.pit.aiming = false;
      }
      if (town.tunnel.phase === 'live') town.tunnel.cable = cableSpan(f, next, town.tunnel, player);
      state.cable = !!town.tunnel.cable && town.tunnel.phase === 'live';
      toRoom(f, town.pit.x, town.pit.z, position);
      if (!next.clear(position.x, position.z, 0.055 * f.scale)) {
        // A newly detected surface can cover a pointer outside the layout.
        town.pit.x = town.initialX;
        town.pit.z = town.initialZ;
      }
      const b = room;
      if (
        !keep ||
        !b ||
        b.x0 !== next.x0 ||
        b.x1 !== next.x1 ||
        b.z0 !== next.z0 ||
        b.z1 !== next.z1 ||
        b.key !== next.key
      ) {
        move = steering(next, f);
      }
      room = next;
      if (!keep) view.draw(town, 0, null, player, floor);
    }
    function event(type, a) {
      if (type === 'burp') view.burst(a);
      if (type === 'delivery') state.delivered = true;
      if (type === 'spill' || type === 'splash') state.spills++;
      if (activeHand?.buzz && clock >= nextBuzz && ['gulp', 'clunk', 'crash', 'burp'].includes(type)) {
        const big = type !== 'gulp' || a.major;
        activeHand.buzz(big ? 0.34 : 0.105, big ? 41 : 16);
        nextBuzz = clock + (big ? 0.13 : 0.08);
      }
      audio.play(type, a, town);
    }
    sync();
    scan();
    function update(dt, t, touches, hands = []) {
      if (disposed) return;
      sync();
      if (!group.visible || !panorama(clock)) return;
      dt = Number.isFinite(dt) ? Math.min(0.06, Math.max(0, dt)) : 0;
      clock += dt;
      if (town?.ending > 1.42) {
        state.round++;
        town = null;
        untilScan = 0;
      }
      if ((untilScan -= dt) <= 0) {
        scan();
        untilScan = 1.28;
      }
      if (!town || !view.group.visible) return;
      const p = town.pit,
        f = town.frame;
      const hand = town.phase === 'play' ? move(dt, hands, floor, p) : null;
      activeHand = hand;
      advance(town, dt, event);
      activeHand = null;
      state.closedGates = town.signals.reduce((n, h) => n + Number(h.closed && h.gate.phase === 'live'), 0);
      view.draw(town, dt, hand, player, floor);
      state.phase = town.phase;
      state.swallowed = town.count;
      state.total = town.items.length;
      state.major = town.major;
      state.falling = town.falling;
      state.hand = hand?.id ?? null;
      state.holeR = p.r * f.scale;
      state.floorY = floor;
      state.scale = f.scale;
      toRoom(f, p.x, p.z, state);
      const engine = town.rail.traffic[0];
      state.train = engine.phase;
      state.chain = town.chain?.index ?? -1;
      toRoom(f, engine.x, engine.z, (state.engine ??= {}));
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      audio.dispose();
      free.removeFromParent();
      disposeGame(free);
      entity?.dispose({ disposeResources: false });
      town = null;
      // PlaySystem owns the clipped group and releases the painted layers.
    }
    return {
      update,
      dispose,
      state,
      get disposed() {
        return disposed;
      },
    };
  },
};
