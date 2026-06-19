# Signal Run

A compact Phaser + TypeScript + Vite browser game prototype.

## Play

- Move: `WASD` or arrow keys
- Dash: `Space`
- Pause: `P`, `Esc`, or the pause button

Collect signal pulses, avoid seeker drones, and survive escalating waves. Dash gives a short invulnerable window; threading close to a seeker during that window grants a bonus signal.

The browser stores your best score locally.

## Run locally

```powershell
cd C:\Users\conno\Games\signal-run
npm install
npm run dev
```

Then open the Vite URL shown in the terminal.

## Structure

- `src/game`: simulation state, action map, rules, and HUD snapshots
- `src/phaser`: Phaser scene and rendering adapter
- `src/ui`: DOM HUD binding
