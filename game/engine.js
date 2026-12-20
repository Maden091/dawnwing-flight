// Unified render & simulation exports shared by browser main loop and scene inspection.

import { createGameState, resetLeg, selectRoute, stepGame, toggleCamera } from './flight.js';
import { renderScene } from './renderer.js';
import { renderHud } from './hud.js';

export { createGameState, resetLeg, selectRoute, stepGame, toggleCamera };

export function renderFrame(ctx, state, width = 1280, height = 720) {
  ctx.save();
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  const cam = renderScene(ctx, state, width, height);
  renderHud(ctx, cam, state, width, height);
  ctx.restore();
}
