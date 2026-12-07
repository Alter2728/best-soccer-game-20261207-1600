// Ball and player physics: dribbling, passing, shooting with elevation, post
// bounces, goal detection and tackles. One fixed step, no randomness here except
// the steal timer the caller already counts.
import { BALL, BALL_RADIUS, GOAL, PITCH, PLAYER, STEP } from './config.js';

export const EVENT_NONE = 0;
export const EVENT_GOAL_HOME = 1;
export const EVENT_GOAL_AWAY = 2;
export const EVENT_KICK = 4;
export const EVENT_POST = 8;
export const EVENT_TACKLE = 16;

const PITCH_CENTRE_Y = PITCH.y + PITCH.height / 2;

function clampSpeed(player, max) {
  const speed = Math.hypot(player.vx, player.vy);
  if (speed > max) {
    player.vx = (player.vx / speed) * max;
    player.vy = (player.vy / speed) * max;
  }
}

/** Move one player toward a direction, with sprint draining stamina. */
export function movePlayer(player, dx, dy, sprint, dt) {
  const length = Math.hypot(dx, dy);
  if (length > 0.01) {
    const nx = dx / length;
    const ny = dy / length;
    player.vx += nx * PLAYER.accel * dt;
    player.vy += ny * PLAYER.accel * dt;
    player.facing = Math.atan2(ny, nx);
  }
  const wantSprint = sprint && player.stamina > 1 && length > 0.01;
  const max = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  clampSpeed(player, max);
  player.sprinting = wantSprint;
  player.stamina = Math.max(
    0,
    Math.min(PLAYER.staminaMax, player.stamina + (wantSprint ? -PLAYER.staminaDrain : PLAYER.staminaRegen) * dt),
  );
  player.x += player.vx * dt;
  player.y += player.vy * dt;
  player.vx -= player.vx * PLAYER.friction * dt;
  player.vy -= player.vy * PLAYER.friction * dt;
  player.x = Math.max(PITCH.x - GOAL.depth - 4, Math.min(PITCH.x + PITCH.width + GOAL.depth + 4, player.x));
  player.y = Math.max(PITCH.y - 4, Math.min(PITCH.y + PITCH.height + 4, player.y));
  if (player.kickCooldown > 0) player.kickCooldown -= dt;
}

/** Kick the ball from `player` toward a point, with elevation for shots. */
export function kickBall(state, player, targetX, targetY, speed, rise) {
  const ball = state.ball;
  const dx = targetX - ball.x;
  const dy = targetY - ball.y;
  const length = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.passTarget = null;
  ball.vx = (dx / length) * speed;
  ball.vy = (dy / length) * speed;
  ball.vz = rise;
  ball.lastTouch = player.team * 5 + player.index;
  player.kickCooldown = 0.25;
  return EVENT_KICK;
}

/** Pass to the teammate best aligned with the aim direction from the carrier. */
export function passBall(state, carrier, aimX, aimY) {
  const dx = aimX - carrier.x;
  const dy = aimY - carrier.y;
  const aimLength = Math.hypot(dx, dy) || 1;
  const ax = dx / aimLength;
  const ay = dy / aimLength;
  let best = null;
  let bestScore = -2;
  for (const mate of state.players) {
    if (mate.team !== carrier.team || mate === carrier) continue;
    const mx = mate.x - carrier.x;
    const my = mate.y - carrier.y;
    const dist = Math.hypot(mx, my) || 1;
    const alignment = (mx / dist) * ax + (my / dist) * ay;
    const score = alignment * 2 - dist / 900;
    if (score > bestScore) {
      bestScore = score;
      best = mate;
    }
  }
  if (!best) return EVENT_NONE;
  const event = kickBall(state, carrier, best.x, best.y, BALL.passSpeed, 18);
  state.ball.passTarget = best;
  return event;
}

/** A defender who stays glued to the carrier wins the ball. */
export function tryTackle(state, carrier, dt) {
  if (carrier.tackleImmune > 0) return EVENT_NONE;
  for (const foe of state.players) {
    if (foe.team === carrier.team) continue;
    const dist = Math.hypot(foe.x - carrier.x, foe.y - carrier.y);
    if (dist < PLAYER.tackleRange) {
      foe.tackleTime += dt;
      if (foe.tackleTime >= PLAYER.tackleHoldSeconds) {
        foe.tackleTime = 0;
        state.ball.owner = foe;
        state.ball.lastTouch = foe.team * 5 + foe.index;
        return EVENT_TACKLE;
      }
    } else {
      foe.tackleTime = 0;
    }
  }
  return EVENT_NONE;
}

function postBounce(ball, postX, postY) {
  const dx = ball.x - postX;
  const dy = ball.y - postY;
  const dist = Math.hypot(dx, dy);
  const min = BALL_RADIUS + GOAL.postRadius;
  if (dist >= min || dist === 0) return EVENT_NONE;
  const nx = dx / dist;
  const ny = dy / dist;
  ball.x = postX + nx * min;
  ball.y = postY + ny * min;
  const dot = ball.vx * nx + ball.vy * ny;
  if (dot < 0) {
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;
    ball.vx *= 0.8;
    ball.vy *= 0.8;
    return EVENT_POST;
  }
  return EVENT_NONE;
}

/** Advance the ball one step: flight, bounce, posts, goal mouth, pickup. */
export function stepBall(state, dt) {
  const ball = state.ball;
  let events = EVENT_NONE;
  if (ball.owner) {
    const owner = ball.owner;
    ball.x = owner.x + Math.cos(owner.facing) * BALL.dribbleGap;
    ball.y = owner.y + Math.sin(owner.facing) * BALL.dribbleGap;
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return EVENT_NONE;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  if (ball.z > 0) ball.vz -= BALL.gravity * dt;
  if (ball.z <= 0) {
    ball.z = 0;
    if (ball.vz < -120) ball.vz = -ball.vz * 0.35;
    else ball.vz = 0;
  }
  const drag = Math.exp(-BALL.friction * dt);
  ball.vx *= drag;
  ball.vy *= drag;
  // Pass assist: a ball passed to a teammate bends toward them and settles at
  // their feet instead of rolling past, so build-up play actually works.
  if (ball.passTarget) {
    const target = ball.passTarget;
    const dx = target.x - ball.x;
    const dy = target.y - ball.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30) ball.passTarget = null;
    else {
      const steer = 0.35;
      const want = dist < 130 ? 190 : 460;
      ball.vx += ((dx / dist) * want - ball.vx) * steer * dt * 6;
      ball.vy += ((dy / dist) * want - ball.vy) * steer * dt * 6;
    }
  }

  // Goal mouths: inside the posts the ball crosses the line and scores.
  const topPost = PITCH_CENTRE_Y - GOAL.halfWidth;
  const bottomPost = PITCH_CENTRE_Y + GOAL.halfWidth;
  if (ball.x < PITCH.x - GOAL.depth && ball.y > topPost && ball.y < bottomPost && ball.z < 26) {
    return EVENT_GOAL_AWAY;
  }
  if (ball.x > PITCH.x + PITCH.width + GOAL.depth && ball.y > topPost && ball.y < bottomPost && ball.z < 26) {
    return EVENT_GOAL_HOME;
  }
  // Posts.
  events |= postBounce(ball, PITCH.x, topPost);
  events |= postBounce(ball, PITCH.x, bottomPost);
  events |= postBounce(ball, PITCH.x + PITCH.width, topPost);
  events |= postBounce(ball, PITCH.x + PITCH.width, bottomPost);
  // Pitch walls, except the goal mouths where the net catches it.
  const inMouth = ball.y > topPost && ball.y < bottomPost;
  if (ball.x - BALL_RADIUS < PITCH.x && !inMouth) {
    ball.x = PITCH.x + BALL_RADIUS;
    ball.vx = Math.abs(ball.vx) * 0.55;
  }
  if (ball.x + BALL_RADIUS > PITCH.x + PITCH.width && !inMouth) {
    ball.x = PITCH.x + PITCH.width - BALL_RADIUS;
    ball.vx = -Math.abs(ball.vx) * 0.55;
  }
  if (ball.y - BALL_RADIUS < PITCH.y) {
    ball.y = PITCH.y + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * 0.55;
  }
  if (ball.y + BALL_RADIUS > PITCH.y + PITCH.height) {
    ball.y = PITCH.y + PITCH.height - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * 0.55;
  }
  // Goalkeepers block fast balls with their body.
  for (const player of state.players) {
    if (player.role !== 'GK' || ball.owner) continue;
    const dx = ball.x - player.x;
    const dy = ball.y - player.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 24 && dist > 0 && ball.z < 24) {
      const nx = dx / dist;
      const ny = dy / dist;
      ball.x = player.x + nx * 24;
      ball.y = player.y + ny * 24;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 1.6 * dot * nx;
        ball.vy -= 1.6 * dot * ny;
        ball.vx *= 0.5;
        ball.vy *= 0.5;
        ball.vz = Math.max(ball.vz, 60);
      }
    }
  }
  // Pickup: a slow ball near a player who did not just kick it is controlled.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 520 && ball.z < 24) {
    for (const player of state.players) {
      if (player.kickCooldown > 0) continue;
      if (Math.hypot(player.x - ball.x, player.y - ball.y) < PLAYER.pickupRadius + 8) {
        ball.owner = player;
        ball.passTarget = null;
        ball.lastTouch = player.team * 5 + player.index;
        ball.vx = 0;
        ball.vy = 0;
        ball.vz = 0;
        player.tackleImmune = PLAYER.tackleImmuneSeconds;
        break;
      }
    }
  }
  return events;
}

export { STEP };
