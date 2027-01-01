import { mountDrag } from './drag.js';
import { mountRepel } from './repel.js';
import { mountSkew } from './skew.js';
import { mountDive } from './dive.js';
import { mountMagnify } from './magnify.js';
import { mountBend } from './bend.js';
import { mountZoom } from './zoom.js';
import { mountSpin } from './spin.js';
import { mountThrow } from './throw.js';
import { mountDraw } from './draw.js';
import { mountStrum } from './strum.js';

export const DEMO_MOUNTS = {
  drag: mountDrag,
  repel: mountRepel,
  skew: mountSkew,
  dive: mountDive,
  magnify: mountMagnify,
  bend: mountBend,
  zoom: mountZoom,
  spin: mountSpin,
  throw: mountThrow,
  draw: mountDraw,
  strum: mountStrum,
};
