import { createComponent, Types } from '@iwsdk/core';

// Published by WallSystem on the wall panel entity every frame, read by the
// play system. The wall owns these values; games never change them.
export const Wall = createComponent('Wall', {
  width: { type: Types.Float32, default: 1.1 },
  height: { type: Types.Float32, default: 0.66 },
  locked: { type: Types.Boolean, default: false },
  active: { type: Types.Boolean, default: false },
});
