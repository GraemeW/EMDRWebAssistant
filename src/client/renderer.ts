import type { BobbleShape, PublicState } from '../shared/types.js';
import { computeAt } from '../shared/motion.js';
import { stage, bobbleEl } from './dom.js';

// Tunables
// Line width as a fraction of stage width: 0.5% at size 0, 3.5% at size 1
const LINE_MIN_WIDTH_FRACTION = 0.005;
const LINE_WIDTH_PER_SIZE = 0.03;

// Interfaces
export interface RenderInput {
  state: PublicState | null;
  now: number;
  visible: boolean;
}

interface PaintedAppearance {
  shape: BobbleShape;
  size: number;
  bobbleColour: string;
  stageWidth: number;
  stageHeight: number;
}


export class BobbleRenderer {
  // Cached stage geometry — Only recomputed when the stage's own size actually changes
  private stageRect: DOMRect = stage.getBoundingClientRect();
  private lastPainted: PaintedAppearance | null = null;
  private lastDirection: 1 | -1 | null = null;

  constructor() {
    new ResizeObserver(() => { this.stageRect = stage.getBoundingClientRect(); }).observe(stage);
  }

  start(getInput: () => RenderInput, onBounce?: (direction: 1 | -1) => void): void {
    const loop = (): void => {
      const { state, now, visible } = getInput();
      if (state && visible) { this.paint(state, now, onBounce); }
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  // The stage starts out hidden — call this when the session view becomes visible
  refreshStageSize(): void { this.stageRect = stage.getBoundingClientRect(); }

  // Private Methods
  private paint(state: PublicState, now: number, onBounce?: (direction: 1 | -1) => void): void {
    const sample = computeAt(state, now);

    if (onBounce && sample.speed > 0 && this.lastDirection !== null && sample.direction !== this.lastDirection) {
      onBounce(sample.direction);
    }
    this.lastDirection = sample.direction;

    const rect = this.stageRect;

    const x = sample.fraction * rect.width;
    const y = 0.5 * rect.height;
    bobbleEl.style.transform = `translate(${x}px, ${y}px) translate(-50%, -50%)`;

    const last = this.lastPainted;
    if (last && last.shape === state.shape && last.size === state.size && last.bobbleColour === state.bobbleColour
      && last.stageWidth === rect.width && last.stageHeight === rect.height) { return; }

    this.lastPainted = { shape: state.shape, size: state.size, bobbleColour: state.bobbleColour, stageWidth: rect.width, stageHeight: rect.height };
    const minDim = Math.min(rect.width, rect.height);
    const diameter = Math.max(14, minDim * (0.04 + state.size * 0.22));

    bobbleEl.classList.remove('shape-circle', 'shape-square', 'shape-triangle', 'shape-line');
    bobbleEl.classList.add(`shape-${state.shape}`);

    if (state.shape === 'line') {
      bobbleEl.style.border = 'none';
      bobbleEl.style.width = `${Math.max(2, rect.width * (LINE_MIN_WIDTH_FRACTION + state.size * LINE_WIDTH_PER_SIZE))}px`;
      bobbleEl.style.height = `${rect.height}px`;
      bobbleEl.style.background = state.bobbleColour;
    } else if (state.shape === 'triangle') {
      bobbleEl.style.width = '0';
      bobbleEl.style.height = '0';
      bobbleEl.style.borderLeft = `${diameter / 2}px solid transparent`;
      bobbleEl.style.borderRight = `${diameter / 2}px solid transparent`;
      bobbleEl.style.borderBottom = `${diameter * 0.87}px solid ${state.bobbleColour}`;
    } else {
      bobbleEl.style.border = 'none';
      bobbleEl.style.width = `${diameter}px`;
      bobbleEl.style.height = `${diameter}px`;
      bobbleEl.style.background = state.bobbleColour;
    }
  }
}
