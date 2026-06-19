export type Vec2 = {
  x: number;
  y: number;
};

export type Drone = Vec2 & {
  id: number;
  speed: number;
  wobble: number;
};

export type Pulse = Vec2 & {
  id: number;
};

export type GamePhase = 'menu' | 'playing' | 'paused' | 'lost';

export type GameState = {
  phase: GamePhase;
  arena: { width: number; height: number };
  player: Vec2 & { radius: number; dashCharge: number; dashCooldown: number; dashInvulnerable: number };
  drones: Drone[];
  pulse: Pulse;
  score: number;
  wave: number;
  elapsed: number;
  nextId: number;
  message: string;
};

export const createInitialState = (): GameState => ({
  phase: 'menu',
  arena: { width: 960, height: 600 },
  player: { x: 480, y: 300, radius: 16, dashCharge: 1, dashCooldown: 0, dashInvulnerable: 0 },
  drones: [
    { id: 1, x: 140, y: 140, speed: 92, wobble: 0 },
    { id: 2, x: 820, y: 460, speed: 108, wobble: 1.9 }
  ],
  pulse: { id: 3, x: 480, y: 120 },
  score: 0,
  wave: 1,
  elapsed: 0,
  nextId: 4,
  message: 'Collect pulses and avoid the seekers.'
});
