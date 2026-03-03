# 🛡 Tank Battle – 3D Browser Game

A fully browser-playable **3D tank game** built with [Three.js](https://threejs.org/).  
Destroy enemy AI bots across **3 progressively harder levels** to claim victory!

## 🎮 How to Play

Open `index.html` in any modern browser – no build step required.

| Key | Action |
|-----|--------|
| `W` / `↑` | Drive forward |
| `S` / `↓` | Drive backward |
| `A` / `←` | Rotate left |
| `D` / `→` | Rotate right |
| `Space` / `F` | **Shoot** |

## 🗺️ Levels

| # | Name | Enemies | Notes |
|---|------|---------|-------|
| 1 | Open Field | 2 bots | Wide-open arena – learn the controls |
| 2 | The Maze | 3 bots | Navigate corridors and flanking angles |
| 3 | Final Assault | 5 bots | Elite bots with faster fire rate |

## 🤖 Bot AI

Each enemy tank uses a simple three-state machine:

```
PATROL ──(player detected)──► CHASE ──(in range)──► ATTACK
   ▲                              │
   └──────(player escaped)────────┘
```

- **Patrol** – wanders between random map waypoints  
- **Chase** – moves toward the player at full speed  
- **Attack** – strafes and fires at the player repeatedly  

## 📁 Project Structure

```
index.html        – entry point
css/
  style.css       – game UI & HUD styles
js/
  levels.js       – level definitions (maps, bot spawn points)
  tank.js         – Tank base class (mesh, movement, shooting)
  bot.js          – Bot AI class (state machine, pathfinding)
  game.js         – game loop, collision, input, state management
```

## 🚀 Running Locally

```bash
# Any static file server works, e.g.:
npx serve .
# or
python3 -m http.server 8080
```

Then open `http://localhost:8080` in your browser.
