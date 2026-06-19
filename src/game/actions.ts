export type Action = 'up' | 'down' | 'left' | 'right' | 'dash' | 'pause';

export type ActionState = Record<Action, boolean>;

export const createActionState = (): ActionState => ({
  up: false,
  down: false,
  left: false,
  right: false,
  dash: false,
  pause: false
});

export const keyBindings: Record<string, Action> = {
  ArrowUp: 'up',
  KeyW: 'up',
  ArrowDown: 'down',
  KeyS: 'down',
  ArrowLeft: 'left',
  KeyA: 'left',
  ArrowRight: 'right',
  KeyD: 'right',
  Space: 'dash',
  Escape: 'pause',
  KeyP: 'pause'
};
