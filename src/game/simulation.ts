import type { ActionState } from './actions';
import { createInitialState, type Drone, type GameState, type Vec2 } from './state';

const playerSpeed = 235;
const dashBoost = 420;
const pulseRadius = 20;
const droneRadius = 19;
const dashInvulnerabilitySeconds = 0.22;
const grazeRadius = 58;

const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));
const distance = (a: Vec2, b: Vec2) => Math.hypot(a.x - b.x, a.y - b.y);

const normalizedInput = (actions: ActionState): Vec2 => {
  const x = Number(actions.right) - Number(actions.left);
  const y = Number(actions.down) - Number(actions.up);
  const length = Math.hypot(x, y) || 1;
  return { x: x / length, y: y / length };
};

const spawnPulse = (state: GameState): void => {
  const margin = 72;
  const columns = 9;
  const rows = 5;
  const slot = (state.score * 7 + state.wave * 11 + state.nextId) % (columns * rows);
  const col = slot % columns;
  const row = Math.floor(slot / columns);
  state.pulse = {
    id: state.nextId++,
    x: margin + (col / (columns - 1)) * (state.arena.width - margin * 2),
    y: margin + (row / (rows - 1)) * (state.arena.height - margin * 2)
  };
};

const addDrone = (state: GameState): void => {
  const edge = state.nextId % 4;
  const positions = [
    { x: 72, y: 72 },
    { x: state.arena.width - 72, y: 72 },
    { x: state.arena.width - 72, y: state.arena.height - 72 },
    { x: 72, y: state.arena.height - 72 }
  ];
  const start = positions[edge];
  state.drones.push({
    id: state.nextId++,
    x: start.x,
    y: start.y,
    speed: 92 + state.wave * 11,
    wobble: state.elapsed * 0.8 + edge
  });
};

const updateDrone = (drone: Drone, state: GameState, dt: number): void => {
  const dx = state.player.x - drone.x;
  const dy = state.player.y - drone.y;
  const length = Math.hypot(dx, dy) || 1;
  const side = Math.sin(state.elapsed * 2.1 + drone.wobble) * 0.34;
  const vx = dx / length - (dy / length) * side;
  const vy = dy / length + (dx / length) * side;
  drone.x = clamp(drone.x + vx * drone.speed * dt, 24, state.arena.width - 24);
  drone.y = clamp(drone.y + vy * drone.speed * dt, 24, state.arena.height - 24);
};

export const startGame = (): GameState => {
  const state = createInitialState();
  state.phase = 'playing';
  return state;
};

export const restartGame = startGame;

export const togglePause = (state: GameState): GameState => {
  if (state.phase === 'playing') return { ...state, phase: 'paused', message: 'Paused.' };
  if (state.phase === 'paused') return { ...state, phase: 'playing', message: 'Back on the grid.' };
  return state;
};

export const stepSimulation = (state: GameState, actions: ActionState, dtSeconds: number): GameState => {
  if (state.phase !== 'playing') return state;

  const dt = Math.min(dtSeconds, 0.033);
  const input = normalizedInput(actions);
  const wantsDash = actions.dash && state.player.dashCharge >= 1;
  const speed = playerSpeed + (wantsDash ? dashBoost : 0);

  state.elapsed += dt;
  state.player.x = clamp(state.player.x + input.x * speed * dt, state.player.radius, state.arena.width - state.player.radius);
  state.player.y = clamp(state.player.y + input.y * speed * dt, state.player.radius, state.arena.height - state.player.radius);
  state.player.dashCharge = wantsDash ? 0 : clamp(state.player.dashCharge + dt * 0.38, 0, 1);
  state.player.dashCooldown = wantsDash ? 0.24 : Math.max(0, state.player.dashCooldown - dt);
  state.player.dashInvulnerable = wantsDash
    ? dashInvulnerabilitySeconds
    : Math.max(0, state.player.dashInvulnerable - dt);

  for (const drone of state.drones) updateDrone(drone, state, dt);

  if (wantsDash && state.drones.some((drone) => distance(state.player, drone) < grazeRadius)) {
    state.score += 1;
    state.wave = 1 + Math.floor(state.score / 5);
    state.message = 'Clean dash. Bonus signal.';
  }

  if (distance(state.player, state.pulse) < state.player.radius + pulseRadius) {
    state.score += 1;
    state.wave = 1 + Math.floor(state.score / 5);
    state.message = state.score % 5 === 0 ? 'Wave escalated.' : 'Signal banked.';
    spawnPulse(state);
    if (state.score % 4 === 0) addDrone(state);
    for (const drone of state.drones) drone.speed += 3;
  }

  if (
    state.player.dashInvulnerable <= 0 &&
    state.drones.some((drone) => distance(state.player, drone) < state.player.radius + droneRadius)
  ) {
    state.phase = 'lost';
    state.message = 'Signal lost. Run it back.';
  }

  return state;
};
