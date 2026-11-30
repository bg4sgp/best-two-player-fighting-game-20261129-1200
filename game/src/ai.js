// The CPU opponent. It re-decides a few times a second, keeps a preferred
// range, punishes whiffs when it can, and sometimes blocks on reaction —
// good enough to make a solo match feel like a read-and-react fight.

import { SPECIAL_COST } from './config.js';
import { emptyInput } from './input.js';
import { STATE } from './fighter.js';

export class AiController {
  constructor(rng, aggression = 0.55) {
    this.rng = rng;
    this.aggression = aggression;
    this.plan = emptyInput();
    this.thinkLeft = 0;
    this.blockHold = 0;
  }

  decide(me, foe, dt) {
    const input = emptyInput();
    this.thinkLeft -= dt;
    this.blockHold = Math.max(0, this.blockHold - dt);

    const gap = Math.abs(foe.x - me.x) - (me.width + foe.width) / 2;
    const toward = foe.x >= me.x ? 'right' : 'left';
    const away = toward === 'right' ? 'left' : 'right';

    // Reaction block: if the foe is winding up close, sometimes just guard.
    if (foe.state === STATE.attack && gap < 150 && this.rng() < 0.045) {
      this.blockHold = 0.28;
    }
    if (this.blockHold > 0 && !me.airborne) {
      input.block = true;
      return input;
    }

    if (this.thinkLeft > 0) {
      return { ...this.plan };
    }
    this.thinkLeft = 0.12 + this.rng() * 0.14;
    const plan = emptyInput();

    if (me.busy) {
      this.plan = plan;
      return plan;
    }

    const lightReach = me.def.moves.light.reach;
    const heavyReach = me.def.moves.heavy.reach;
    const foeWhiffed = foe.state === STATE.attack && gap < heavyReach + 30;

    if (me.meter >= SPECIAL_COST && gap > 170 && gap < 520 && this.rng() < 0.5) {
      plan.special = true;
    } else if (gap <= lightReach + 6) {
      const roll = this.rng();
      if (roll < 0.45 + this.aggression * 0.2) plan.light = true;
      else if (roll < 0.72) plan.heavy = true;
      else if (roll < 0.82) plan[away] = true;
      else plan.block = true;
    } else if (gap <= heavyReach + 10) {
      const roll = this.rng();
      if (foeWhiffed || roll < 0.42) plan.heavy = true;
      else if (roll < 0.6) plan.light = true;
      else plan[toward] = true;
    } else {
      plan[toward] = true;
      if (this.rng() < 0.06) plan.jump = true;
    }

    // Cornered fighters jump out now and then.
    if ((me.x < 150 || me.x > 1130) && this.rng() < 0.1) {
      plan.jump = true;
      plan[toward] = true;
    }

    this.plan = plan;
    return { ...plan };
  }
}
