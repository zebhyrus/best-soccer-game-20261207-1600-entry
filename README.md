# Liga Senja — Sepak Bola Kampung

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/zebhyrus/best-soccer-game-20261207-1600-entry/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/zebhyrus/best-soccer-game-20261207-1600-entry/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Liga Senja is a complete top-down 2D soccer game in plain canvas and
JavaScript, no libraries and no network: Senja FC (amber) against Bulan FC
(teal) in a two-minute village tournament match under the floodlights.
Build an attack with passes, mind your stamina, and score before the final
whistle — the crowd jumps and roars "GOOOL!" when the ball crosses the line,
and the full-time panel names the winner. Original art drawn in code,
synthesized WebAudio sounds (kick, whistle, goal horn, crowd roar), no
external files. Play-tested end to end in a real browser: movement, passing,
shooting, a goal scored, and a match played to full time.

## Run it

```sh
node serve.ts
```

Then open http://localhost:8080 in desktop Chrome. Or serve `game/` with any static server, e.g. `npx serve game`.

## How to play

- WASD / arrow keys move the ringed player; Shift sprints (drains stamina, shown bottom-left).
- Click the mouse or press X to pass toward the mouse direction — the ball is led ahead of the receiver, and control switches to them.
- Space or C shoots toward the goal, aimed across the mouth by the mouse; shots rise off the grass.
- The keeper smothers shots, defenders press and poke the ball loose, teammates offer passing lanes.
- P pauses, M toggles sound, R restarts after full time. `?match=N` plays a match of N seconds; `?seed=N` fixes the kick-off and crowd.

## Layout

- `game/src/pitch.js` — pitch geometry, goals, bounds
- `game/src/players.js` — teams, movement, AI (support, press, keeper)
- `game/src/ball.js` — ball physics, trapping, height
- `game/src/passing.js` — receiver choice and pass execution
- `game/src/shooting.js` — shot aim, power and lift
- `game/src/stamina.js` — sprint drain and recovery
- `game/src/scoreboard.js` — score, clock, match phases
- `game/src/crowd.js` — the stands and the goal roar
- `game/src/audio.js` — synthesized WebAudio sounds
- `game/src/render.js` — all drawing
- `game/src/shots.js` — staged screenshot scenes (real play, autopilot)
- `game/src/main.js` — boot, fixed-step loop, screens

---

<sub>Entered on [make.fun](https://make.fun/?ref=9srzvfjv&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
