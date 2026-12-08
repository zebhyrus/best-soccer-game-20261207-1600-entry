// Drawing only: the match state and the current screen in, pixels out.
// The 1280x720 playfield is scaled to fit the window and centred. Flat
// shapes and canvas text: the pitch, the stands, the players, the ball,
// the scoreboard, and the panels. Nothing here changes the game.
import { FIELD, GOAL, PALETTE, PITCH, TEAMS } from './config.js';
import { pitch } from './pitch.js';
import { fanJump } from './crowd.js';
import { clockText, scoreText } from './scoreboard.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const STRIPES = 10;

function cachedLabel(prefix) {
  let value = null;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0, ratio: 1 };
  const fonts = new Map();
  const scoreLabel = cachedLabel('');

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    view.ratio = ratio;
    canvas.width = Math.round(window.innerWidth * ratio);
    canvas.height = Math.round(window.innerHeight * ratio);
    view.scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    view.x = (canvas.width - FIELD.width * view.scale) / 2;
    view.y = (canvas.height - FIELD.height * view.scale) / 2;
  }

  /** Convert a CSS-pixel mouse position over the canvas to playfield coordinates. */
  function toWorld(cssX, cssY) {
    return {
      x: (cssX * view.ratio - view.x) / view.scale,
      y: (cssY * view.ratio - view.y) / view.scale,
    };
  }

  function text(value, x, y, size, color, align, weight) {
    const key = `${size}:${weight || ''}`;
    if (!fonts.has(key)) fonts.set(key, `${weight || ''} ${size}px ${'system-ui, -apple-system, "Segoe UI", sans-serif'}`);
    context.font = fonts.get(key);
    context.fillStyle = color;
    context.textAlign = align || 'left';
    context.fillText(value, x, y);
  }

  function drawStands(crowd) {
    context.fillStyle = PALETTE.standTop;
    context.fillRect(0, 0, FIELD.width, 84);
    context.fillStyle = PALETTE.standBottom;
    context.fillRect(0, 648, FIELD.width, 72);
    for (const fan of crowd.fans) {
      const jump = fanJump(crowd, fan);
      context.fillStyle = fan.colour;
      context.beginPath();
      context.arc(fan.x, fan.y - jump * 9, fan.size, 0, Math.PI * 2);
      context.fill();
      if (fan.flag) {
        context.strokeStyle = '#e8e4d8';
        context.lineWidth = 1.5;
        context.beginPath();
        context.moveTo(fan.x, fan.y - jump * 9 - fan.size);
        context.lineTo(fan.x, fan.y - jump * 9 - fan.size - 12);
        context.stroke();
        context.fillStyle = fan.colour;
        context.beginPath();
        context.moveTo(fan.x, fan.y - jump * 9 - fan.size - 12);
        context.lineTo(fan.x + 11, fan.y - jump * 9 - fan.size - 8);
        context.lineTo(fan.x, fan.y - jump * 9 - fan.size - 4);
        context.closePath();
        context.fill();
      }
    }
    // Floodlight glow at the corners, for the dusk-tournament feel.
    for (const lx of [40, FIELD.width - 40]) {
      const glow = context.createRadialGradient(lx, 10, 4, lx, 10, 90);
      glow.addColorStop(0, 'rgba(255, 230, 150, 0.55)');
      glow.addColorStop(1, 'rgba(255, 230, 150, 0)');
      context.fillStyle = glow;
      context.fillRect(lx - 90, 0, 180, 90);
      context.fillStyle = '#ffe696';
      context.fillRect(lx - 14, 4, 28, 6);
    }
  }

  function drawPitch() {
    for (let i = 0; i < STRIPES; i += 1) {
      context.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      context.fillRect(PITCH.x + (PITCH.width / STRIPES) * i, PITCH.y, PITCH.width / STRIPES + 1, PITCH.height);
    }
    context.strokeStyle = PALETTE.line;
    context.lineWidth = 3;
    context.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
    // Halfway line and centre circle.
    context.beginPath();
    context.moveTo(pitch.centreX, PITCH.y);
    context.lineTo(pitch.centreX, PITCH.y + PITCH.height);
    context.stroke();
    context.beginPath();
    context.arc(pitch.centreX, pitch.centreY, 70, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = PALETTE.line;
    context.beginPath();
    context.arc(pitch.centreX, pitch.centreY, 4, 0, Math.PI * 2);
    context.fill();
    // Penalty boxes, goal boxes, spots and arcs, both ends.
    for (const side of [0, 1]) {
      const left = side === 0;
      const boxX = left ? PITCH.x : PITCH.x + PITCH.width - 150;
      const goalBoxX = left ? PITCH.x : PITCH.x + PITCH.width - 70;
      context.strokeRect(boxX, pitch.centreY - 150, 150, 300);
      context.strokeRect(goalBoxX, pitch.centreY - 95, 70, 190);
      const spotX = left ? PITCH.x + 105 : PITCH.x + PITCH.width - 105;
      context.beginPath();
      context.arc(spotX, pitch.centreY, 4, 0, Math.PI * 2);
      context.fill();
      const arcX = left ? PITCH.x + 150 : PITCH.x + PITCH.width - 150;
      context.beginPath();
      context.arc(arcX, pitch.centreY, 55, left ? -Math.PI / 3 : Math.PI - Math.PI / 3, left ? Math.PI / 3 : Math.PI + Math.PI / 3);
      context.stroke();
      // Corner arcs.
      for (const cy of [PITCH.y, PITCH.y + PITCH.height]) {
        const cx = left ? PITCH.x : PITCH.x + PITCH.width;
        context.beginPath();
        context.arc(cx, cy, 18, 0, Math.PI * 2);
        context.stroke();
      }
    }
  }

  function drawGoals() {
    for (const side of [0, 1]) {
      const left = side === 0;
      const goalX = left ? PITCH.x : PITCH.x + PITCH.width;
      const outerX = left ? goalX - GOAL.depth : goalX;
      // Net.
      context.fillStyle = 'rgba(245, 245, 240, 0.16)';
      context.fillRect(outerX, pitch.goalTop, GOAL.depth, GOAL.mouth);
      context.strokeStyle = 'rgba(245, 245, 240, 0.7)';
      context.lineWidth = 1;
      for (let i = 1; i < 4; i += 1) {
        const y = pitch.goalTop + (GOAL.mouth / 4) * i;
        context.beginPath();
        context.moveTo(outerX, y);
        context.lineTo(outerX + GOAL.depth, y);
        context.stroke();
      }
      for (let i = 1; i < 3; i += 1) {
        const x = outerX + (GOAL.depth / 3) * i;
        context.beginPath();
        context.moveTo(x, pitch.goalTop);
        context.lineTo(x, pitch.goalBottom);
        context.stroke();
      }
      // Frame and posts.
      context.strokeStyle = PALETTE.goalNet;
      context.lineWidth = 4;
      context.strokeRect(outerX, pitch.goalTop, GOAL.depth, GOAL.mouth);
      context.fillStyle = '#ffffff';
      for (const py of [pitch.goalTop, pitch.goalBottom]) {
        context.beginPath();
        context.arc(goalX, py, GOAL.post, 0, Math.PI * 2);
        context.fill();
      }
    }
  }

  function drawPlayer(player, controlled) {
    const team = TEAMS[player.team];
    const r = player.role === 'GK' ? 15 : 13;
    // Shadow on the grass.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(player.x + 3, player.y + r * 0.75, r, r * 0.42, 0, 0, Math.PI * 2);
    context.fill();
    if (controlled) {
      context.strokeStyle = '#ffffff';
      context.lineWidth = 3;
      context.beginPath();
      context.arc(player.x, player.y, r + 6, 0, Math.PI * 2);
      context.stroke();
      context.fillStyle = PALETTE.gold;
      context.beginPath();
      context.moveTo(player.x, player.y - r - 18);
      context.lineTo(player.x - 7, player.y - r - 28);
      context.lineTo(player.x + 7, player.y - r - 28);
      context.closePath();
      context.fill();
    }
    // Body: shirt circle, shorts band, number, facing tick.
    context.fillStyle = team.shirt;
    context.beginPath();
    context.arc(player.x, player.y, r, 0, Math.PI * 2);
    context.fill();
    context.fillStyle = team.shorts;
    context.beginPath();
    context.arc(player.x, player.y + r * 0.45, r * 0.72, 0, Math.PI);
    context.fill();
    context.strokeStyle = team.shirtDark;
    context.lineWidth = 2;
    context.beginPath();
    context.arc(player.x, player.y, r, 0, Math.PI * 2);
    context.stroke();
    context.fillStyle = '#ffffff';
    context.font = `bold 11px system-ui, sans-serif`;
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.fillText(String(player.number), player.x, player.y - 1);
    context.textBaseline = 'alphabetic';
    context.strokeStyle = 'rgba(255,255,255,0.85)';
    context.lineWidth = 2.5;
    context.beginPath();
    context.moveTo(player.x + Math.cos(player.facing) * r * 0.6, player.y + Math.sin(player.facing) * r * 0.6);
    context.lineTo(player.x + Math.cos(player.facing) * (r + 7), player.y + Math.sin(player.facing) * (r + 7));
    context.stroke();
    if (player.role === 'GK') {
      text('GK', player.x, player.y + r + 13, 10, '#ffffff', 'center');
    }
  }

  function drawBall(ball) {
    // Motion streak when the ball is flying.
    for (let i = 0; i < ball.trail.length; i += 1) {
      const spot = ball.trail[i];
      context.fillStyle = `rgba(255,255,255,${0.22 - i * 0.03})`;
      context.beginPath();
      context.arc(spot.x, spot.y, ball.radius * (1 - i * 0.09), 0, Math.PI * 2);
      context.fill();
    }
    // Shadow stays on the grass; the ball rises above it.
    context.fillStyle = PALETTE.shadow;
    context.beginPath();
    context.ellipse(ball.x, ball.y + 4, ball.radius * 0.9, ball.radius * 0.45, 0, 0, Math.PI * 2);
    context.fill();
    const by = ball.y - ball.z;
    const br = ball.radius + ball.z * 0.02;
    context.fillStyle = PALETTE.ball;
    context.beginPath();
    context.arc(ball.x, by, br, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = '#c8c8c8';
    context.lineWidth = 1;
    context.stroke();
    context.fillStyle = PALETTE.ballMark;
    context.beginPath();
    context.arc(ball.x - 2, by - 2, 2.4, 0, Math.PI * 2);
    context.fill();
    context.beginPath();
    context.arc(ball.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
    context.fill();
  }

  function drawScoreboard(match, timeLeft) {
    const w = 420;
    const h = 46;
    const x = (FIELD.width - w) / 2;
    const y = 8;
    context.fillStyle = 'rgba(16, 20, 14, 0.88)';
    context.fillRect(x, y, w, h);
    context.fillStyle = PALETTE.home;
    context.fillRect(x, y, 8, h);
    context.fillStyle = PALETTE.away;
    context.fillRect(x + w - 8, y, 8, h);
    context.textBaseline = 'middle';
    text(scoreLabel(scoreText(match)), FIELD.width / 2 - 30, y + h / 2 + 1, 24, PALETTE.text, 'center', 'bold');
    text(clockText(match), x + w - 62, y + h / 2 + 1, 22, PALETTE.gold, 'center', 'bold');
    context.textBaseline = 'alphabetic';
    text('LIGA SENJA', x + 16, y + h + 16, 12, PALETTE.muted, 'left', 'bold');
    if (timeLeft <= 10 && match.phase === 'play') {
      text('WAKTU HAMPIR HABIS', FIELD.width / 2, y + h + 16, 12, '#ff8a7a', 'center', 'bold');
    }
  }

  function drawStaminaBar(player) {
    if (!player) return;
    const w = 190;
    const h = 12;
    const x = 96;
    const y = 690;
    context.fillStyle = 'rgba(16, 20, 14, 0.85)';
    context.fillRect(x - 8, y - 18, w + 16, 30);
    text('STAMINA', x, y - 4, 11, PALETTE.muted, 'left', 'bold');
    context.fillStyle = '#333d2c';
    context.fillRect(x, y, w, h);
    const frac = player.stamina.value / 100;
    context.fillStyle = player.stamina.exhausted ? '#e5534b' : frac < 0.3 ? '#ffb020' : '#7ed957';
    context.fillRect(x, y, w * frac, h);
    if (player.sprinting) text('SPRINT', x + w + 10, y + h - 1, 11, PALETTE.gold, 'left', 'bold');
  }

  function drawHints() {
    text('WASD / Panah gerak  •  Shift sprint  •  Klik / X operan (arah mouse)  •  Spasi tembak  •  P jeda  •  M suara', FIELD.width - 100, 702, 12, PALETTE.muted, 'right');
  }

  function drawGoalBanner(match, phaseTime) {
    const pop = phaseTime < 0.25 ? 0.6 + (phaseTime / 0.25) * 0.4 : 1;
    const size = Math.round(92 * pop);
    context.save();
    context.translate(FIELD.width / 2, 330);
    context.textAlign = 'center';
    context.textBaseline = 'middle';
    context.font = `bold ${size}px system-ui, sans-serif`;
    context.lineWidth = 10;
    context.strokeStyle = 'rgba(20, 16, 0, 0.9)';
    context.strokeText('GOOOL!', 0, 0);
    context.fillStyle = PALETTE.gold;
    context.fillText('GOOOL!', 0, 0);
    context.restore();
    const scorer = match.lastScorer === 'home' ? 'SENJA FC' : 'BULAN FC';
    context.textBaseline = 'middle';
    text(`${scorer} mencetak gol!  ${scoreText(match)}`, FIELD.width / 2, 400, 26, PALETTE.text, 'center', 'bold');
    context.textBaseline = 'alphabetic';
  }

  function drawPanel(title, lines, prompt, accent) {
    const width = 640;
    const height = 150 + lines.length * 32;
    const x = (FIELD.width - width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = 'rgba(16, 20, 14, 0.94)';
    context.fillRect(x, y, width, height);
    context.strokeStyle = accent || PALETTE.panelEdge;
    context.lineWidth = 3;
    context.strokeRect(x, y, width, height);
    context.textBaseline = 'alphabetic';
    text(title, FIELD.width / 2, y + 72, 46, PALETTE.text, 'center', 'bold');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + 118 + index * 32, 20, PALETTE.muted, 'center');
    }
    text(prompt, FIELD.width / 2, y + height - 26, 20, PALETTE.gold, 'center', 'bold');
  }

  /** Paint one frame: stands, pitch, goals, players, ball, HUD, then the screen's panel. */
  function draw(world, screen, controlled, best) {
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    drawStands(world.crowd);
    drawPitch();
    drawGoals();
    for (const key of ['away', 'home']) {
      for (const player of world.teams[key]) drawPlayer(player, player === controlled);
    }
    drawBall(world.ball);
    drawScoreboard(world.match, world.match.duration - world.match.clock);
    drawStaminaBar(controlled);
    drawHints();
    if (world.match.phase === 'goal') drawGoalBanner(world.match, world.match.phaseTime);
    if (screen === SCREEN_TITLE) {
      drawPanel('LIGA SENJA', [
        'Turnamen kampung di bawah lampu senja.',
        'Senja FC lawan Bulan FC, 2 menit, pemenang diumumkan.',
        'Operan membangun serangan, sprint menguras stamina.',
        `Skor terbaik di browser ini: ${best}`,
      ], 'Tekan Spasi atau klik untuk mulai');
    } else if (screen === SCREEN_PAUSED) {
      drawPanel('JEDA', ['Pertandingan menunggu. Stamina pulih saat jeda.'], 'Tekan P untuk lanjut');
    } else if (screen === SCREEN_OVER) {
      const match = world.match;
      const lines = [
        `Skor akhir: SENJA ${match.home} - ${match.away} BULAN`,
        match.winner === 'draw'
          ? 'Imbang! Kedua tim sama kuat malam ini.'
          : match.winner === 'home'
            ? 'SENJA FC MENANG! Juara Liga Senja malam ini.'
            : 'BULAN FC MENANG! Senja harus coba lagi besok.',
        `Pertandingan ${match.duration < 60 ? `${match.duration} detik` : `${Math.floor(match.duration / 60)} menit`}, ${match.home + match.away} gol tercipta.`,
      ];
      drawPanel('PELUIT AKHIR', lines, 'Tekan R untuk main lagi', match.winner === 'home' ? PALETTE.home : match.winner === 'away' ? PALETTE.away : PALETTE.panelEdge);
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return { draw, toWorld };
}
