import type { ControlMessage, SessionState } from '../shared/types.js';
import { clamp01, speedToFractionPerSecond, computeAt } from '../shared/motion.js';

// Tunables
const DEFAULT_SHAPE = 'circle' as const;
const DEFAULT_BOBBLE_COLOUR = '#ffffff';
const DEFAULT_SIZE = 0.3;
const DEFAULT_BACKGROUND_COLOUR = '#000000';
const DEFAULT_SPEED = 0.35;
const DEFAULT_RANGE = 1.0;
const DEFAULT_BEEP_ON_BOUNCE = false;
const DEFAULT_BEEP_FREQUENCY_HZ = 440;
const MIN_BEEP_FREQUENCY_HZ = 100;
const MAX_BEEP_FREQUENCY_HZ = 2000;
const INITIAL_X_FRACTION = 0.65;

function clampBeepFrequency(hz: number): number {
  return Math.min(MAX_BEEP_FREQUENCY_HZ, Math.max(MIN_BEEP_FREQUENCY_HZ, hz));
}

// Initial State
function freshState(now: number = Date.now()): SessionState {
  return {
    shape: DEFAULT_SHAPE,
    bobbleColour: DEFAULT_BOBBLE_COLOUR,
    backgroundColour: DEFAULT_BACKGROUND_COLOUR,
    size: DEFAULT_SIZE,
    speed: DEFAULT_SPEED,
    range: DEFAULT_RANGE,
    running: true,
    beepOnBounce: DEFAULT_BEEP_ON_BOUNCE,
    beepFrequency: DEFAULT_BEEP_FREQUENCY_HZ,
    anchor: {
      fraction: INITIAL_X_FRACTION,
      direction: 1,
      speed: speedToFractionPerSecond(DEFAULT_SPEED),
      t: now,
    },
    runStartedAt: now,
    lastRunMs: 0,
    setCount: 0,
    runIsSet: false, // the room's initial movement isn't a set -- only runs started with Resume are
  };
}

export class BobbleSession {
  private state: SessionState = freshState();

  constructor(private readonly minSetDurationMs: number) {}

  getState(): SessionState {
    return this.state;
  }

  applyControl(msg: ControlMessage): void {
    const now = Date.now();
    switch (msg.action) {
      case 'setShape':
        this.state.shape = msg.value;
        return;
      case 'setBobbleColour':
        this.state.bobbleColour = msg.value;
        return;
      case 'setBackgroundColour':
        this.state.backgroundColour = msg.value;
        return;
      case 'setSize':
        this.reanchor(now);
        this.state.size = clamp01(msg.value);
        return;
      case 'setSpeed':
        this.reanchor(now);
        this.state.speed = clamp01(msg.value);
        this.state.anchor.speed = this.state.running ? speedToFractionPerSecond(this.state.speed) : 0;
        return;
      case 'setRange':
        this.reanchor(now);
        this.state.range = clamp01(msg.value);
        return;
      case 'toggleRunning':
        this.reanchor(now);
        this.setRunning(!this.state.running, now);
        return;
      case 'setRunning':
        this.reanchor(now);
        this.setRunning(msg.value, now);
        return;
      case 'setBeepOnBounce':
        this.state.beepOnBounce = msg.value;
        return;
      case 'setBeepFrequency':
        this.state.beepFrequency = clampBeepFrequency(msg.value);
        return;
      case 'reset': {
        // keep play/pause and the BLS timer/set count as they were, reset everything else
        const { running, runStartedAt, lastRunMs, setCount, runIsSet } = this.state;
        this.state = { ...freshState(now), running, runStartedAt, lastRunMs, setCount, runIsSet };
        this.state.anchor.speed = running ? speedToFractionPerSecond(this.state.speed) : 0;
        return;
      }
      case 'loadSettings': {
        this.reanchor(now); // size/speed/range are all changing at once, freeze position
        this.state.shape = msg.value.shape;
        this.state.bobbleColour = msg.value.bobbleColour;
        this.state.backgroundColour = msg.value.backgroundColour;
        this.state.size = clamp01(msg.value.size);
        this.state.speed = clamp01(msg.value.speed);
        this.state.range = clamp01(msg.value.range);
        this.state.beepOnBounce = msg.value.beepOnBounce;
        this.state.beepFrequency = clampBeepFrequency(msg.value.beepFrequency);
        this.state.anchor.speed = this.state.running ? speedToFractionPerSecond(this.state.speed) : 0;
        return;
      }
      default: {
        const exhaustive: never = msg;
        throw new Error(`Unhandled control action: ${JSON.stringify(exhaustive)}`);
      }
    }
  }

  // Private Methods
  private setRunning(running: boolean, now: number): void {
    if (running === this.state.running) { return; }
    this.state.running = running;

    if (running) {
      this.state.runStartedAt = now;
      this.state.setCount += 1;
      this.state.runIsSet = true;
      return;
    }

    const runMs = this.state.runStartedAt === null ? 0 : Math.max(0, now - this.state.runStartedAt);
    this.state.lastRunMs = runMs;
    this.state.runStartedAt = null;
    
      // A set is counted on Resume, but taken back off if Pause follows within this long (MIN_SET_DURATION_SECONDS env var)
    if (this.state.runIsSet && runMs < this.minSetDurationMs) { this.state.setCount -= 1; } // too short to be a set
    this.state.runIsSet = false;
  }

  private reanchor(now: number): void {
    const sample = computeAt(this.state, now);
    this.state.anchor = { ...sample, t: now };
  }
}
