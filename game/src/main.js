// Liga Senja — boot and the one loop. The world advances in fixed 1/60 s
// steps (several in a slow frame, none in a fast one), input is read every
// frame, and the renderer paints what is there. The game moves between
// four screens: title, play, paused and full time.
//
// ?seed=N fixes the kick-off jitter and crowd. ?match=N plays a match of
// N seconds instead of two minutes. ?shot=cover|goal|end (with &seed=N)
// stages that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { MATCH_SECONDS, STEP, TEAMS } from './config.js';
import { createRandom } from './random.js';
import { attackGoalX, pitch } from './pitch.js';
import { createBall, kickBall, placeBallAtCentre, stepBall, tryTrapBall } from './ball.js';
import { choosePassReceiver, playPass } from './passing.js';
import { inShootingRange, takeShot } from './shooting.js';
import { createCrowd, crowdGoal, stepCrowd } from './crowd.js';
import {
  createMatch,
  PHASE_GOAL,
  PHASE_KICKOFF,
  PHASE_OVER,
  PHASE_PLAY,
  recordGoal,
  stepMatchClock,
} from './scoreboard.js';
import { createTeams, markOpenPlayers, nearestTeammateToBall, resetTeamsToKickoff, stepKeeperAi, stepOutfieldAi, trySteal } from './players.js';
import { movePlayer } from './players.js';
import { createAudio } from './audio.js';
import { ACTION_CONFIRM, ACTION_MUTE, ACTION_PASS, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { CELEBRATION_SECONDS } from './config.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const KICKOFF_HOLD = 0.9;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);
const matchParam = Number.parseInt(params.get('match') ?? '', 10);
const matchSeconds = Number.isInteger(matchParam) && matchParam > 0 ? matchParam : MATCH_SECONDS;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
const renderer = createRenderer(canvas);

/**
 * One match world: the teams, the ball, the crowd, the score and clock.
 * `step(driver, dt)` advances it one fixed step; `driver` is the
 * controlled player's input for that step (direction, sprint, pass, shoot,
 * pass aim angle and shot aim across the mouth).
 */
function createWorld(seedValue, seconds) {
  const random = createRandom(seedValue);
  const teams = createTeams();
  const ball = createBall();
  const crowd = createCrowd(random);
  const match = createMatch(seconds);
  const world = {
    teams,
    ball,
    crowd,
    match,
    controlled: teams.home[4], // the home forward starts with the ball
    random,
    kickoffTeam: 'home',
    decisionCooldown: 0,
    gkHold: 0,
    time: 0, // seconds since this world was created, for protection timers
    stats: { steps: 0, play: 0, goal: 0, kickoff: 0, goals: 0 },

    /** A whole new match: the score and the clock start over. */
    reset() {
      match.home = 0;
      match.away = 0;
      match.clock = 0;
      match.lastScorer = null;
      match.winner = null;
      world.kickoffTeam = 'home';
      world.resetKickoff();
    },

    /** Positions back for a kick-off; the score and the clock stay as they are. */
    resetKickoff() {
      resetTeamsToKickoff(teams);
      placeBallAtCentre(ball, pitch.centreX, pitch.centreY);
      const kicker = teams[world.kickoffTeam][4];
      // The kick-off taker stands at the ball, on the centre spot.
      kicker.x = pitch.centreX + (world.kickoffTeam === 'home' ? -24 : 24);
      kicker.y = pitch.centreY;
      kicker.facing = world.kickoffTeam === 'home' ? 0 : Math.PI;
      ball.owner = kicker;
      kicker.protectUntil = world.time + 1.5; // time to get moving
      world.controlled = world.kickoffTeam === 'home' ? kicker : teams.home[4];
      match.phase = PHASE_KICKOFF;
      match.phaseTime = 0;
      crowd.excitement = 0.15;
      world.gkHold = 0;
    },

    /** A staged goal setup for screenshots: the home forward, ball at feet, 220 px out. */
    stageGoalSetup() {
      resetTeamsToKickoff(teams);
      const forward = teams.home[4];
      forward.x = pitch.right - 300;
      forward.y = pitch.centreY - 20;
      forward.facing = 0;
      ball.owner = forward;
      ball.x = forward.x + 18;
      ball.y = forward.y;
      world.controlled = forward;
      match.phase = PHASE_PLAY;
      match.phaseTime = 0;
      match.clock = 62;
    },

    step(driver, dt) {
      world.time += dt;
      world.stats.steps += 1;
      if (match.phase === PHASE_PLAY) world.stats.play += 1;
      else if (match.phase === PHASE_GOAL) world.stats.goal += 1;
      else if (match.phase === PHASE_KICKOFF) world.stats.kickoff += 1;
      match.phaseTime += dt;
      stepCrowd(crowd, dt);
      if (match.phase === PHASE_KICKOFF) {
        stepBall(ball, dt); // the ball rides at the kick-off taker's feet
        if (match.phaseTime >= KICKOFF_HOLD) {
          match.phase = PHASE_PLAY;
          match.phaseTime = 0;
        }
        return;
      }
      if (match.phase === PHASE_OVER) return;
      if (match.phase === PHASE_GOAL) {
        if (match.phaseTime >= CELEBRATION_SECONDS) {
          world.kickoffTeam = match.lastScorer === 'home' ? 'away' : 'home';
          world.resetKickoff();
        }
        return;
      }

      // --- the controlled player (home side) ---
      const controlled = world.controlled;
      if (controlled.shotCooldown > 0) controlled.shotCooldown -= dt;
      const carrying = ball.owner === controlled;
      movePlayer(controlled, driver.dirX || 0, driver.dirY || 0, !!driver.sprint, carrying, dt);
      if (driver.pass && carrying) {
        const aimAngle = driver.aimAngle ?? controlled.facing;
        const receiver = choosePassReceiver(controlled, teams.home, aimAngle);
        if (receiver) {
          playPass(ball, controlled, receiver);
          world.controlled = receiver;
          audio.kick(0.7);
        } else {
          // No teammate in that direction: knock it into space instead.
          kickBall(ball, aimAngle, 480, 0);
          audio.kick(0.6);
        }
      } else if (driver.shoot && carrying && controlled.shotCooldown <= 0) {
        takeShot(ball, controlled, driver.aimY || 0);
        audio.kick(1);
      }

      // --- everyone else: AI ---
      const allPlayers = [...teams.home, ...teams.away];
      markOpenPlayers(allPlayers);
      for (const player of allPlayers) {
        if (player === world.controlled) continue;
        if (player.role === 'GK') stepKeeperAi(player, ball, dt);
        else stepOutfieldAi(player, ball, teams, dt);
      }

      // --- the away carrier thinks: shoot in range, pass when pressed ---
      world.decisionCooldown -= dt;
      const carrier = ball.owner;
      if (carrier && carrier.team === 'away' && world.decisionCooldown <= 0) {
        world.decisionCooldown = 0.5;
        if (inShootingRange(carrier) && carrier.shotCooldown <= 0) {
          takeShot(ball, carrier, (world.random.next() - 0.5) * 1.2);
          audio.kick(1);
        } else {
          let presser = null;
          for (const defender of teams.home) {
            if (defender.role === 'GK') continue;
            if (Math.hypot(defender.x - carrier.x, defender.y - carrier.y) < 55) presser = defender;
          }
          if (presser) {
            const goalX = attackGoalX('away');
            const receiver = choosePassReceiver(carrier, teams.away, Math.atan2(0, goalX - carrier.x));
            if (receiver) playPass(ball, carrier, receiver);
          }
        }
      }

      // --- the ball ---
      const goal = stepBall(ball, dt);
      if (goal) {
        const scorer = goal === 'goal-home' ? 'home' : 'away';
        world.stats.goals += 1;
        recordGoal(match, scorer);
        crowdGoal(crowd);
        audio.goalCheer();
        audio.whistle(1);
        return;
      }

      // --- trapping: anyone close to a slow, grounded ball takes it ---
      if (!ball.owner) {
        for (const player of allPlayers) {
          const isKeeper = player.role === 'GK';
          // A receiver running onto the pass takes a firmer first touch.
          const trapSpeed = isKeeper ? 650 : player.expectingPass ? 320 : 260;
          const close = Math.hypot(ball.x - player.x, ball.y - player.y) <= 20 + 13;
          if (close && ball.z <= 2 && Math.hypot(ball.vx, ball.vy) <= trapSpeed) {
            if (tryTrapBall(ball, player, trapSpeed)) {
              player.expectingPass = false;
              // A fresh trap buys a moment: nobody can poke it off at once.
              player.protectUntil = world.time + 0.7;
              if (isKeeper) {
                player.dive = 0.4;
                // Start the distribution clock once, not on every re-trap,
                // or a pressed keeper would never play the ball out.
                if (world.gkHold <= 0) world.gkHold = 0.9;
                audio.save();
              } else if (player.team === 'home') {
                world.controlled = player;
              }
              break;
            }
          }
        }
      }

      // --- keeper distribution: a keeper who caught it plays it out ---
      if (ball.owner && ball.owner.role === 'GK') {
        world.gkHold -= dt;
        if (world.gkHold <= 0) {
          const keeper = ball.owner;
          const mates = teams[keeper.team].filter((mate) => mate !== keeper);
          const receiver = mates.reduce((best, mate) => (mate.open && (!best || mate.x > best.x) ? mate : best), null) || mates[2];
          playPass(ball, keeper, receiver);
          if (keeper.team === 'home') world.controlled = receiver;
        }
      }

      // --- steals: defenders poke the ball off a carrier ---
      for (const player of allPlayers) {
        if (ball.owner && ball.owner.team !== player.team && player.role !== 'GK') {
          if (trySteal(player, ball, dt, world.time)) break;
        }
      }

      // --- the clock, and the full-time whistle ---
      const wasOver = match.phase === PHASE_OVER;
      stepMatchClock(match, dt);
      if (match.phase === PHASE_OVER && !wasOver) {
        audio.whistle(3);
      }
    },
  };
  world.reset();
  return world;
}

const world = createWorld(seed, matchSeconds);

function readBest() {
  try {
    return window.localStorage.getItem(BEST_KEY) || 'belum ada';
  } catch {
    return 'belum ada';
  }
}

function saveBest() {
  try {
    window.localStorage.setItem(BEST_KEY, `SENJA ${world.match.home}-${world.match.away} BULAN`);
  } catch {
    // Storage can be off (private windows): the best result then lasts this visit only.
  }
}

// A small read-only window into the live game, for play-testing scripts.
window.__liga = {
  get screen() {
    return currentScreen;
  },
  get match() {
    return { home: world.match.home, away: world.match.away, clock: world.match.clock, phase: world.match.phase };
  },
  get ball() {
    return { x: world.ball.x, y: world.ball.y, z: world.ball.z, owner: world.ball.owner ? world.ball.owner.team : null, ownerRole: world.ball.owner ? world.ball.owner.role : null, ownerNum: world.ball.owner ? world.ball.owner.number : null, speed: Math.hypot(world.ball.vx, world.ball.vy) };
  },
  get controlled() {
    const c = world.controlled;
    return { x: c.x, y: c.y, number: c.number, stamina: Math.round(c.stamina.value) };
  },
  get players() {
    return [...world.teams.home, ...world.teams.away].map((p) => ({ team: p.team, role: p.role, x: Math.round(p.x), y: Math.round(p.y) }));
  },
  get stats() {
    return world.stats;
  },
};

let currentScreen = SCREEN_TITLE;

function runShot(name) {
  const scene = stageShot(name, world);
  currentScreen = scene.screen;
  let painted = 0;
  function paint() {
    renderer.draw(world, currentScreen, world.controlled, readBest());
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas, () => audio.unlock());
  let best = readBest();
  let accumulator = 0;
  let last = performance.now();

  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world.reset();
    accumulator = 0;
    currentScreen = SCREEN_PLAY;
    audio.whistle(1);
    audio.click();
    announce('Bermain. Senja FC lawan Bulan FC, 2 menit.');
  }

  function endGame() {
    currentScreen = SCREEN_OVER;
    saveBest();
    best = readBest();
    announce(`Peluit akhir. Skor ${world.match.home}-${world.match.away}.`);
  }

  // The frame's one-shot actions are taken once here and shared: the
  // screen keys (pause, restart, mute) and the play keys (pass, shoot).
  function handleActions(actions) {
    if (actions & ACTION_MUTE) {
      const muted = audio.toggleMute();
      announce(muted ? 'Suara mati.' : 'Suara hidup.');
    }
    if (actions & ACTION_CONFIRM && (currentScreen === SCREEN_TITLE || currentScreen === SCREEN_OVER)) {
      startGame();
      return;
    }
    if (actions & ACTION_RESTART && currentScreen === SCREEN_OVER) {
      startGame();
      return;
    }
    if (actions & ACTION_PAUSE && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Jeda.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && currentScreen === SCREEN_PAUSED) {
      currentScreen = SCREEN_PLAY;
      announce('Bermain.');
    }
  }

  // One-shot play actions pressed while the whistle has not blown yet
  // (kick-off, celebration) wait here and fire on the first play step,
  // instead of being swallowed by the phase's early return.
  let pendingPlayActions = 0;

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    const actions = input.takeActions();
    handleActions(actions);
    if (currentScreen === SCREEN_PLAY) {
      let playActions = 0;
      if (world.match.phase === PHASE_PLAY) {
        playActions = actions | pendingPlayActions;
        pendingPlayActions = 0;
      } else {
        pendingPlayActions |= actions & (ACTION_PASS | ACTION_SHOOT);
      }
      const dir = input.direction();
      const mouse = input.mouse();
      const mouseWorld = mouse.inside ? renderer.toWorld(mouse.x, mouse.y) : null;
      const controlled = world.controlled;
      const aimAngle = mouseWorld ? Math.atan2(mouseWorld.y - controlled.y, mouseWorld.x - controlled.x) : controlled.facing;
      const aimY = mouseWorld ? Math.max(-1, Math.min(1, (mouseWorld.y - pitch.centreY) / (pitch.goalBottom - pitch.goalTop) * 2)) : 0;
      while (accumulator >= STEP && currentScreen === SCREEN_PLAY) {
        world.step(
          {
            dirX: dir.x,
            dirY: dir.y,
            sprint: input.sprinting,
            pass: !!(playActions & ACTION_PASS),
            shoot: !!(playActions & ACTION_SHOOT),
            aimAngle,
            aimY,
          },
          STEP,
        );
        accumulator -= STEP;
        if (world.match.phase === PHASE_OVER) {
          endGame();
          break;
        }
      }
      if (currentScreen !== SCREEN_PLAY) accumulator = 0;
    } else {
      accumulator = 0;
    }
    renderer.draw(world, currentScreen, world.controlled, best);
  }

  // Leaving the tab pauses a running game rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && currentScreen === SCREEN_PLAY) {
      currentScreen = SCREEN_PAUSED;
      announce('Jeda.');
    }
  });

  announce('Liga Senja. Tekan Spasi atau klik untuk mulai.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
