// Unified render & simulation exports shared by browser main loop and headless frame verification.

import { createGameState, resetLeg, stepGame, toggleCamera } from './flight.js';
import { renderScene } from './renderer.js';
import { renderHud } from './hud.js';

export { createGameState, resetLeg, stepGame, toggleCamera };

export function renderFrame(ctx, state, width = 1280, height = 720) {
  ctx.save();
  const cam = renderScene(ctx, state, width, height);
  renderHud(ctx, cam, state, width, height);
  ctx.restore();
}
