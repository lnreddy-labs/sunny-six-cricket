# SUNNY SIX — Stylized Three.js Cricket Game

A vibrant, golden-hour stylized arcade cricket game built using **only pure Three.js** (zero frameworks, zero external physics engines, zero build step).

## Features
- **Stylized 3D Stadium**: Procedural mowed outfield turf, clay pitch with creases & footmarks, custom GLSL sky dome with soft glowing sun sprite and drifting clouds, boundary rope, sponsor ad boards, sight-screens, tiered stands with animated cheering crowd, floodlight towers, and a **live 3D scoreboard**.
- **Articulated Characters & Stumps**: Batter, bowler, wicketkeeper, 8 chasing fielders, signaling umpire, and shatterable LED-band stumps with flying bails.
- **Arcade Cricket Physics**: Custom ball flight with gravity, drag, Magnus swing curve, seam spin deflection, height-scaled shadow, and 5 delivery types (`FAST`, `SWING`, `SPIN`, `BOUNCER`, `YORKER`) with a color-coded pitch bounce marker.
- **Game Feel & Audio**: Spring-damped `broadcast` / `close` / follow cameras with shake & FOV punch, pooled `InstancedMesh` particles (dust, hit sparks, confetti, wood splinters), dual-ribbon ball trail, and procedural Web Audio SFX.
- **Broadcast HUD**: Title overlay, mode & difficulty selectors (`2 OVERS`, `5 OVERS`, `FREE HIT` · `CHILL` / `PRO`), scorebug with ball-by-ball over chips, timing sweet-spot meter, clickable shot bar, celebratory banners, and match summary card.

## Controls
| Key / Action | Effect |
| --- | --- |
| `A` / `D` or `←` / `→` (or mouse aim) | Aim shot direction |
| `Space` or **Left Click** | Drive |
| `W` / `↑` or **Right Click** | Loft (power shot for SIX!) |
| `S` / `↓` | Defend / soft push |
| `1` / `2` / `3` | Switch shot type |
| `C` | Toggle camera (`broadcast` / `close`) |
| `M` | Toggle mute |
| `R` | Restart match |

## Run Locally
Since the game uses ES modules and an importmap loading `three@0.170.0`, serve the folder over HTTP:

```bash
npx serve .
```

Then open the local URL printed in your terminal.
