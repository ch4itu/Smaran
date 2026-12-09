export interface SpriteActionConfig {
  imageUrl: string;
  totalFrames: number;
  frameWidth: number;
  frameHeight: number;
  fps: number;
  loop?: boolean;
}

export interface SpriteAnimationState {
  currentAction: string;
  currentFrame: number;
  timer: number;
}

export class SpriteRenderer {
  private configs: Record<string, SpriteActionConfig>;

  constructor(configs: Record<string, SpriteActionConfig>) {
    this.configs = configs;
  }

  /**
   * Advances the animation state based on delta time.
   */
  getNextState(
    currentState: SpriteAnimationState,
    deltaTime: number,
  ): SpriteAnimationState {
    const config = this.configs[currentState.currentAction];
    if (!config) return currentState;

    const nextState = {...currentState};
    nextState.timer += deltaTime;
    const frameDuration = 1 / Math.max(1, config.fps);

    if (nextState.timer >= frameDuration) {
      const framesToAdvance = Math.floor(nextState.timer / frameDuration);
      nextState.timer %= frameDuration;
      const rawNext = nextState.currentFrame + framesToAdvance;
      if (config.loop === false) {
        nextState.currentFrame = Math.min(config.totalFrames - 1, rawNext);
      } else {
        nextState.currentFrame = rawNext % config.totalFrames;
      }
    }
    return nextState;
  }

  /**
   * Draws the sprite to the canvas using preloaded images or offscreen canvases.
   */
  draw(
    ctx: CanvasRenderingContext2D,
    state: SpriteAnimationState,
    x: number,
    y: number,
    width: number,
    height: number,
    loadedImages: Record<string, HTMLImageElement | HTMLCanvasElement | null>,
    fallbackColor = '#14B8A6',
  ) {
    const config = this.configs[state.currentAction];
    if (!config) return;

    const img = loadedImages[config.imageUrl];
    const isCanvasEl = (
      el: HTMLImageElement | HTMLCanvasElement | null | undefined,
    ): el is HTMLCanvasElement =>
      typeof HTMLCanvasElement !== 'undefined' &&
      el instanceof HTMLCanvasElement;
    const ready = !img
      ? false
      : isCanvasEl(img)
        ? img.width > 0 && img.height > 0
        : img.complete && img.naturalWidth > 0;

    if (!img || !ready) {
      ctx.fillStyle = fallbackColor;
      ctx.beginPath();
      ctx.arc(
        x + width / 2,
        y + height / 2,
        Math.max(0, Math.min(width, height) * 0.35),
        0,
        Math.PI * 2,
      );
      ctx.fill();
      return;
    }

    const imgW = isCanvasEl(img) ? img.width : img.naturalWidth;
    const imgH = isCanvasEl(img) ? img.height : img.naturalHeight;
    const sheetScale =
      isCanvasEl(img) && img.dataset?.spriteScale
        ? Number(img.dataset.spriteScale) || 1
        : imgH > 0 && config.frameHeight > 0 && imgH < config.frameHeight
          ? imgH / config.frameHeight
          : 1;
    const effFrameW = Math.max(1, config.frameWidth * sheetScale);
    const effFrameH = Math.max(1, config.frameHeight * sheetScale);
    const framesPerRow = Math.max(1, Math.floor(imgW / effFrameW));
    const frameIdx = Math.max(
      0,
      Math.min(config.totalFrames - 1, state.currentFrame),
    );
    const sourceX = (frameIdx % framesPerRow) * effFrameW;
    const sourceY = Math.floor(frameIdx / framesPerRow) * effFrameH;

    ctx.drawImage(
      img,
      sourceX,
      sourceY,
      effFrameW,
      effFrameH,
      x,
      y,
      width,
      height,
    );
  }
}
