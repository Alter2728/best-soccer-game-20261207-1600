// The stadium: mown stripes, chalk lines, centre circle, penalty boxes, goals with
// nets, and the crowd in the stands, who jump when a goal goes in.
import { GOAL, PITCH } from './config.js';

const CENTRE = { x: PITCH.x + PITCH.width / 2, y: PITCH.y + PITCH.height / 2 };

function drawGoal(ctx, left) {
  const x = left ? PITCH.x - GOAL.depth : PITCH.x + PITCH.width;
  const top = CENTRE.y - GOAL.halfWidth;
  const bottom = CENTRE.y + GOAL.halfWidth;
  ctx.fillStyle = 'rgba(255,255,255,0.10)';
  ctx.fillRect(left ? x : PITCH.x + PITCH.width, top, GOAL.depth, GOAL.halfWidth * 2);
  // Net mesh.
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 6; i += 1) {
    const y = top + (i / 6) * GOAL.halfWidth * 2;
    ctx.beginPath();
    ctx.moveTo(left ? x : PITCH.x + PITCH.width, y);
    ctx.lineTo(left ? PITCH.x : PITCH.x + PITCH.width + GOAL.depth, y);
    ctx.stroke();
  }
  for (let i = 0; i <= 3; i += 1) {
    const gx = left ? x + (i / 3) * GOAL.depth : PITCH.x + PITCH.width + (i / 3) * GOAL.depth;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath();
  ctx.arc(PITCH.x + (left ? 0 : PITCH.width), top, GOAL.postRadius, 0, Math.PI * 2);
  ctx.arc(PITCH.x + (left ? 0 : PITCH.width), bottom, GOAL.postRadius, 0, Math.PI * 2);
  ctx.fill();
}

export function drawCrowd(ctx, state, now) {
  const excite = state.crowdExcite;
  for (const dot of state.crowd) {
    const jump = excite > 0 ? Math.abs(Math.sin(now * 9 + dot.phase)) * 7 * excite : 0;
    ctx.fillStyle = dot.colour;
    ctx.globalAlpha = 0.9;
    ctx.beginPath();
    ctx.arc(dot.x, dot.y - jump, 3.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

export function drawPitch(ctx, state, now) {
  // Surround: dark stands.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, 1280, 720);
  // Mown stripes.
  const stripes = 12;
  for (let i = 0; i < stripes; i += 1) {
    ctx.fillStyle = i % 2 === 0 ? '#2f9e44' : '#2b8a3e';
    ctx.fillRect(PITCH.x + (i * PITCH.width) / stripes, PITCH.y, PITCH.width / stripes, PITCH.height);
  }
  // Chalk lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 3;
  ctx.strokeRect(PITCH.x, PITCH.y, PITCH.width, PITCH.height);
  ctx.beginPath();
  ctx.moveTo(CENTRE.x, PITCH.y);
  ctx.lineTo(CENTRE.x, PITCH.y + PITCH.height);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(CENTRE.x, CENTRE.y, 5, 0, Math.PI * 2);
  ctx.fillStyle = '#f8fafc';
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const left of [true, false]) {
    const boxW = 150;
    const boxH = 300;
    const sixW = 62;
    const sixH = 170;
    const bx = left ? PITCH.x : PITCH.x + PITCH.width - boxW;
    ctx.strokeRect(bx, CENTRE.y - boxH / 2, boxW, boxH);
    const sx = left ? PITCH.x : PITCH.x + PITCH.width - sixW;
    ctx.strokeRect(sx, CENTRE.y - sixH / 2, sixW, sixH);
    // Penalty spot and arc.
    const spotX = left ? PITCH.x + 108 : PITCH.x + PITCH.width - 108;
    ctx.beginPath();
    ctx.arc(spotX, CENTRE.y, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(spotX, CENTRE.y, 62, left ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, left ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, start] of [
    [PITCH.x, PITCH.y, 0],
    [PITCH.x + PITCH.width, PITCH.y, Math.PI / 2],
    [PITCH.x + PITCH.width, PITCH.y + PITCH.height, Math.PI],
    [PITCH.x, PITCH.y + PITCH.height, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 18, start, start + Math.PI / 2);
    ctx.stroke();
  }
  drawGoal(ctx, true);
  drawGoal(ctx, false);
  drawCrowd(ctx, state, now);
}
