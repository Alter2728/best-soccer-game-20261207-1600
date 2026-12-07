// Players, the ball and the celebration: kit colours, shirt numbers, the ring and
// stamina bar on the player you drive, the aim line and shot-power meter, the
// ball's shadow shrinking as it rises, and goal confetti.
import { BALL, BALL_RADIUS, GOAL, PITCH, PLAYER, TEAMS } from './config.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

function drawPlayer(ctx, player, controlled, now) {
  const team = TEAMS[player.team];
  const isControlled = controlled === player.team * 5 + player.index;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(player.x, player.y + 12, 13, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Control ring and direction tick.
  if (isControlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(player.x, player.y, 21 + Math.sin(now * 4) * 1.5, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: kit circle with trim ring and shirt number.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(player.x, player.y, 15, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 2.5;
  ctx.stroke();
  // Head.
  ctx.fillStyle = '#f1c27d';
  ctx.beginPath();
  ctx.arc(player.x, player.y - 4, 6.5, 0, Math.PI * 2);
  ctx.fill();
  // Number.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(player.number), player.x, player.y + 6);
  // Role tag for the keeper.
  if (player.role === 'GK') {
    ctx.fillStyle = '#fde047';
    ctx.font = 'bold 9px system-ui, sans-serif';
    ctx.fillText('GK', player.x, player.y - 24);
  }
  // Stamina bar under the controlled player.
  if (isControlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(player.x - 20, player.y + 22, 40, 6);
    ctx.fillStyle = player.stamina > 30 ? '#4ade80' : '#f87171';
    ctx.fillRect(player.x - 19, player.y + 23, 38 * (player.stamina / PLAYER.staminaMax), 4);
  }
}

export function drawPlayers(ctx, state, now) {
  // Aim line and power meter while the human charges a shot.
  const controlled = state.players[state.controlled];
  if (state.screen === 'play' && controlled) {
    const aim = state.aim;
    ctx.strokeStyle = 'rgba(253,224,71,0.85)';
    ctx.lineWidth = 2;
    ctx.setLineDash([6, 6]);
    ctx.beginPath();
    ctx.moveTo(controlled.x, controlled.y);
    ctx.lineTo(aim.x, aim.y);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.fillStyle = '#fde047';
    ctx.beginPath();
    ctx.arc(aim.x, aim.y, 4, 0, Math.PI * 2);
    ctx.fill();
    if (state.charging) {
      ctx.fillStyle = 'rgba(0,0,0,0.5)';
      ctx.fillRect(controlled.x - 30, controlled.y - 42, 60, 8);
      ctx.fillStyle = state.charge > 0.66 ? '#f87171' : '#fde047';
      ctx.fillRect(controlled.x - 29, controlled.y - 41, 58 * state.charge, 6);
    }
  }
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const player of ordered) drawPlayer(ctx, player, state.controlled, now);
}

export function drawBall(ctx, state) {
  const ball = state.ball;
  const speed = Math.hypot(ball.vx, ball.vy);
  // Motion trail so a fast ball reads at a glance.
  if (speed > 380) {
    const steps = 4;
    for (let i = steps; i >= 1; i -= 1) {
      const t = (i / steps) * 0.09;
      ctx.fillStyle = `rgba(248,250,252,${0.16 * (1 - i / steps) + 0.05})`;
      ctx.beginPath();
      ctx.arc(ball.x - ball.vx * t, ball.y - ball.vy * t - ball.z * 0.9 * (1 - i / steps), BALL_RADIUS * (1 - i * 0.12), 0, Math.PI * 2);
      ctx.fill();
    }
  }
  const heightScale = 1 - Math.min(0.45, ball.z / 220);
  // Shadow on the grass, shrinking as the ball rises.
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, BALL_RADIUS * heightScale, (BALL_RADIUS * heightScale) / 2.4, 0, 0, Math.PI * 2);
  ctx.fill();
  const drawY = ball.y - ball.z * 0.9;
  const radius = BALL_RADIUS * (1 + Math.min(0.25, ball.z / 400));
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#0f172a';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Patches so the ball reads at speed.
  ctx.fillStyle = '#0f172a';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, radius * 0.38, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x - radius * 0.55, drawY - radius * 0.4, radius * 0.22, 0, Math.PI * 2);
  ctx.arc(ball.x + radius * 0.55, drawY + radius * 0.35, radius * 0.22, 0, Math.PI * 2);
  ctx.fill();
}

export function drawConfetti(ctx, state) {
  for (const piece of state.confetti) {
    ctx.save();
    ctx.translate(piece.x, piece.y);
    ctx.rotate(piece.rotation);
    ctx.fillStyle = piece.colour;
    ctx.fillRect(-4, -2.5, 8, 5);
    ctx.restore();
  }
}

export function spawnConfetti(state) {
  const colours = ['#fde047', '#f97316', '#14b8a6', '#f8fafc', '#38bdf8', '#f472b6'];
  state.confetti = [];
  for (let i = 0; i < 140; i += 1) {
    state.confetti.push({
      x: PITCH.x + state.random() * PITCH.width,
      y: PITCH.y + state.random() * PITCH.height * 0.6,
      vx: (state.random() - 0.5) * 60,
      vy: 40 + state.random() * 90,
      rotation: state.random() * Math.PI * 2,
      colour: colours[i % colours.length],
    });
  }
}

export { CENTRE_Y, GOAL };
