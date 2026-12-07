// The scoreboard, clock and screens: the match bar on top, the GOAL banner, the
// title screen, the pause note and the full-time panel with the final score.
import { PITCH, TEAMS } from './config.js';
import { formatClock } from './state.js';

function panel(ctx, x, y, width, height, alpha = 0.92) {
  ctx.fillStyle = `rgba(15,23,42,${alpha})`;
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
}

export function drawScoreboard(ctx, state) {
  const cx = 640;
  panel(ctx, cx - 330, 8, 660, 48);
  ctx.textBaseline = 'middle';
  // Home side.
  ctx.fillStyle = TEAMS[0].colour;
  ctx.beginPath();
  ctx.arc(cx - 296, 32, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('HARBOR GULLS', cx - 278, 32);
  // Away side.
  ctx.fillStyle = TEAMS[1].colour;
  ctx.beginPath();
  ctx.arc(cx + 296, 32, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.textAlign = 'right';
  ctx.fillText('EMBER FOXES', cx + 278, 32);
  // Score in the middle-left, clock chip on the right of it.
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, cx - 46, 32);
  // Clock chip.
  ctx.fillStyle = 'rgba(253,224,71,0.16)';
  ctx.beginPath();
  ctx.roundRect(cx + 42, 14, 96, 36, 8);
  ctx.fill();
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 17px system-ui, sans-serif';
  const label = state.timeLeft <= 0 ? 'FULL TIME' : formatClock(state.timeLeft);
  ctx.fillText(label, cx + 90, 33);
}

export function drawHints(ctx, state) {
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(248,250,252,0.85)';
  const controlled = state.players[state.controlled];
  const stamina = controlled ? Math.round(controlled.stamina) : 100;
  ctx.fillText(
    `WASD / arrows move · mouse aims · hold click to shoot · Space pass · Shift sprint (stamina ${stamina}) · P pause · R restart · M ${state.muted ? 'unmute' : 'mute'}`,
    16,
    706,
  );
}

export function drawGoalBanner(ctx, state) {
  const progress = 1 - state.goalBanner / 2.6;
  const scale = progress < 0.15 ? 0.6 + (progress / 0.15) * 0.4 : 1;
  ctx.save();
  ctx.translate(640, 300);
  ctx.scale(scale, scale);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(15,23,42,0.9)';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#fde047';
  ctx.fillText('GOAL!', 0, 0);
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillStyle = '#f8fafc';
  const scorer = state.goalScorer === 0 ? TEAMS[0].name : TEAMS[1].name;
  ctx.fillText(`${scorer} score — ${state.score[0]} : ${state.score[1]}`, 0, 64);
  ctx.restore();
}

export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 320, 150, 640, 330, 0.95);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText('★  HARBOR CUP  ★', 640, 196);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('HARBOR GULLS', 640, 258);
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillStyle = '#94a3b8';
  ctx.fillText('—  vs  —', 640, 296);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 52px system-ui, sans-serif';
  ctx.fillText('EMBER FOXES', 640, 348);
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('5-a-side · 3-minute match · first to the final whistle wins', 640, 398);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('Press Enter or click to kick off', 640, 440);
}

export function drawFullTime(ctx, state) {
  ctx.fillStyle = 'rgba(2,6,23,0.6)';
  ctx.fillRect(0, 0, 1280, 720);
  panel(ctx, 340, 170, 600, 330, 0.96);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('FULL TIME', 640, 216);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, 640, 292);
  ctx.font = 'bold 22px system-ui, sans-serif';
  const winner =
    state.score[0] > state.score[1] ? 'HARBOR GULLS WIN!' : state.score[1] > state.score[0] ? 'EMBER FOXES WIN!' : "IT'S A DRAW!";
  ctx.fillStyle = state.score[0] === state.score[1] ? '#cbd5e1' : '#fde047';
  ctx.fillText(winner, 640, 352);
  ctx.fillStyle = '#cbd5e1';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Harbor Gulls vs Ember Foxes · 3-minute match', 640, 396);
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('Press R to play again', 640, 448);
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(2,6,23,0.5)';
  ctx.fillRect(0, 0, 1280, 720);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText('PAUSED', 640, 340);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillStyle = '#cbd5e1';
  ctx.fillText('Press Space or click to carry on', 640, 390);
}

export { PITCH };
