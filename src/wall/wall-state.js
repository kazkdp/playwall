import { createComponent, Types } from '@iwsdk/core';

// Published by WallSystem on the wall panel entity every frame, read by the
// play system. The wall owns size, lock and tracking; games never change them.
// The play system sets only `playing`, so the wall can hide its Edit button
// while a game is on.
export const Wall = createComponent('Wall', {
  width: { type: Types.Float32, default: 1.1 },
  height: { type: Types.Float32, default: 0.66 },
  locked: { type: Types.Boolean, default: false },
  active: { type: Types.Boolean, default: false },
  playing: { type: Types.Boolean, default: false },
});
