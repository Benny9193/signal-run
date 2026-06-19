import type { GameState } from './state';

export type HudSnapshot = Pick<GameState, 'phase' | 'score' | 'wave' | 'message'> & {
  charge: number;
  dashInvulnerable: number;
};

export const toHudSnapshot = (state: GameState): HudSnapshot => ({
  phase: state.phase,
  score: state.score,
  wave: state.wave,
  message: state.message,
  charge: state.player.dashCharge,
  dashInvulnerable: state.player.dashInvulnerable
});
