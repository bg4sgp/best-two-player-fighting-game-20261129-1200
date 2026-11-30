// Boot and the fixed-step game loop. Screens: title (mode select), fight,
// and the match-end overlay handled inside the match phase. In shot mode
// (?shot=...) one staged frame is drawn and window.__shotReady is set.

import { STEP, VIEW } from './config.js';
import { Keyboard, emptyInput } from './input.js';
import { AiController } from './ai.js';
import { Match, PHASE } from './match.js';
import { Renderer } from './render.js';
import { SoundBank } from './audio.js';
import { stageShot } from './shots.js';
import { makeRng } from './rng.js';

const canvas = document.getElementById('game');
canvas.width = VIEW.width;
canvas.height = VIEW.height;
const renderer = new Renderer(canvas);
const sound = new SoundBank();
const keyboard = new Keyboard(window);
const status = document.getElementById('status');

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seed = Number(params.get('seed') || 1) || 1;

let screen = 'title';
let mode = 'cpu';
let menuIndex = 0;
let match = new Match(makeRng(99));
let ai = new AiController(makeRng(1234), 0.55);
let accumulator = 0;
let lastTime = performance.now();

function announce(text) {
  if (status) status.textContent = text;
}

function startMatch() {
  match = new Match(makeRng((Math.random() * 1e9) | 0));
  ai = new AiController(makeRng((Math.random() * 1e9) | 0), 0.55);
  screen = 'fight';
  announce('Fight started');
}

function frame(now) {
  requestAnimationFrame(frame);
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.25) dt = 0.25;

  if (keyboard.anyKey) sound.unlock();

  if (screen === 'title') {
    if (keyboard.wasPressed('ArrowUp') || keyboard.wasPressed('KeyW')) {
      menuIndex = (menuIndex + 1) % 2;
      sound.play('ui');
    }
    if (keyboard.wasPressed('ArrowDown') || keyboard.wasPressed('KeyS')) {
      menuIndex = (menuIndex + 1) % 2;
      sound.play('ui');
    }
    if (keyboard.wasPressed('Enter') || keyboard.wasPressed('Space')) {
      mode = menuIndex === 0 ? 'cpu' : 'local';
      sound.play('fight');
      startMatch();
    }
    // Idle fighters behind the title.
    accumulator += dt;
    while (accumulator >= STEP) {
      match.p1.stateTime += STEP;
      match.p2.stateTime += STEP;
      accumulator -= STEP;
    }
    renderer.draw(match, 'title', mode, menuIndex);
    keyboard.endFrame();
    return;
  }

  if (match.phase === PHASE.matchEnd) {
    if (keyboard.wasPressed('Enter')) {
      sound.play('fight');
      startMatch();
    } else if (keyboard.wasPressed('Escape')) {
      screen = 'title';
      match = new Match(makeRng(99));
    }
  }

  accumulator += dt;
  while (accumulator >= STEP) {
    const input2 = mode === 'cpu' ? ai.decide(match.p2, match.p1, STEP) : keyboard.p2;
    match.step(STEP, keyboard.p1, input2);
    for (const event of match.events) sound.play(event.type);
    accumulator -= STEP;
  }
  renderer.draw(match, 'fight', mode, menuIndex);
  keyboard.endFrame();
}

if (shotName) {
  const staged = stageShot(shotName, seed);
  renderer.draw(staged.match, staged.screen, staged.mode, staged.menuIndex);
  window.__shotReady = true;
} else {
  requestAnimationFrame(frame);
}
