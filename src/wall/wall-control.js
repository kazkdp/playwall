import { createComponent, Types } from '@iwsdk/core';

// A button or handle that belongs to the wall (not to a game).
// kind: handle (frame edge or corner, SDK grab), setup (press, unlocked only),
// unlock (hold, locked only).
export const WallControl = createComponent('WallControl', {
  action: { type: Types.String, default: '' },
  kind: { type: Types.String, default: 'setup' },
});
