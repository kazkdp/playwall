import { defineComponents } from '@iwsdk/core';
import { WallControl } from './wall/wall-control.js';
import { Wall } from './wall/wall-state.js';

export default defineComponents([WallControl, Wall]);
