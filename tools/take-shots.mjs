// Live playtest + deterministic screenshots for Harbor Cup (Playwright).
// Serves game/ with the repo's serve.ts, plays the game with keyboard and mouse,
// then renders each shot from shots.json into screenshots/ as JPEG.
// Run: node tools/take-shots.mjs
import { chromium } from '/home/hatch/workspace/makefun/token-radar-01-shots-tmp/node_modules/playwright-core/index.mjs';
import { spawn } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const repo = join(here, '..');
const PORT = 8902;
const SHELL = '/home/hatch/.cache/ms-playwright/chromium_headless_shell-1255/chrome-headless-shell-linux64/chrome-headless-shell';

const shots = JSON.parse(readFileSync(join(repo, 'shots.json'), 'utf8'));

function sleep(ms) {
  return new Promise((r) => setTimeout(r, ms));
}

async function main() {
  const server = spawn('node', ['serve.ts', '--port', String(PORT)], { cwd: repo, stdio: 'ignore' });
  await sleep(1200);
  const browser = await chromium.launch({ executablePath: SHELL, args: ['--no-sandbox'] });
  const failures = [];
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
    const consoleErrors = [];
    const badRequests = [];
    const externalRequests = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => consoleErrors.push(String(err)));
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith(`http://localhost:${PORT}`) && !url.startsWith('data:')) externalRequests.push(url);
      if (req.failure()) badRequests.push(url);
    });

    // ---- live playtest ---------------------------------------------------
    await page.goto(`http://localhost:${PORT}/`, { waitUntil: 'load' });
    await sleep(1200);
    const check = async (label, fn) => {
      const ok = await page.evaluate(fn);
      console.log(`${ok ? 'PASS' : 'FAIL'} ${label}`);
      if (!ok) failures.push(label);
      return ok;
    };

    await check('title screen shows', () => window.__game && window.__game.screen() === 'title');
    await page.keyboard.press('Enter');
    await sleep(400);
    await check('Enter starts the match', () => window.__game.screen() === 'play');
    await check('kickoff: ball owned by a Gull', () => window.__game.state.ball.owner && window.__game.state.ball.owner.team === 0);

    // Move the controlled player with W for 1.5s.
    const before = await page.evaluate(() => ({ x: window.__game.state.players[window.__game.state.controlled].x, y: window.__game.state.players[window.__game.state.controlled].y }));
    await page.keyboard.down('KeyW');
    await sleep(1500);
    await page.keyboard.up('KeyW');
    const after = await page.evaluate(() => ({ x: window.__game.state.players[window.__game.state.controlled].x, y: window.__game.state.players[window.__game.state.controlled].y }));
    const moved = Math.hypot(after.x - before.x, after.y - before.y);
    console.log(`${moved > 30 ? 'PASS' : 'FAIL'} W moves the player (${Math.round(moved)}px)`);
    if (moved <= 30) failures.push('move');

    // Sprint drains stamina.
    const staminaBefore = await page.evaluate(() => window.__game.state.players[window.__game.state.controlled].stamina);
    await page.keyboard.down('ShiftLeft');
    await page.keyboard.down('KeyD');
    await sleep(1200);
    await page.keyboard.up('KeyD');
    await page.keyboard.up('ShiftLeft');
    const staminaAfter = await page.evaluate(() => window.__game.state.players[window.__game.state.controlled].stamina);
    console.log(`${staminaAfter < staminaBefore ? 'PASS' : 'FAIL'} sprint drains stamina (${Math.round(staminaBefore)} -> ${Math.round(staminaAfter)})`);
    if (staminaAfter >= staminaBefore) failures.push('stamina');

    // Pass with Space: stage a safe midfield carry away from any Fox, aim at a
    // teammate, pass. (Foxes press the kickoff carrier at once, so staging the
    // carrier on top of one lets them steal it before Space is processed.)
    await page.evaluate(() => {
      const s = window.__game.state;
      const carrier = s.players[4];
      carrier.x = 500;
      carrier.y = 200;
      carrier.vx = 0;
      carrier.vy = 0;
      s.ball.owner = carrier;
      s.ball.x = 517;
      s.ball.y = 200;
      s.controlled = 4;
      s.aim.x = 386;
      s.aim.y = 220;
    });
    await page.mouse.move(386, 220);
    await check('ball owned before pass', () => !!window.__game.state.ball.owner);
    await page.keyboard.press('Space');
    await sleep(300);
    await check('Space passes the ball (no owner right after)', () => !window.__game.state.ball.owner);
    let passArrived = false;
    for (let i = 0; i < 15; i += 1) {
      await sleep(200);
      passArrived = await page.evaluate(() => !!window.__game.state.ball.owner && window.__game.state.ball.owner.team === 0);
      if (passArrived) break;
    }
    console.log(`${passArrived ? 'PASS' : 'FAIL'} pass arrives at a teammate`);
    if (!passArrived) failures.push('pass arrives');

    // Shoot: only stage once play has resumed (a goal banner resets positions).
    for (let i = 0; i < 20; i += 1) {
      const screen = await page.evaluate(() => window.__game.screen());
      if (screen === 'play') break;
      await sleep(300);
    }

    // Shoot: place the ball with its owner near the Foxes goal, aim at goal, click.
    await page.evaluate(() => {
      const s = window.__game.state;
      const carrier = s.players[4];
      carrier.x = 980;
      carrier.y = 364;
      s.ball.owner = carrier;
      s.controlled = 4;
      s.aim.x = 1216;
      s.aim.y = 350;
    });
    await page.mouse.move(1216, 350);
    await page.mouse.down();
    await sleep(700);
    await page.mouse.up();
    await sleep(1200);
    const shotState = await page.evaluate(() => {
      const s = window.__game.state;
      return { screen: s.screen, score: s.score, ballX: s.ball.x, ballZ: s.ball.z };
    });
    console.log(`shot result: screen=${shotState.screen} score=${shotState.score} ballX=${Math.round(shotState.ballX)} ballZ=${Math.round(shotState.ballZ)}`);
    const shotOk = shotState.screen === 'goal' || shotState.ballX > 1000;
    console.log(`${shotOk ? 'PASS' : 'FAIL'} click shoots toward goal`);
    if (!shotOk) failures.push('shoot');
    if (shotState.screen === 'goal') {
      await sleep(3000);
      await check('goal banner ends, play resumes', () => window.__game.screen() === 'play');
    }

    // Clock expiry ends the match (wait for play to resume first).
    for (let i = 0; i < 20; i += 1) {
      const screen = await page.evaluate(() => window.__game.screen());
      if (screen === 'play') break;
      await sleep(300);
    }
    await page.evaluate(() => { window.__game.state.timeLeft = 1.5; });
    let fullTime = false;
    for (let i = 0; i < 40; i += 1) {
      await sleep(200);
      fullTime = await page.evaluate(() => window.__game.screen() === 'fulltime');
      if (fullTime) break;
    }
    console.log(`${fullTime ? 'PASS' : 'FAIL'} clock expiry shows full time`);
    if (!fullTime) failures.push('clock expiry');
    await page.keyboard.press('KeyR');
    await sleep(400);
    await check('R restarts the match', () => window.__game.screen() === 'play' && window.__game.state.score[0] === 0 && window.__game.state.score[1] === 0);

    console.log(`console errors: ${consoleErrors.length}`, consoleErrors.slice(0, 5));
    console.log(`failed requests: ${badRequests.length}`, badRequests.slice(0, 5));
    console.log(`external requests: ${externalRequests.length}`, externalRequests.slice(0, 5));
    if (consoleErrors.length > 0) failures.push('console errors');
    if (badRequests.length > 0) failures.push('failed requests');
    if (externalRequests.length > 0) failures.push('external requests');

    // ---- screenshots -----------------------------------------------------
    mkdirSync(join(repo, 'screenshots'), { recursive: true });
    for (const shot of shots) {
      await page.goto(`http://localhost:${PORT}/${shot.query}`, { waitUntil: 'load' });
      await page.waitForFunction(() => window.__shotReady === true, { timeout: 15000 });
      await sleep(150);
      const buffer = await page.screenshot({ type: 'jpeg', quality: 88 });
      writeFileSync(join(repo, 'screenshots', shot.name), buffer);
      console.log(`shot ${shot.name}: ${buffer.length} bytes`);
    }
  } finally {
    await browser.close();
    server.kill();
  }
  if (failures.length > 0) {
    console.error(`FAILURES: ${failures.join(', ')}`);
    process.exitCode = 1;
  } else {
    console.log('ALL PLAYTEST CHECKS PASSED');
  }
}

main().catch((err) => {
  console.error(err);
  process.exitCode = 1;
});
