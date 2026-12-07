// Team AI: teammates hold shape and offer runs, opponents press the carrier, mark
// and shoot, and goalkeepers guard their line and dive at shots. The human team
// gets the same brains for its four uncontrolled players.
import { AI, BALL, GOAL, PITCH, STEP } from './config.js';
import { kickBall, movePlayer, passBall } from './physics.js';

const CENTRE_Y = PITCH.y + PITCH.height / 2;

function ownGoalX(team) {
  return team === 0 ? PITCH.x : PITCH.x + PITCH.width;
}

function attackGoalX(team) {
  return team === 0 ? PITCH.x + PITCH.width : PITCH.x;
}

function clampToPitch(x, y) {
  return {
    x: Math.max(PITCH.x + 12, Math.min(PITCH.x + PITCH.width - 12, x)),
    y: Math.max(PITCH.y + 12, Math.min(PITCH.y + PITCH.height - 12, y)),
  };
}

/** Where an outfield player should be: press, support, mark, or hold shape. */
function targetSpot(state, player) {
  const ball = state.ball;
  const hasBall = ball.owner !== null && ball.owner.team === player.team;
  const ballX = ball.x;
  const ballY = ball.y;
  const dir = player.team === 0 ? 1 : -1;
  if (hasBall) {
    // Offer a run: push up-field and wide of the carrier, never crowd the ball.
    const lane = player.index % 2 === 0 ? -1 : 1;
    const spot = clampToPitch(
      ballX + dir * (90 + player.index * 55),
      ballY + lane * AI.supportSpread * (player.index === 3 ? 0.4 : 1),
    );
    if (Math.hypot(spot.x - ballX, spot.y - ballY) < 70) spot.x += dir * 90;
    return spot;
  }
  if (ball.owner && ball.owner.team !== player.team) {
    // Defending: the two nearest outfielders press, the rest drop goal-side.
    const mates = state.players
      .filter((p) => p.team === player.team && p.role !== 'GK')
      .sort((a, b) => Math.hypot(a.x - ballX, a.y - ballY) - Math.hypot(b.x - ballX, b.y - ballY));
    const pressing = mates[0] === player || mates[1] === player;
    if (pressing) return clampToPitch(ballX, ballY);
    return clampToPitch(player.homeX + dir * -40, player.homeY + (ballY - player.homeY) * 0.35);
  }
  // Loose ball: the nearest player chases it, the rest hold shape.
  const mates = state.players.filter((p) => p.team === player.team && p.role !== 'GK');
  const nearest = mates.sort((a, b) => Math.hypot(a.x - ballX, a.y - ballY) - Math.hypot(b.x - ballX, b.y - ballY))[0];
  if (nearest === player) return clampToPitch(ballX, ballY);
  return clampToPitch(player.homeX, player.homeY + (ballY - player.homeY) * 0.25);
}

/** The carrier's brain: dribble up-field, shoot in range, pass when pressed. */
function carrierDecision(state, player, dt) {
  const ball = state.ball;
  const goalX = attackGoalX(player.team);
  const goalY = CENTRE_Y;
  const distGoal = Math.hypot(goalX - ball.x, goalY - ball.y);
  const pressed = state.players.some(
    (foe) => foe.team !== player.team && Math.hypot(foe.x - ball.x, foe.y - ball.y) < 60,
  );
  player.shootTimer = (player.shootTimer ?? 0) - dt;
  player.passTimer = (player.passTimer ?? 0) - dt;
  if (distGoal < AI.shootRange && player.shootTimer <= 0) {
    const aimY = goalY + (state.random() - 0.5) * (GOAL.halfWidth * 1.4);
    player.shootTimer = AI.shootCooldownSeconds;
    return kickBall(state, player, goalX, aimY, BALL.shotBase + 260, BALL.shotRiseBase + 90);
  }
  if (pressed && player.passTimer <= 0) {
    player.passTimer = AI.passCooldownSeconds;
    const aimX = ball.x + (goalX - ball.x) * 0.5;
    return passBall(state, player, aimX, ball.y + (state.random() - 0.5) * 220);
  }
  const dx = goalX - ball.x;
  const dy = goalY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  const avoidY = ball.y < PITCH.y + 70 ? 1 : ball.y > PITCH.y + PITCH.height - 70 ? -1 : 0;
  movePlayer(player, dx / length, dy / length + avoidY * 0.5, distGoal > 320, dt);
  return 0;
}

/** Goalkeeper: shuffle along the line with the ball, dive at fast shots. */
function keeperBrain(state, player, dt) {
  const ball = state.ball;
  const goalX = ownGoalX(player.team);
  const dir = player.team === 0 ? 1 : -1;
  const lineX = goalX + dir * 14;
  const ballComing = ball.owner === null && Math.hypot(ball.vx, ball.vy) > 320;
  const towardGoal = ballComing && ((player.team === 0 && ball.vx < 0) || (player.team === 1 && ball.vx > 0));
  if (towardGoal) {
    // Dive: cut across the line to where the ball will cross it.
    const timeToGoal = Math.abs((goalX - ball.x) / (ball.vx || 1));
    const crossY = ball.y + ball.vy * timeToGoal;
    const dx = lineX - player.x;
    const dy = crossY - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 4) movePlayer(player, dx / dist, dy / dist, true, dt);
    return 0;
  }
  const guardY = CENTRE_Y + (ball.y - CENTRE_Y) * 0.45;
  const dx = lineX - player.x;
  const dy = guardY - player.y;
  if (Math.hypot(dx, dy) > 6) movePlayer(player, dx, dy, false, dt);
  else {
    player.vx = 0;
    player.vy = 0;
  }
  return 0;
}

/** One AI step for every player the human is not driving. `controlled` is an index. */
export function stepAi(state, controlled, dt) {
  let events = 0;
  for (const player of state.players) {
    const globalIndex = player.team * 5 + player.index;
    if (player.team === 0 && globalIndex === controlled) continue;
    if (player.role === 'GK') {
      events |= keeperBrain(state, player, dt);
      continue;
    }
    if (state.ball.owner === player) {
      events |= carrierDecision(state, player, dt);
      continue;
    }
    const spot = targetSpot(state, player);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist > 8) {
      const chasing = state.ball.owner === null || (state.ball.owner && state.ball.owner.team !== player.team);
      movePlayer(player, dx / dist, dy / dist, chasing && dist > 120, dt);
    } else {
      player.vx *= 0.9;
      player.vy *= 0.9;
    }
  }
  return events;
}

export { STEP };
