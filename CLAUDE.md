# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```powershell
npm install        # install dependencies
npm run dev        # Vite dev server on 127.0.0.1:5173 (HMR)
npm run build      # type-check (tsc --noEmit) then bundle to dist/
npm run preview    # serve the built dist/ bundle
```

There is no test runner, linter, or formatter configured. `npm run build` is the only validation gate — it runs `tsc` (strict mode, `noEmit`) before `vite build`, so a type error fails the build.

## Architecture

Signal Run is an arcade browser game. The core design rule is a **strict separation between pure game logic and Phaser rendering**, communicating through DOM `CustomEvent`s.

### Three layers

- **`src/game/`** — Pure, framework-free simulation. No Phaser, no DOM.
  - `state.ts`: `GameState` shape and `createInitialState()`. Phases are `'menu' | 'playing' | 'paused' | 'lost'`.
  - `actions.ts`: `Action` union, `ActionState` record, and `keyBindings` (KeyboardEvent.code → Action).
  - `simulation.ts`: all game rules. `stepSimulation(state, actions, dt)` is the heart — it mutates and returns state for one frame. Also `startGame`, `restartGame`, `togglePause`. Tuning constants (speeds, radii, dash window) live at the top of this file.
  - `events.ts`: `toHudSnapshot(state)` projects `GameState` down to the minimal `HudSnapshot` the UI needs.

- **`src/phaser/GameScene.ts`** — The rendering adapter. Owns the Phaser scene, sprite pool, particle/camera feedback, and the input loop. Each `update()` calls `stepSimulation` then reconciles sprites to the new state. It generates all textures procedurally in `createTextures()` (no image assets). Drones are tracked in a `Map<id, Sprite>` and diffed against `state.drones` each frame.

- **`src/ui/hud.ts`** — DOM HUD binding (`bindHud()`), separate from the canvas. Reads/writes the local-storage best score (`signal-run:best-score`). Updates score/wave/charge DOM nodes and the overlay text.

### The event bus

The Phaser scene and the DOM HUD never reference each other directly. They communicate via `window` `CustomEvent`s:

- `signal-run:hud` — scene → HUD, dispatched every frame with a `HudSnapshot` payload (`publishHud()` in GameScene).
- `signal-run:start` / `signal-run:restart` / `signal-run:pause` — HUD → scene control signals.

`main.ts` wires it together: `bindHud()` first, then constructs the `Phaser.Game` with `GameScene`. The arena is a fixed 960×600 (`Phaser.Scale.FIT`, centered); this size is duplicated in `createInitialState()` (`arena`) and `main.ts` — keep them in sync.

### Conventions

- Game logic stays pure and Phaser-free. When adding mechanics, change `simulation.ts`/`state.ts`; surface new HUD data by extending `HudSnapshot` in `events.ts`, then consume it in `hud.ts`. Add visual feedback in `GameScene.ts`.
- The scene detects state transitions by comparing previous-vs-current values each frame (e.g. `pulse.id` change → pickup burst, `phase` → `'lost'` → loss effects). New feedback follows this diff pattern in `triggerFeedback()`.
- New keys go in `keyBindings`; new inputs go in the `Action` union and `createActionState()`.
