// Deterministic screenshot scenes behind ?shot=title|fight|special|ko.
// Each one plays the real rules forward with the CPU on both sides (or a
// short scripted input) from a seeded match, then stops on the frame that
// shows the moment: an exchange landing, a bolt mid-flight, the K.O. banner.

import { STEP } from './config.js';
import { emptyInput } from './input.js';
import { AiController } from './ai.js';
import { Match, PHASE } from './match.js';
import { makeRng } from './rng.js';

function skipIntro(match) {
  const idle = emptyInput();
  for (let i = 0; i < 200 && match.phase === PHASE.intro; i += 1) {
    match.step(STEP, idle, idle);
  }
}

function aiDuel(match, aiA, aiB) {
  const a = aiA.decide(match.p1, match.p2, STEP);
  const b = aiB.decide(match.p2, match.p1, STEP);
  match.step(STEP, a, b);
}

export function stageShot(name, seed) {
  const rng = makeRng(seed * 7919 + 13);
  const match = new Match(rng);
  const aiA = new AiController(makeRng(seed * 31 + 7), 0.6);
  const aiB = new AiController(makeRng(seed * 57 + 3), 0.55);

  if (name === 'title') {
    return { match, screen: 'title', mode: 'cpu', menuIndex: 0 };
  }

  skipIntro(match);

  if (name === 'special') {
    // Walk Vex into bolt range with a full meter, fire, stop mid-flight.
    match.p1.meter = 100;
    match.p1.x = 380;
    match.p2.x = 900;
    const fire = { ...emptyInput(), special: true };
    const idle = emptyInput();
    match.step(STEP, fire, idle);
    for (let i = 0; i < 240; i += 1) {
      match.step(STEP, idle, idle);
      const bolt = match.bolts[0];
      if (bolt && bolt.x > 560 && bolt.x < 760) break;
    }
    return { match, screen: 'fight', mode: 'cpu', menuIndex: 0 };
  }

  if (name === 'ko') {
    match.p2.health = 7;
    match.p2.displayHealth = 7;
    for (let i = 0; i < 60 * 30; i += 1) {
      aiDuel(match, aiA, aiB);
      if (match.phase === PHASE.roundEnd) break;
    }
    // A few frames into the round-end so the K.O. banner is up and Bruno down.
    const idle = emptyInput();
    for (let i = 0; i < 26; i += 1) match.step(STEP, idle, idle);
    return { match, screen: 'fight', mode: 'cpu', menuIndex: 0 };
  }

  // fight: stop on the frame a solid hit lands after a short exchange.
  let hits = 0;
  for (let i = 0; i < 60 * 25; i += 1) {
    aiDuel(match, aiA, aiB);
    const landed = match.events.some((e) => e.type === 'hit' || e.type === 'heavyHit');
    if (landed) hits += 1;
    if (landed && hits >= 3 && match.sparks.length > 0) break;
    if (match.phase !== PHASE.fight) break;
  }
  return { match, screen: 'fight', mode: 'cpu', menuIndex: 0 };
}
