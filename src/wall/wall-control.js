import { createComponent, Types } from '@iwsdk/core';

// A button or handle that belongs to the wall (not to a game).
// kind: setup (unlocked only), move (SDK grab), unlock (hold), play (locked only).
export const WallControl = createComponent('WallControl', {
  action: { type: Types.String, default: '' },
  kind: { type: Types.String, default: 'setup' },
});
