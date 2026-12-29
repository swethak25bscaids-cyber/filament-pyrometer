# Filament Pyrometer

An HTML5 Canvas arcade game inspired by the **disappearing-filament optical pyrometer**—a classic precision instrument used to measure extreme temperatures by matching the incandescence of a glowing tungsten filament against a radiant target.

Look through the brass eyepiece, aim at molten and unstable thermal sources, tune the filament current until the arch visually **vanishes** into the target's glow, and lock in your reading before the source destabilizes.

## Features

- **Disappearing-Filament Mechanic** — True Kelvin blackbody radiation ramp (800 K – 3200 K) drives both the glowing thermal targets and your reference filament.
- **Arcade Wave Progression** — Stable crucibles, drifting sparks, pulsing reactor cores, and rare calibration prisms scale in speed and precision demand.
- **Risk-Reward Scoring** — Chain exact matches (±35 K) for combo multipliers up to `x8`, while avoiding filament burnout past 3150 K.
- **Procedural Web Audio** — Synthesized filament hum scaled to temperature, brass tuning ticks, harmonic lock chimes, and mute control.
- **Responsive Canvas & Controls** — DPR-aware HTML5 Canvas supporting mouse, scroll wheel, keyboard, and touch controls across desktop and mobile viewports.
- **Zero Dependencies** — Pure HTML5, CSS3, and modular vanilla JavaScript. Runs directly in the browser or from any static web server.

## Project Structure

```text
Filament Pyrometer/
├── index.html          # App shell, HUD chrome, canvas viewport, overlays
├── css/
│   └── styles.css      # Vintage brass & dark optical theme, responsive layout
├── js/
│   ├── config.js       # Tuning constants, wave scaling, target definitions
│   ├── color.js        # Kelvin-to-RGB blackbody radiation & color helpers
│   ├── audio.js        # Procedural Web Audio API synthesizer
│   ├── input.js        # Keyboard, pointer, wheel, and touch controller
│   ├── entities.js     # ThermalTarget, Particle, FloatingText, Shockwave
│   ├── renderer.js     # Canvas renderer (eyepiece, reticle, filament, FX)
│   ├── game.js         # Core simulation, fixed-timestep loop, state machine
│   └── main.js         # Bootstrap, DOM bindings, ResizeObserver, HUD sync
├── LICENSE
└── README.md
```

## Controls

| Action | Keyboard | Mouse / Touch |
| --- | --- | --- |
| **Aim Reticle** | `Arrow Left/Right` or `A`/`D` | Move mouse or drag inside lens |
| **Tune Filament (K)** | `Arrow Up/Down` or `W`/`S` | Scroll wheel or drag the **Current Dial** |
| **Lock Reading** | `Space` / `Enter` | Left-click / tap target inside lens |
| **Fine Tune** | Hold `Shift` while tuning | Slow wheel / slider drag |
| **Pause / Resume** | `P` or `Esc` | Pause button in header |
| **Mute Audio** | `M` | Audio toggle button in header |

> **Tip:** When the filament temperature is too low, it silhouettes dark against the target. When too high, it glows brighter than the target. When it disappears seamlessly into the target, lock the reading!

## Getting Started

### Option 1: Open Directly
Open `index.html` in any modern browser (Chrome, Edge, Firefox, Safari).

### Option 2: Local Static Server
```bash
# Using Python
python -m http.server 8000

# Or using Node.js
npx serve .
```
Then visit `http://localhost:8000`.

## License

MIT — see [LICENSE](LICENSE).
