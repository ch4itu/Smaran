// tslint:disable
/* eslint-disable */
import React, {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type MutableRefObject,
  type RefObject,
} from 'react';

/**  --- Overlay component ---
 * A full-screen UI overlay component used to display game states
 * such as Start Menus, Pause Screens, Game Over, and Victory screens.
 * It renders a semi-transparent background with a title, optional description,
 * and a primary action button.
 */

export type OverlayTone = 'neutral' | 'danger' | 'victory';

export interface OverlayProps {
  title: string;
  description?: string;
  actionLabel: string;
  onAction: () => void;
  icon?: React.ReactNode;
  tone?: OverlayTone;
  autoFocus?: boolean;
  children?: React.ReactNode;
}

const TONE_CLASS: Record<OverlayTone, string> = {
  neutral: 'bg-black/70',
  danger: 'bg-red-900/80',
  victory: 'bg-emerald-900/80',
};

const BUTTON_CLASS: Record<OverlayTone, string> = {
  neutral: 'hover:bg-yellow-400',
  danger: 'hover:bg-red-400',
  victory: 'hover:bg-emerald-400',
};

/**
 * @param title - The main, large heading text to display (e.g., "GAME OVER").
 * @param description - Optional subtitle text to display below the title (e.g., "Final Score: 42").
 * @param actionLabel - The text to display inside the primary action button (e.g., "PLAY AGAIN").
 * @param onAction - Callback function executed when the user clicks the primary action button.
 * @param icon - Optional React node (like a Lucide icon) rendered inside the action button next to the label.
 * @param tone - The visual theme of the overlay which dictates background and hover colors. Defaults to 'neutral'. ('neutral' | 'danger' | 'victory')
 */
/** Focuses the referenced element on mount to ensure Enter works. */
export function useAutoFocus<T extends HTMLElement>(enabled = true) {
  const ref = useRef<T>(null);
  useEffect(() => {
    // Only focus if enabled is true
    if (enabled && ref.current) {
      ref.current.focus();
    }
  }, [enabled]);
  return ref;
}

function isVisible(el: HTMLElement): boolean {
  const rect = el.getBoundingClientRect();
  if (rect.width === 0 || rect.height === 0) return false;
  const style = window.getComputedStyle(el);
  return (
    style.visibility !== 'hidden' &&
    style.display !== 'none' &&
    !el.closest('[inert]')
  );
}

function getActiveTvScope(): HTMLElement | null {
  const scopes = Array.from(
    document.querySelectorAll<HTMLElement>('[data-tv-scope]'),
  ).filter(isVisible);
  return scopes.length ? scopes[scopes.length - 1] : null;
}

/**
 * Auto-focuses the primary action button inside an overlay on mount and enables
 * D-pad arrow key focus navigation across focusable controls while cooperating
 * with `tv.tsx` (`useTvFocusRover`, `useTvModalStack`, and `TvScrollArea`).
 */
export function useOverlayFocusNavigation(
  containerRef: RefObject<HTMLElement>,
  autoFocus = true,
): void {
  useEffect(() => {
    const container = containerRef.current;
    if (autoFocus && container) {
      const activeScope = getActiveTvScope();
      const isBlockedByExternalScope =
        activeScope != null &&
        !container.contains(activeScope) &&
        !activeScope.contains(container);
      const active = document.activeElement;
      const alreadyFocusedInside =
        active instanceof HTMLElement &&
        active !== document.body &&
        container.contains(active);
      if (!isBlockedByExternalScope && !alreadyFocusedInside) {
        const focusables = Array.from(
          container.querySelectorAll<HTMLElement>(
            'button:not([disabled]), [data-tv-focusable]',
          ),
        );
        const target =
          container.querySelector<HTMLElement>(
            '[data-testid="start-button"]',
          ) ??
          focusables.find(isVisible) ??
          focusables[0];
        target?.focus();
      }
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return;
      const currentContainer = containerRef.current;
      if (!currentContainer) return;
      const isNext =
        e.key === 'ArrowDown' ||
        e.key === 'ArrowRight' ||
        e.code === 'ArrowDown' ||
        e.code === 'ArrowRight';
      const isPrev =
        e.key === 'ArrowUp' ||
        e.key === 'ArrowLeft' ||
        e.code === 'ArrowUp' ||
        e.code === 'ArrowLeft';
      if (!isNext && !isPrev) return;

      const activeScope = getActiveTvScope();
      if (
        activeScope != null &&
        !currentContainer.contains(activeScope) &&
        !activeScope.contains(currentContainer)
      ) {
        return;
      }
      const active = document.activeElement;
      if (
        active &&
        active !== document.body &&
        !(active instanceof HTMLCanvasElement) &&
        !currentContainer.contains(active)
      ) {
        return;
      }

      const scopeRoot =
        activeScope != null && currentContainer.contains(activeScope)
          ? activeScope
          : currentContainer;
      const items = Array.from(
        scopeRoot.querySelectorAll<HTMLElement>(
          'button:not([disabled]), [data-tv-focusable]',
        ),
      ).filter(isVisible);
      if (!items.length) return;

      const index = active instanceof HTMLElement ? items.indexOf(active) : -1;
      const step = isNext ? 1 : -1;
      const next =
        index < 0
          ? items[0]
          : items[(index + step + items.length) % items.length];
      e.preventDefault();
      next.focus();
      next.scrollIntoView({block: 'nearest'});
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [containerRef, autoFocus]);
}

/**
 * Opens the referenced `<dialog>` element as a top-layer modal (`showModal()`)
 * and keeps it open while mounted.
 *
 * Sets `closedby="none"` (Chrome 134+, including Android TV WebView) so the
 * browser's `CloseWatcher` does not consume `Escape` / Android TV Back keys or
 * close the dialog on `START` screens, while keeping `cancel` / `close`
 * fallback listeners for engines without `closedby`.
 */
export function useModalDialog(dialogRef: RefObject<HTMLDialogElement>): void {
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    let mounted = true;
    dialog.setAttribute('closedby', 'none');
    const openModal = () => {
      if (!mounted || !dialog.isConnected) return;
      if (typeof dialog.showModal === 'function') {
        const isNativeModal =
          typeof dialog.matches === 'function' && dialog.matches(':modal');
        if (dialog.open && !isNativeModal) {
          dialog.removeAttribute('open');
        }
        if (!dialog.open) {
          try {
            dialog.showModal();
          } catch {
            dialog.setAttribute('open', '');
          }
        }
      } else if (!dialog.open) {
        dialog.setAttribute('open', '');
      }
    };
    const handleCancel = (e: Event) => {
      e.preventDefault();
    };
    const handleClose = () => {
      if (mounted && dialog.isConnected && !dialog.open) {
        openModal();
      }
    };
    dialog.addEventListener('cancel', handleCancel);
    dialog.addEventListener('close', handleClose);
    openModal();
    return () => {
      mounted = false;
      dialog.removeEventListener('cancel', handleCancel);
      dialog.removeEventListener('close', handleClose);
      if (dialog.open) {
        if (typeof dialog.close === 'function') {
          dialog.close();
        } else {
          dialog.removeAttribute('open');
        }
      }
    };
  }, [dialogRef]);
}

/**
 * Full-screen terminal state modal (Start Menu, Pause Screen, Game Over, Victory).
 *
 * Renders a native `<dialog>` opened via `showModal()` in the browser top layer
 * so background canvas and HUD elements are automatically marked `inert`.
 * Because `showModal()` places `<dialog>` in the top layer above all CSS
 * `z-index` stacking contexts, pass any secondary buttons or panels (such as a
 * "Quit to Menu" or "How to Play" button) as `children` inside `<Overlay>`—or
 * use `MenuOverlay`—rather than rendering sibling `z-index` elements outside it.
 */
export function Overlay({
  title,
  description,
  actionLabel,
  onAction,
  icon,
  tone = 'neutral',
  autoFocus = true,
  children,
}: OverlayProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useModalDialog(dialogRef);
  useOverlayFocusNavigation(dialogRef, autoFocus);

  return (
    <dialog
      ref={dialogRef}
      aria-labelledby={titleId}
      data-overlay-container=""
      data-playground-modal="true"
      className={`fixed inset-0 z-50 m-0 p-0 max-w-none max-h-none w-full h-full border-0 text-inherit backdrop:bg-transparent ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto flex flex-col items-center w-full max-w-md">
          <h1
            id={titleId}
            className="text-3xl md:text-5xl font-black mb-4 text-yellow-400 text-center">
            {title}
          </h1>
          {description && (
            <p className="text-lg md:text-2xl mb-8 text-center">
              {description}
            </p>
          )}
          <button
            autoFocus={autoFocus}
            onClick={onAction}
            data-testid="start-button"
            className={`bg-white text-black px-6 md:px-8 py-2 md:py-3 rounded-full font-bold text-lg md:text-xl transition-colors flex items-center gap-2 ${BUTTON_CLASS[tone]}`}>
            {icon}
            {actionLabel}
          </button>
          {children}
        </div>
      </div>
    </dialog>
  );
}

export interface MenuOverlayProps {
  children: React.ReactNode;
  tone?: OverlayTone;
  zIndex?: number;
  autoFocus?: boolean;
}

/**
 * A highly resilient menu wrapper that statically decouples scrolling from flexbox alignment.
 * It strictly avoids the clipping bug on mobile by preventing flex justify-center from being assigned
 * to the overflow-y-auto boundary. Plugs seamlessly into the AI's generation workflows.
 * The inner children should provide their own box styling (e.g., w-full max-w-md bg-slate-900 rounded).
 *
 * Kept as a `zIndex`-positioned `<div role="dialog" aria-modal="true" data-playground-modal="true">`
 * (backed by the host modal containment runtime) rather than a top-layer `showModal()` `<dialog>`,
 * so custom settings panels, confirmation `div`s, or toasts with a higher `zIndex` can still stack
 * above `MenuOverlay` without being trapped underneath the browser top layer.
 */
export function MenuOverlay({
  children,
  tone = 'neutral',
  zIndex = 40,
  autoFocus = true,
}: MenuOverlayProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const fallbackTitleId = useId();
  const [titleId, setTitleId] = useState<string | undefined>(undefined);
  useOverlayFocusNavigation(containerRef, autoFocus);

  useLayoutEffect(() => {
    const container = containerRef.current;
    if (!container) return;
    const heading = container.querySelector<HTMLElement>(
      'h1, h2, h3, [role="heading"]',
    );
    if (heading && heading.textContent?.trim()) {
      if (!heading.id) {
        heading.id = fallbackTitleId;
      }
      setTitleId(heading.id);
    } else {
      setTitleId(undefined);
    }
  }, [children, fallbackTitleId]);

  useLayoutEffect(() => {
    const previousActive =
      document.activeElement instanceof HTMLElement &&
      document.activeElement !== document.body
        ? document.activeElement
        : null;
    return () => {
      if (previousActive && previousActive.isConnected) {
        previousActive.focus();
      }
    };
  }, []);

  return (
    <div
      ref={containerRef}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      aria-label={titleId ? undefined : 'Game menu'}
      data-overlay-container=""
      data-playground-modal="true"
      className={`absolute inset-0 ${TONE_CLASS[tone]} overflow-y-auto touch-auto`}
      style={{zIndex}}>
      <div className="min-h-full flex flex-col items-center p-4">
        <div className="m-auto w-full max-w-md flex flex-col items-center">
          {children}
        </div>
      </div>
    </div>
  );
}

/** Actions that can be triggered by the user. */
export type InputAction =
  | 'left'
  | 'right'
  | 'up'
  | 'down'
  | 'confirm'
  | 'cancel'
  | 'tap';

/** Represents the state of the pointer (mouse or touch). */
export interface PointerState {
  /** The X coordinate of the pointer. */
  x: number;
  /** The Y coordinate of the pointer. */
  y: number;
  /** Whether the pointer is currently pressed down. */
  down: boolean;
}

/** A snapshot of the input state at a specific frame. */
export interface InputSnapshot {
  /** Map of actions to their active state. */
  actions: Record<InputAction, boolean>;
  /** The current state of the pointer. */
  pointer: PointerState;
}

interface LogicalSize {
  width: number;
  height: number;
}

interface AndroidTvWindow extends Window {
  /** Injected by Android TV WebView when the host handles the Back key. */
  canHandleBackKey?: boolean;
}

const ACTION_KEYS: Record<string, InputAction> = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'up',
  ArrowDown: 'down',
  a: 'left',
  A: 'left',
  KeyA: 'left',
  d: 'right',
  D: 'right',
  KeyD: 'right',
  w: 'up',
  W: 'up',
  KeyW: 'up',
  s: 'down',
  S: 'down',
  KeyS: 'down',
  Enter: 'confirm',
  ' ': 'confirm',
  Space: 'confirm',
  Escape: 'cancel',
};

/**
 * Initializes all input actions to a default 'false' state.
 */
const createEmptyActions = (): Record<InputAction, boolean> => ({
  left: false,
  right: false,
  up: false,
  down: false,
  confirm: false,
  cancel: false,
  tap: false,
});

/**
 * Calculates the pointer's logical X/Y coordinates on the canvas.
 */
const getPointerPosition = (
  event: PointerEvent,
  canvas: HTMLCanvasElement,
  logicalSize?: LogicalSize,
): {x: number; y: number} => {
  const rect = canvas.getBoundingClientRect();
  const width = logicalSize?.width ?? rect.width;
  const height = logicalSize?.height ?? rect.height;
  const x = (event.clientX - rect.left) * (width / rect.width);
  const y = (event.clientY - rect.top) * (height / rect.height);
  return {x, y};
};

/**
 * Hook to capture and manage user input (keyboard and pointer).
 * @param canvasRef Reference to the game canvas element.
 * @param enabled Whether input capture is enabled.
 * @param logicalSize Optional logical size of the canvas for coordinate scaling.
 * @returns A mutable ref containing the current input snapshot.
 */
export const useInput = (
  canvasRef: RefObject<HTMLCanvasElement>,
  enabled = true,
  logicalSize?: LogicalSize,
): MutableRefObject<InputSnapshot> => {
  const inputRef = useRef<InputSnapshot>({
    actions: createEmptyActions(),
    pointer: {x: 0, y: 0, down: false},
  });

  useEffect(() => {
    if (!enabled) {
      inputRef.current.actions = createEmptyActions();
      inputRef.current.pointer = {x: 0, y: 0, down: false};
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      const isArrowOrSpace =
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(
          event.key,
        ) ||
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(
          event.code,
        );
      const isEscapeWithHandshake =
        (event.key === 'Escape' || event.code === 'Escape') &&
        Boolean((window as AndroidTvWindow).canHandleBackKey);
      if (isEscapeWithHandshake) {
        event.preventDefault();
      } else if (isArrowOrSpace) {
        const active = document.activeElement;
        const isUiControlFocused =
          active instanceof HTMLElement &&
          active.matches(
            'button:not([disabled]), [data-tv-focusable], input, select, textarea',
          );
        const hasVisibleOverlayOrModal = Array.from(
          document.querySelectorAll<HTMLElement>(
            '[data-overlay-container], [data-tv-scope]',
          ),
        ).some(isVisible);
        if (!isUiControlFocused && !hasVisibleOverlayOrModal) {
          event.preventDefault();
        }
      }
      inputRef.current.actions[action] = true;
    };

    const handleKeyUp = (event: KeyboardEvent) => {
      const action = ACTION_KEYS[event.key] ?? ACTION_KEYS[event.code];
      if (!action) return;
      inputRef.current.actions[action] = false;
    };

    const canvas = canvasRef.current;
    const handlePointerDown = (event: PointerEvent) => {
      if (!canvas) return;
      try {
        if (
          canvas.isConnected &&
          typeof canvas.setPointerCapture === 'function'
        ) {
          canvas.setPointerCapture(event.pointerId);
        }
      } catch {
        // Ignore InvalidStateError from synthetic or stale pointerIds.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: true,
      };
      inputRef.current.actions.tap = true;
    };

    const handlePointerMove = (event: PointerEvent) => {
      if (!canvas) return;
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: inputRef.current.pointer.down,
      };
    };

    const handlePointerUp = (event: PointerEvent) => {
      if (!canvas) return;
      try {
        if (
          typeof canvas.releasePointerCapture === 'function' &&
          canvas.hasPointerCapture(event.pointerId)
        ) {
          canvas.releasePointerCapture(event.pointerId);
        }
      } catch {
        // Ignore InvalidStateError when pointer capture was already lost.
      }
      inputRef.current.pointer = {
        ...getPointerPosition(event, canvas, logicalSize),
        down: false,
      };
      inputRef.current.actions.tap = false;
    };

    const handleBlur = () => {
      inputRef.current.actions = createEmptyActions();
      if (inputRef.current.pointer) {
        inputRef.current.pointer.down = false;
      }
      inputRef.current.actions.tap = false;
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'hidden') {
        handleBlur();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    document.addEventListener('visibilitychange', handleVisibilityChange);

    if (canvas) {
      canvas.addEventListener('pointerdown', handlePointerDown);
      canvas.addEventListener('pointermove', handlePointerMove);
      canvas.addEventListener('pointerup', handlePointerUp);
      canvas.addEventListener('pointercancel', handlePointerUp);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
      document.removeEventListener('visibilitychange', handleVisibilityChange);

      if (canvas) {
        canvas.removeEventListener('pointerdown', handlePointerDown);
        canvas.removeEventListener('pointermove', handlePointerMove);
        canvas.removeEventListener('pointerup', handlePointerUp);
        canvas.removeEventListener('pointercancel', handlePointerUp);
      }
    };
  }, [canvasRef, enabled]);

  return inputRef;
};

/**
 * audio.ts — procedural sound effects via the Web Audio API.
 *
 * No asset files, no network: every sound is synthesized on the fly. Import the
 * shared `gameAudio` singleton, insert required SFX methods, and call them:
 *
 *   import { gameAudio } from './utils/helper';
 *
 *   // After inserting playArcadeLaser:
 *   gameAudio.playArcadeLaser();         // on shoot
 *
 * Autoplay: browsers block audio until the first user gesture. This module
 * unlocks itself on the first pointer/key/touch event, and every play call also
 * resumes the context — so it is safe to call any method at any time; calls made
 * before the first interaction simply no-op instead of throwing.
 *
 * Volume & mute are global (master): gameAudio.setVolume(0.4),
 * gameAudio.toggleMute().
 */

interface Beat {
  ctx: AudioContext;
  out: GainNode;
  now: number;
}

class GameAudio {
  private ctx: AudioContext | null = null;
  private master: GainNode | null = null;
  private sfxMaster: GainNode | null = null;
  private muted = false; // SFX muted
  private volume = 0.6; // master volume, 0..1
  private ambRunning = false;
  private ambNodes: Array<{stop?: () => void; disconnect?: () => void}> = [];
  private ambWaterGain: GainNode | null = null;
  private ambWaterMix = 0;
  private ambBirdTimer: ReturnType<typeof setTimeout> | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      window.addEventListener('playground-mute', (e: Event) => {
        const customEvent = e as CustomEvent<{muted?: boolean}>;
        if (typeof customEvent.detail?.muted === 'boolean') {
          this.setMuted(customEvent.detail.muted);
        }
      });
    }
  }

  // --- Context lifecycle -----------------------------------------------------

  /**
   * Lazily create the AudioContext + master gain on first use. Returns null when
   * Web Audio is unavailable (e.g. during SSR), in which case all play calls
   * become no-ops.
   */
  private ensure(): AudioContext | null {
    if (this.ctx) return this.ctx;
    if (typeof window === 'undefined') return null;

    const Ctor =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext})
        .webkitAudioContext;
    if (!Ctor) {
      console.warn('[audio] Web Audio API not supported');
      return null;
    }

    this.ctx = new Ctor();
    this.master = this.ctx.createGain();
    this.sfxMaster = this.ctx.createGain();
    this.master.gain.setValueAtTime(this.volume, this.ctx.currentTime);
    this.sfxMaster.gain.setValueAtTime(
      this.muted ? 0 : 1,
      this.ctx.currentTime,
    );
    this.sfxMaster.connect(this.master);
    this.master.connect(this.ctx.destination);
    this.attachUnlock();
    return this.ctx;
  }

  /** Resume the context on the first user gesture (one-shot). */
  private attachUnlock() {
    if (typeof window === 'undefined') return;
    const unlock = () => {
      void this.ctx?.resume().catch(() => {});
      window.removeEventListener('pointerdown', unlock);
      window.removeEventListener('keydown', unlock);
      window.removeEventListener('touchstart', unlock);
    };
    window.addEventListener('pointerdown', unlock);
    window.addEventListener('keydown', unlock);
    window.addEventListener('touchstart', unlock);
  }

  /** Manually resume the context — call from a click handler if needed. */
  resume() {
    const ctx = this.ensure();
    if (ctx && ctx.state === 'suspended') void ctx.resume().catch(() => {});
  }

  /** Prepare to play a one-shot. Returns null when muted or unavailable. */
  private begin(): Beat | null {
    const ctx = this.ensure();
    const out = this.sfxMaster;
    if (!ctx || !out || this.muted) return null;
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {});
    return {ctx, out, now: ctx.currentTime};
  }

  // --- Master controls -------------------------------------------------------

  /** Set master volume (0..1). Affects SFX. */
  setVolume(v: number) {
    if (!Number.isFinite(v)) return;
    this.volume = Math.max(0, Math.min(1, v));
    if (
      this.master &&
      this.ctx &&
      !this.muted &&
      Number.isFinite(this.ctx.currentTime)
    ) {
      this.master.gain.setValueAtTime(
        this.volume,
        Math.max(0, this.ctx.currentTime),
      );
    }
  }

  /** Toggle global SFX mute. Returns the new muted state. */
  toggleMute(): boolean {
    this.setMuted(!this.muted);
    return this.muted;
  }

  setMuted(muted: boolean) {
    this.muted = muted;
    if (this.sfxMaster && this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this.sfxMaster.gain.setValueAtTime(
        muted ? 0 : 1,
        Math.max(0, this.ctx.currentTime),
      );
    }
  }

  getMuteState(): boolean {
    return this.muted;
  }

  // --- Synthesis helpers -----------------------------------------------------

  /** Schedule one enveloped oscillator. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private blip(
    b: Beat,
    at: number,
    o: {
      freq: number;
      freqTo?: number;
      dur: number;
      type?: OscillatorType;
      gain?: number;
      glide?: 'exp' | 'lin';
    },
  ) {
    if (
      !Number.isFinite(at) ||
      !Number.isFinite(o.freq) ||
      !Number.isFinite(o.dur) ||
      o.dur <= 0
    ) {
      return;
    }
    const {ctx, out} = b;
    const startAt = Math.max(0, at);
    const dur = o.dur;
    const isLinear = (o.glide ?? 'exp') === 'lin';
    const startFreq = isLinear ? o.freq : Math.max(1, o.freq);
    const osc = ctx.createOscillator();
    const g = ctx.createGain();

    osc.type = o.type ?? 'square';
    osc.frequency.setValueAtTime(startFreq, startAt);
    if (o.freqTo !== undefined && Number.isFinite(o.freqTo)) {
      if (isLinear) {
        osc.frequency.linearRampToValueAtTime(o.freqTo, startAt + dur);
      } else {
        // Exponential ramps cannot target <= 0.
        osc.frequency.exponentialRampToValueAtTime(
          Math.max(1, o.freqTo),
          startAt + dur,
        );
      }
    }

    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.15;
    g.gain.setValueAtTime(peak, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    osc.connect(g);
    g.connect(out);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.02);
  }

  /** Schedule a filtered white-noise burst (impacts, explosions). */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private noiseBurst(
    b: Beat,
    at: number,
    o: {dur: number; gain?: number; from?: number; to?: number},
  ) {
    if (!Number.isFinite(at) || !Number.isFinite(o.dur) || o.dur <= 0) {
      return;
    }
    const {ctx, out} = b;
    const startAt = Math.max(0, at);
    const dur = o.dur;
    const len = Math.max(1, Math.floor(ctx.sampleRate * dur));
    const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;

    const src = ctx.createBufferSource();
    src.buffer = buffer;

    const fromFreq =
      o.from !== undefined && Number.isFinite(o.from)
        ? Math.max(1, o.from)
        : 1000;
    const toFreq =
      o.to !== undefined && Number.isFinite(o.to) ? Math.max(1, o.to) : 80;
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(fromFreq, startAt);
    filter.frequency.exponentialRampToValueAtTime(toFreq, startAt + dur);

    const peak =
      o.gain !== undefined && Number.isFinite(o.gain)
        ? Math.max(0.0001, o.gain)
        : 0.18;
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak, startAt);
    g.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);

    src.connect(filter);
    filter.connect(g);
    g.connect(out);
    src.start(startAt);
    src.stop(startAt + dur);
  }

  /** Small random multiplier so rapid-fire sounds don't feel robotic. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  private vary(amount = 0.05): number {
    return 1 + (Math.random() * 2 - 1) * amount;
  }

  // --- Sound effects ---------------------------------------------------------

  /** Generic one-shot tone — escape hatch for custom blips. */
  playTone(o: {
    type?: OscillatorType;
    freq: number;
    freqTo?: number;
    dur?: number;
    gain?: number;
  }) {
    const b = this.begin();
    if (!b) return;
    this.blip(b, b.now, {
      type: o.type,
      freq: o.freq,
      freqTo: o.freqTo,
      dur: o.dur ?? 0.15,
      gain: o.gain,
    });
  }

  // INSERT_SFX_HERE
  private lastCueTime: Record<string, number> = {};

  private allowCue(key: string, minIntervalMs: number): boolean {
    const now = typeof performance !== 'undefined' ? performance.now() : Date.now();
    const prev = this.lastCueTime[key] ?? 0;
    if (now - prev < minIntervalMs) return false;
    this.lastCueTime[key] = now;
    return true;
  }

  playPotionGulp() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 320 * v, freqTo: 140 * v, dur: 0.15, gain: 0.1 });
    this.blip(b, b.now + 0.12, { type: 'sine', freq: 280 * v, freqTo: 120 * v, dur: 0.18, gain: 0.08 });
  }

  playGeneralShieldPickup() {
    const b = this.begin();
    if (!b) return;
    this.blip(b, b.now, {
      type: 'sine',
      freq: 220,
      freqTo: 880,
      dur: 0.35,
      gain: 0.15,
    });
    this.blip(b, b.now, {
      type: 'sine',
      freq: 330,
      freqTo: 1320,
      dur: 0.35,
      gain: 0.15,
    });
  }

  playHoverMicroTone() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    this.blip(b, b.now, { type: 'sine', freq: 880 * v, dur: 0.03, gain: 0.05 });
  }

  /** Crisp rate-limited medieval wood-chopping axe strike */
  playWoodChop() {
    if (!this.allowCue('woodChop', 140)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.08);
    this.blip(b, b.now, { type: 'triangle', freq: 210 * v, freqTo: 72 * v, dur: 0.075, gain: 0.11 });
    this.noiseBurst(b, b.now, { dur: 0.045, gain: 0.065, from: 1100 * v, to: 260 });
  }

  /** Rhythmic construction carpenter's hammer thud */
  playHammerThud() {
    if (!this.allowCue('hammerThud', 190)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.07);
    this.blip(b, b.now, { type: 'triangle', freq: 168 * v, freqTo: 58 * v, dur: 0.085, gain: 0.12 });
    this.blip(b, b.now + 0.008, { type: 'sine', freq: 440 * v, freqTo: 185 * v, dur: 0.04, gain: 0.045 });
    this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.065, from: 920 * v, to: 220 });
  }

  /** Subtle rate-limited cavalry hoofbeat cadence on highland turf */
  playHoofbeat(heavy = false) {
    if (!this.allowCue('hoofbeat', heavy ? 320 : 240)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.09);
    const baseFreq = heavy ? 98 : 138;
    const gain = heavy ? 0.068 : 0.048;
    this.blip(b, b.now, { type: 'triangle', freq: baseFreq * v, freqTo: 42 * v, dur: 0.055, gain });
    this.noiseBurst(b, b.now, { dur: 0.032, gain: gain * 0.65, from: 760 * v, to: 180 });
    this.blip(b, b.now + 0.085, { type: 'triangle', freq: (baseFreq * 1.12) * v, freqTo: 48 * v, dur: 0.05, gain: gain * 0.8 });
    this.noiseBurst(b, b.now + 0.085, { dur: 0.028, gain: gain * 0.5, from: 680 * v, to: 160 });
  }

  /** Heavy stone/timber combat impact thud when hostile attacks strike structures */
  playStoneImpact() {
    if (!this.allowCue('stoneImpact', 170)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.08);
    this.blip(b, b.now, { type: 'triangle', freq: 112 * v, freqTo: 32 * v, dur: 0.18, gain: 0.18 });
    this.noiseBurst(b, b.now, { dur: 0.14, gain: 0.13, from: 1500 * v, to: 160 });
  }

  /** Warm two-note Settler ready chime when training completes */
  playSettlerReady() {
    if (!this.allowCue('settlerReady', 180)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    this.blip(b, b.now, { type: 'triangle', freq: 440 * v, dur: 0.13, gain: 0.095 });
    this.blip(b, b.now + 0.09, { type: 'triangle', freq: 587.33 * v, dur: 0.22, gain: 0.105 });
    this.blip(b, b.now + 0.09, { type: 'sine', freq: 880 * v, dur: 0.18, gain: 0.04 });
  }

  /** Heavy iron-and-oak Fortress Gate latch toggle */
  playGateToggle() {
    if (!this.allowCue('gateToggle', 130)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.05);
    this.blip(b, b.now, { type: 'triangle', freq: 145 * v, freqTo: 65 * v, dur: 0.14, gain: 0.13 });
    this.blip(b, b.now + 0.05, { type: 'sine', freq: 1240 * v, freqTo: 820 * v, dur: 0.08, gain: 0.055 });
    this.noiseBurst(b, b.now, { dur: 0.09, gain: 0.08, from: 900, to: 180 });
  }

  /** Crisp rate-limited metallic pickaxe strike on gold/stone */
  playPickaxeHit() {
    if (!this.allowCue('pickaxe', 140)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.07);
    this.blip(b, b.now, { type: 'sine', freq: 2450 * v, freqTo: 1920 * v, dur: 0.09, gain: 0.055 });
    this.blip(b, b.now, { type: 'triangle', freq: 340 * v, freqTo: 110 * v, dur: 0.05, gain: 0.07 });
    this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.06, from: 2600, to: 650 });
  }

  /** Soft filtered water splash for naval wakes and missed sea volleys */
  playWaterSplash() {
    if (!this.allowCue('waterSplash', 170)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.09);
    this.noiseBurst(b, b.now, { dur: 0.22, gain: 0.09, from: 2200 * v, to: 320 });
    this.blip(b, b.now + 0.03, { type: 'sine', freq: 340 * v, freqTo: 120 * v, dur: 0.14, gain: 0.065 });
  }

  /** Heavy concussive medieval cannon/bombard boom */
  playCannonBoom() {
    if (!this.allowCue('cannon', 150)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.06);
    this.blip(b, b.now, { type: 'triangle', freq: 118 * v, freqTo: 28 * v, dur: 0.36, gain: 0.24 });
    this.blip(b, b.now, { type: 'sine', freq: 84 * v, freqTo: 24 * v, dur: 0.42, gain: 0.22 });
    this.noiseBurst(b, b.now, { dur: 0.32, gain: 0.22, from: 2800 * v, to: 110 });
  }

  /** Crisp bowstring twang & arrow loose */
  playBowTwang() {
    if (!this.allowCue('bow', 110)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.09);
    this.blip(b, b.now, { type: 'triangle', freq: 290 * v, freqTo: 125 * v, dur: 0.08, gain: 0.075 });
    this.noiseBurst(b, b.now + 0.01, { dur: 0.055, gain: 0.045, from: 3200 * v, to: 900 });
  }

  /** Secular Lorekeeper harmonic rallying & healing lantern chime */
  playHarmonicChime() {
    if (!this.allowCue('harmonic', 320)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    const notes = [440, 554.37, 659.25, 880];
    notes.forEach((f, idx) => {
      this.blip(b, b.now + idx * 0.055, { type: 'sine', freq: f * v, dur: 0.28, gain: 0.055 });
    });
  }

  /** Deep brass highland war-horn alert when forces are under attack */
  playWarHorn() {
    if (!this.allowCue('warHorn', 1200)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.02);
    this.blip(b, b.now, { type: 'sawtooth', freq: 146.83 * v, freqTo: 144 * v, dur: 0.42, gain: 0.095 });
    this.blip(b, b.now, { type: 'triangle', freq: 220 * v, dur: 0.42, gain: 0.08 });
    this.blip(b, b.now + 0.26, { type: 'sawtooth', freq: 130.81 * v, dur: 0.48, gain: 0.1 });
    this.blip(b, b.now + 0.26, { type: 'triangle', freq: 196 * v, dur: 0.48, gain: 0.08 });
  }

  /** Triumphant brass fanfare for advancing into a new Era */
  playEraFanfare() {
    if (!this.allowCue('eraFanfare', 800)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.015);
    const notes = [293.66, 369.99, 440.0, 587.33];
    notes.forEach((f, idx) => {
      const start = b.now + idx * 0.11;
      const dur = idx === notes.length - 1 ? 0.65 : 0.24;
      this.blip(b, start, { type: 'sawtooth', freq: f * v, dur, gain: 0.065 });
      this.blip(b, start, { type: 'triangle', freq: f * 0.5 * v, dur, gain: 0.075 });
    });
  }

  /** Urgent regal Sovereign Horn double-blast when your High Sovereign or their shelter is attacked */
  playSovereignHorn() {
    if (!this.allowCue('sovereignHorn', 2200)) return;
    const b = this.begin();
    if (!b) return;
    // Urgent high-brass royal alarm motif (G4 -> D5 -> G4 -> D5)
    const bursts = [
      { at: 0.0, f1: 392.0, f2: 196.0, dur: 0.18 },
      { at: 0.2, f1: 587.33, f2: 293.66, dur: 0.24 },
      { at: 0.48, f1: 392.0, f2: 196.0, dur: 0.18 },
      { at: 0.68, f1: 659.25, f2: 329.63, dur: 0.45 },
    ];
    for (const seg of bursts) {
      this.blip(b, b.now + seg.at, { type: 'sawtooth', freq: seg.f1, dur: seg.dur, gain: 0.09 });
      this.blip(b, b.now + seg.at, { type: 'triangle', freq: seg.f2, dur: seg.dur, gain: 0.1 });
    }
  }

  /** Crisp bright two-note brass horn chime for Map Flares */
  playFlareHorn() {
    if (!this.allowCue('flareHorn', 260)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary(0.015);
    this.blip(b, b.now, { type: 'triangle', freq: 523.25 * v, dur: 0.16, gain: 0.11 });
    this.blip(b, b.now, { type: 'sawtooth', freq: 261.63 * v, dur: 0.16, gain: 0.05 });
    this.blip(b, b.now + 0.13, { type: 'triangle', freq: 783.99 * v, dur: 0.34, gain: 0.12 });
    this.blip(b, b.now + 0.13, { type: 'sawtooth', freq: 392.0 * v, dur: 0.34, gain: 0.055 });
  }

  playCrispClick() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 1200 * v, dur: 0.015, gain: 0.1 });
  }

  playConfirmSelect() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 523.25 * v, dur: 0.1, gain: 0.08 });
    this.blip(b, b.now + 0.08, { type: 'sine', freq: 783.99 * v, dur: 0.15, gain: 0.1 });
  }

  playErrorBuzz() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sawtooth', freq: 150 * v, dur: 0.2, gain: 0.08 });
    this.blip(b, b.now, { type: 'sawtooth', freq: 159 * v, dur: 0.2, gain: 0.08 });
  }

  playFootstepWood() {
    if (!this.allowCue('footWood', 120)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'triangle', freq: 180 * v, freqTo: 60 * v, dur: 0.09, gain: 0.1 });
    this.noiseBurst(b, b.now, { dur: 0.04, gain: 0.05, from: 800, to: 300 });
  }

  playFootstepStone() {
    if (!this.allowCue('footStone', 120)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.noiseBurst(b, b.now, { dur: 0.05, gain: 0.08, from: 1000 * v, to: 600 * v });
    this.blip(b, b.now, { type: 'triangle', freq: 300 * v, dur: 0.03, gain: 0.04 });
  }

  playSwordClash() {
    if (!this.allowCue('swordClash', 110)) return;
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 2800 * v, dur: 0.25, gain: 0.05 });
    this.blip(b, b.now, { type: 'sine', freq: 3420 * v, dur: 0.2, gain: 0.04 });
    this.blip(b, b.now, { type: 'sine', freq: 4150 * v, dur: 0.15, gain: 0.03 });
    this.blip(b, b.now, { type: 'sine', freq: 4980 * v, dur: 0.1, gain: 0.02 });
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.08, from: 3000, to: 800 });
  }

  playMeleePunch() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'triangle', freq: 140 * v, freqTo: 30 * v, dur: 0.15, gain: 0.18 });
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.1, from: 600, to: 80 });
  }

  playShieldBlock() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 100 * v, freqTo: 30 * v, dur: 0.2, gain: 0.2 });
    this.noiseBurst(b, b.now, { dur: 0.15, gain: 0.12, from: 500, to: 100 });
  }

  playJumpLandingThud() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 140 * v, freqTo: 35 * v, dur: 0.16, gain: 0.15 });
    this.noiseBurst(b, b.now, { dur: 0.12, gain: 0.08, from: 300, to: 60 });
  }

  playChiptuneExplosion() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.noiseBurst(b, b.now, { dur: 0.4, gain: 0.2, from: 1000, to: 100 });
    this.blip(b, b.now, { type: 'triangle', freq: 160 * v, freqTo: 30 * v, dur: 0.35, gain: 0.25 });
  }

  playCoinPickup() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'square', freq: 987.77 * v, dur: 0.1, gain: 0.08 });
    this.blip(b, b.now + 0.08, { type: 'square', freq: 1318.51 * v, dur: 0.2, gain: 0.08 });
  }

  playPowerupChime() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [523.25, 659.25, 783.99, 1046.5, 1318.51];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.06, { type: 'sine', freq: freq * v, dur: 0.15, gain: 0.06 });
    });
  }

  playLevelUpStinger() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.0, 523.25, 659.25, 783.99, 1046.5];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.07, { type: 'sine', freq: freq * v, dur: 0.25, gain: 0.06 });
    });
    const tailTime = notes.length * 0.07;
    this.noiseBurst(b, b.now + tailTime, { dur: 0.8, gain: 0.05, from: 3000, to: 6000 });
    for (let i = 0; i < 5; i++) {
      this.blip(b, b.now + tailTime + i * 0.1, {
        type: 'sine',
        freq: (2000 + i * 500) * this.vary(0.1),
        dur: 0.2,
        gain: 0.03,
      });
    }
  }

  playVictoryFanfare() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [261.63, 329.63, 392.0, 523.25];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.1, { type: 'sawtooth', freq: freq * v, dur: 0.4, gain: 0.06 });
      this.blip(b, b.now + i * 0.1, { type: 'sine', freq: freq * v, dur: 0.4, gain: 0.04 });
    });
    const chordTime = notes.length * 0.1;
    notes.forEach((freq) => {
      this.blip(b, b.now + chordTime, { type: 'triangle', freq: freq * v, dur: 0.8, gain: 0.06 });
    });
  }

  playDefeatMotif() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    const notes = [311.13, 261.63, 246.94, 196.0];
    notes.forEach((freq, i) => {
      this.blip(b, b.now + i * 0.15, { type: 'sawtooth', freq: freq * v, dur: 0.3, gain: 0.08 });
      this.blip(b, b.now + i * 0.15, { type: 'sine', freq: freq * 0.5 * v, dur: 0.35, gain: 0.06 });
    });
  }

  playGeneralDamage() {
    const b = this.begin();
    if (!b) return;
    this.blip(b, b.now, { type: 'sawtooth', freq: 180, dur: 0.1, gain: 0.22 });
    this.blip(b, b.now + 0.1, {
      type: 'sawtooth',
      freq: 90,
      dur: 0.15,
      gain: 0.22,
    });
  }

  playGunshotBlast() {
    const b = this.begin();
    if (!b) return;
    const v = this.vary();
    this.blip(b, b.now, { type: 'sine', freq: 120 * v, freqTo: 40 * v, dur: 0.15, gain: 0.2 });
    this.noiseBurst(b, b.now, { dur: 0.08, gain: 0.15, from: 4000 * v, to: 1000 * v });
  }

  // --- Ambient world soundscape (wind, shore waves, birds & gulls) ----------

  startAmbience() {
    if (this.ambRunning) return;
    const ctx = this.ensure();
    const out = this.sfxMaster;
    if (!ctx || !out) return;

    this.ambRunning = true;
    const now = ctx.currentTime;

    // Shared 2-second looping white noise buffer
    const len = Math.max(1, Math.floor(ctx.sampleRate * 2));
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = Math.random() * 2 - 1;
    }

    // 1. Soft highland wind with 0.07 Hz swell LFO
    const windSrc = ctx.createBufferSource();
    windSrc.buffer = buf;
    windSrc.loop = true;
    const windFilter = ctx.createBiquadFilter();
    windFilter.type = 'lowpass';
    windFilter.frequency.setValueAtTime(420, now);
    const windGain = ctx.createGain();
    windGain.gain.setValueAtTime(0.03, now);
    const windLfo = ctx.createOscillator();
    windLfo.frequency.setValueAtTime(0.07, now);
    const windLfoGain = ctx.createGain();
    windLfoGain.gain.setValueAtTime(0.015, now);

    windLfo.connect(windLfoGain);
    windLfoGain.connect(windGain.gain);
    windSrc.connect(windFilter);
    windFilter.connect(windGain);
    windGain.connect(out);
    windSrc.start(now);
    windLfo.start(now);

    // 2. Coastal waves & river surf with 0.22 Hz swell LFO (fades in near water)
    const waterSrc = ctx.createBufferSource();
    waterSrc.buffer = buf;
    waterSrc.loop = true;
    const waterFilter = ctx.createBiquadFilter();
    waterFilter.type = 'bandpass';
    waterFilter.frequency.setValueAtTime(850, now);
    waterFilter.Q.setValueAtTime(0.8, now);
    const waterSwell = ctx.createGain();
    waterSwell.gain.setValueAtTime(0.75, now);
    const waterLfo = ctx.createOscillator();
    waterLfo.frequency.setValueAtTime(0.22, now);
    const waterLfoGain = ctx.createGain();
    waterLfoGain.gain.setValueAtTime(0.25, now);
    const waterOut = ctx.createGain();
    waterOut.gain.setValueAtTime(this.ambWaterMix * 0.03, now);
    this.ambWaterGain = waterOut;

    waterLfo.connect(waterLfoGain);
    waterLfoGain.connect(waterSwell.gain);
    waterSrc.connect(waterFilter);
    waterFilter.connect(waterSwell);
    waterSwell.connect(waterOut);
    waterOut.connect(out);
    waterSrc.start(now + 0.37);
    waterLfo.start(now);

    this.ambNodes = [
      windSrc,
      windFilter,
      windGain,
      windLfo,
      windLfoGain,
      waterSrc,
      waterFilter,
      waterSwell,
      waterLfo,
      waterLfoGain,
      waterOut,
    ];

    this.scheduleNextBirdCall();
  }

  stopAmbience() {
    this.ambRunning = false;
    if (this.ambBirdTimer !== null) {
      clearTimeout(this.ambBirdTimer);
      this.ambBirdTimer = null;
    }
    this.ambWaterGain = null;
    for (const n of this.ambNodes) {
      try {
        n.stop?.();
      } catch {
        // Ignore already-stopped AudioNode
      }
      try {
        n.disconnect?.();
      } catch {
        // Ignore disconnect errors
      }
    }
    this.ambNodes = [];
  }

  setAmbientWater(mix: number) {
    const clamped = Number.isFinite(mix) ? Math.max(0, Math.min(1, mix)) : 0;
    this.ambWaterMix = clamped;
    if (this.ambWaterGain && this.ctx && Number.isFinite(this.ctx.currentTime)) {
      this.ambWaterGain.gain.setTargetAtTime(
        clamped * 0.03,
        this.ctx.currentTime,
        0.8,
      );
    }
  }

  private scheduleNextBirdCall() {
    if (!this.ambRunning) return;
    const delayMs = 5000 + Math.random() * 9000;
    this.ambBirdTimer = setTimeout(() => {
      this.ambBirdTimer = null;
      if (!this.ambRunning) return;
      this.playAmbientBirdCall();
      this.scheduleNextBirdCall();
    }, delayMs);
  }

  private playAmbientBirdCall() {
    const ctx = this.ctx;
    const out = this.sfxMaster;
    if (!ctx || !out || this.muted || ctx.state !== 'running') return;
    const t0 = ctx.currentTime + 0.02;

    if (this.ambWaterMix > 0.35 && Math.random() < 0.3) {
      // Distant coastal gull cry
      const osc = ctx.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(950, t0);
      osc.frequency.exponentialRampToValueAtTime(620, t0 + 0.35);

      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.setValueAtTime(1800, t0);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(0.012, t0 + 0.06);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);

      osc.connect(lp);
      lp.connect(g);
      g.connect(out);
      osc.start(t0);
      osc.stop(t0 + 0.37);
      return;
    }

    // 2 to 4 gentle woodland birdsong chirps (2.2–4.2 kHz)
    const count = 2 + Math.floor(Math.random() * 3);
    let cursor = t0;
    for (let i = 0; i < count; i++) {
      const dur = 0.06 + Math.random() * 0.06;
      const f0 = 2200 + Math.random() * 1400;
      const f1 = Math.max(2200, Math.min(4200, f0 * (Math.random() < 0.5 ? 1.28 : 0.78)));

      const osc = ctx.createOscillator();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(f0, cursor);
      osc.frequency.exponentialRampToValueAtTime(f1, cursor + dur);

      const g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, cursor);
      g.gain.exponentialRampToValueAtTime(0.018, cursor + dur * 0.25);
      g.gain.exponentialRampToValueAtTime(0.0001, cursor + dur);

      osc.connect(g);
      g.connect(out);
      osc.start(cursor);
      osc.stop(cursor + dur + 0.01);

      cursor += dur + 0.05 + Math.random() * 0.07;
    }
  }
}

/** Shared singleton — import and use anywhere. */
export const gameAudio = new GameAudio();

// ============================================================================
// GENERAL UTILITIES & MATH HELPERS
// ============================================================================

export const clamp = (value: number, min: number, max: number): number => {
  return Math.max(min, Math.min(max, value));
};

export const shuffle = <T,>(items: T[]): T[] => {
  const result = [...items];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
};

export const formatTime = (seconds: number): string => {
  const clamped = Math.max(0, Math.floor(seconds));
  const minutes = Math.floor(clamped / 60);
  const remaining = clamped % 60;
  return `${minutes}:${remaining.toString().padStart(2, '0')}`;
};

export const prepareCanvas = (
  ctx: CanvasRenderingContext2D,
  width: number,
  height: number,
  maxDpr = 1.5,
): void => {
  const safeW = Math.max(1, Math.floor(width));
  const safeH = Math.max(1, Math.floor(height));
  const scale = Math.min(window.devicePixelRatio || 1, maxDpr);
  const displayWidth = Math.max(1, Math.floor(safeW * scale));
  const displayHeight = Math.max(1, Math.floor(safeH * scale));

  if (
    ctx.canvas.width !== displayWidth ||
    ctx.canvas.height !== displayHeight
  ) {
    ctx.canvas.width = displayWidth;
    ctx.canvas.height = displayHeight;
  }

  ctx.setTransform(scale, 0, 0, scale, 0, 0);
};

export const createFixedStepper = (stepMs: number, maxSubSteps = 5) => {
  let lastTime = 0;
  let accumulator = 0;

  return (time: number, onStep: (deltaSeconds: number) => void): void => {
    if (lastTime === 0) {
      lastTime = time;
      return;
    }

    const frameMs = Math.min(time - lastTime, stepMs * maxSubSteps);
    lastTime = time;
    accumulator += frameMs;

    let steps = 0;
    while (accumulator >= stepMs && steps < maxSubSteps) {
      onStep(stepMs / 1000);
      accumulator -= stepMs;
      steps += 1;
    }
  };
};

/**
 * A 2D coordinate representing a position in the game world.
 */
export interface Position {
  x: number;
  y: number;
}

/**
 * An entity within the game.
 */
export interface Entity extends Position {
  id: string;
  type: string;
  width: number;
  height: number;
  vx: number;
  vy: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The current phase of the game.
 */
export type GamePhase =
  | 'START'
  | 'PLAYING'
  | 'PAUSED'
  | 'GAME_OVER'
  | 'VICTORY'
  | 'LEVEL_COMPLETE';

/**
 * The overall state of the game.
 */
export interface GameState {
  status: GamePhase;
  score: number;
  level: number;
  timer?: number;
  moves?: number;
  lives?: number;
  [key: string]: any; // Allow flexible properties
}

/**
 * The music track to be used in the game.
 */
export interface MusicTrack {
  name: string;
  url: string;
  description: string;
}

declare global {
  interface Window {
    PlaygroundSDK: any;
  }
}

/**
 * Configuration for a sprite sheet.
 */
export interface SpriteConfig {
  url: string;
  frameWidth?: number;
  frameHeight?: number;
  frameCount?: number;
}

/**
 * Preloads all assets defined in the manifest.
 * Returns a dictionary of loaded images (keyed by manifest ID) and a loading state.
 *
 * WARNING: Generated sprites already have transparent backgrounds removed server-side.
 * Do not run client-side `ctx.getImageData()` loops to strip backgrounds. If you ever
 * call `ctx.getImageData()`, wrap it in `try / catch` and fall back to raw `ctx.drawImage()`
 * in case an external asset fell back to `no-cors` loading.
 */
export function useAssets(manifest: Record<string, string>) {
  const [assets, setAssets] = useState<Record<string, HTMLImageElement | null>>(
    {},
  );
  // Start ready immediately so the Pre-Game Title screen mounts in < 100ms while
  // all spritesheets and icons stream asynchronously in the background.
  const [isReady, setIsReady] = useState(true);

  // Stringify the manifest to prevent infinite re-renders if an inline object is passed
  const manifestStr = JSON.stringify(manifest);

  useEffect(() => {
    const currentManifest = JSON.parse(manifestStr) as Record<string, string>;
    const entries = Object.entries(currentManifest);
    if (entries.length === 0) {
      setIsReady(true);
      return;
    }

    let cancelled = false;
    const loadedAssets: Record<string, HTMLImageElement | null> = {};
    const activeImgs = new Set<HTMLImageElement>();
    const activeTimers = new Set<number>();

    const MAX_CONCURRENCY = 6;
    const ASSET_TIMEOUT_MS = 6000;
    let nextIndex = 0;
    let completed = 0;
    let pendingPublish = 0;

    const publishSnapshot = () => {
      if (cancelled) return;
      pendingPublish = 0;
      setAssets({...loadedAssets});
    };

    const loadNext = () => {
      if (cancelled) return;
      while (activeImgs.size < MAX_CONCURRENCY && nextIndex < entries.length) {
        const [id, url] = entries[nextIndex++];
        const img = new Image();
        let finished = false;
        let retriedWithoutCors = false;
        activeImgs.add(img);

        const finish = (result: HTMLImageElement | null) => {
          if (finished) return;
          finished = true;
          window.clearTimeout(timerId);
          activeTimers.delete(timerId);
          activeImgs.delete(img);
          img.onload = null;
          img.onerror = null;
          if (cancelled) return;

          loadedAssets[id] = result;
          completed++;
          pendingPublish++;
          if (completed === entries.length || pendingPublish >= 6) {
            publishSnapshot();
          }
          loadNext();
        };

        const timerId = window.setTimeout(() => {
          console.warn(`[AssetPreloader] Timed out loading asset: ${id} at ${url}`);
          finish(null);
        }, ASSET_TIMEOUT_MS);
        activeTimers.add(timerId);

        img.crossOrigin = 'anonymous';
        img.decoding = 'async';
        img.onload = () => finish(img);
        img.onerror = () => {
          if (cancelled || finished) return;
          if (!retriedWithoutCors) {
            retriedWithoutCors = true;
            img.removeAttribute('crossorigin');
            img.src = url;
            return;
          }
          console.warn(`[AssetPreloader] Failed to load asset: ${id} at ${url}`);
          finish(null);
        };
        img.src = url;
      }
    };

    // Defer starting the background fetch pool until after the first paint frame
    const rafId = window.requestAnimationFrame(() => {
      if (!cancelled) loadNext();
    });

    return () => {
      cancelled = true;
      window.cancelAnimationFrame(rafId);
      activeTimers.forEach((tid) => window.clearTimeout(tid));
      activeTimers.clear();
      activeImgs.forEach((img) => {
        img.onload = null;
        img.onerror = null;
      });
      activeImgs.clear();
    };
  }, [manifestStr]);

  return {assets, isReady};
}

/**
 * Safely draws an entire image asset on the canvas. If the asset failed to load,
 * falls back to rendering a primitive geometric shape to prevent crashing.
 *
 * Note: Draws from top-left (consistent with standard Canvas drawImage).
 *
 * WARNING: This draws the WHOLE source image (5-arg drawImage) and does not support
 * frame extraction. For animated spritesheets, use the `html-sprite-renderer` skill
 * (`SpriteRenderer` class) instead.
 */
export function drawAsset(
  ctx: CanvasRenderingContext2D,
  img: HTMLImageElement | null | undefined,
  x: number,
  y: number,
  w: number,
  h: number,
  fallbackDraw: (ctx: CanvasRenderingContext2D) => void,
) {
  if (img && img.complete && img.naturalWidth > 0) {
    ctx.drawImage(img, x, y, w, h);
  } else {
    fallbackDraw(ctx);
  }
}

/**
 * Robust background drawing function.
 * If a background image is provided, it draws it covering the full canvas width and height.
 * If camera coordinates are provided, it can optionally do parallax scrolling.
 * If the image fails to load, it falls back to a solid color.
 */
export function drawBackground(
  ctx: CanvasRenderingContext2D,
  bgImg: HTMLImageElement | null | undefined,
  canvasWidth: number,
  canvasHeight: number,
  fallbackColor = '#222222',
  camX = 0,
  camY = 0,
) {
  if (bgImg && bgImg.complete && bgImg.naturalWidth > 0) {
    // Parallax logic: scroll the background slightly slower than the camera
    const parallaxFactor = 0.5;
    const bgX = (camX * parallaxFactor) % canvasWidth;
    const bgY = (camY * parallaxFactor) % canvasHeight;

    // Draw a 2x2 grid of the background image to ensure the whole screen is covered during scrolling
    ctx.drawImage(bgImg, -bgX, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX + canvasWidth, -bgY, canvasWidth, canvasHeight);
    ctx.drawImage(bgImg, -bgX, -bgY + canvasHeight, canvasWidth, canvasHeight);
    ctx.drawImage(
      bgImg,
      -bgX + canvasWidth,
      -bgY + canvasHeight,
      canvasWidth,
      canvasHeight,
    );
  } else {
    // Fallback to solid color
    ctx.fillStyle = fallbackColor;
    ctx.fillRect(0, 0, canvasWidth, canvasHeight);
  }
}

const MOBILE_MAX_WIDTH_PX = 768;
const MOBILE_LANDSCAPE_MAX_WIDTH_PX = 960;
const MOBILE_LANDSCAPE_MAX_HEIGHT_PX = 540;

function computeIsMobile(): boolean {
  if (typeof window === 'undefined') return false;
  const ua =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(
      navigator.userAgent,
    );
  const isIpadOs =
    /Macintosh/i.test(navigator.userAgent) && navigator.maxTouchPoints > 1;
  const coarsePointer =
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(pointer: coarse)').matches;
  const hasTouch =
    (navigator.maxTouchPoints ?? 0) > 0 || 'ontouchstart' in window;
  const touchPhoneLandscape =
    hasTouch &&
    window.innerWidth <= MOBILE_LANDSCAPE_MAX_WIDTH_PX &&
    window.innerHeight <= MOBILE_LANDSCAPE_MAX_HEIGHT_PX;
  const small = window.innerWidth < MOBILE_MAX_WIDTH_PX;
  return ua || isIpadOs || coarsePointer || touchPhoneLandscape || small;
}

/**
 * Detects mobile/touch devices, including landscape phone viewports in
 * Chrome DevTools touch emulation without activating on full-size touch
 * laptops. Reacts to viewport resize, orientation changes, and DevTools
 * touch-emulation media query changes.
 */
export function useIsMobile(): boolean {
  const [isMobile, setIsMobile] = useState(computeIsMobile);

  useEffect(() => {
    const update = () => {
      setIsMobile(computeIsMobile());
    };
    window.addEventListener('resize', update);
    window.addEventListener('orientationchange', update);
    const mql =
      typeof window.matchMedia === 'function'
        ? window.matchMedia('(pointer: coarse)')
        : null;
    mql?.addEventListener?.('change', update);
    return () => {
      window.removeEventListener('resize', update);
      window.removeEventListener('orientationchange', update);
      mql?.removeEventListener?.('change', update);
    };
  }, []);

  return isMobile;
}
