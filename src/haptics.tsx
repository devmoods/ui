import { type ReactNode, createContext, use } from 'react';

/**
 * `selection`: a value changed, like a switch that was toggled.
 * `impact`: a gesture reached its goal, like a pull that will refresh.
 * `success`: work is done, like a form that was saved.
 * `error`: work failed.
 *
 * The components only use the first two. The app calls the others.
 */
export type HapticKind = 'selection' | 'impact' | 'success' | 'error';

/**
 * Written as a method, as TypeScript then also takes a handler for only some
 * of the kinds. One from before `success` and `error` still compiles.
 */
export type HapticHandler = {
  handler(kind: HapticKind): void;
}['handler'];

const HapticsContext = createContext<HapticHandler | null>(null);

export interface HapticsProviderProps {
  /**
   * Called instead of the web fallback when a component wants to tick.
   * An app in a native shell, like a `WKWebView`, can pass the call on to
   * the native haptics (`UISelectionFeedbackGenerator`,
   * `UIImpactFeedbackGenerator` and `UINotificationFeedbackGenerator` on
   * iOS).
   */
  haptic: HapticHandler;
  children?: ReactNode;
}

/**
 * Gives touch components, like `PullToRefresh` and `Switch`, your own
 * haptic feedback.
 */
export function HapticsProvider({ haptic, children }: HapticsProviderProps) {
  return <HapticsContext value={haptic}>{children}</HapticsContext>;
}

/**
 * The handler of the nearest `HapticsProvider`, or `null`. For components
 * with their own fallback, like the native switch in `Switch`, so they do
 * not tick twice. Not exported from the package.
 */
export function useHapticsProvider() {
  return use(HapticsContext);
}

/**
 * Returns a function that ticks: with the handler of the nearest
 * `HapticsProvider`, or else with the web fallback. Call it from an event
 * handler, as browsers only allow it after the user has tapped the page.
 */
export function useHaptic(): HapticHandler {
  return useHapticsProvider() ?? webHaptic;
}

// In milliseconds: on, off, on and so on. A success ends stronger than it
// starts, and an error is three hard knocks, like in iOS.
const vibrations: Record<HapticKind, number | number[]> = {
  selection: 4,
  impact: 8,
  success: [8, 90, 16],
  error: [16, 70, 16, 70, 16],
};

// iOS has only one strength, so there the number of ticks tells the kinds
// apart.
const iosTicks: Record<HapticKind, number> = {
  selection: 1,
  impact: 1,
  success: 2,
  error: 3,
};
const IOS_TICK_GAP = 110; // ms

function webHaptic(kind: HapticKind) {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    // Chrome blocks it, with a warning, until the user has tapped the page.
    if (navigator.userActivation?.hasBeenActive ?? true) {
      navigator.vibrate(vibrations[kind]);
    }
    return;
  }

  tickIos();
  for (let tick = 1; tick < iosTicks[kind]; tick++) {
    setTimeout(tickIos, tick * IOS_TICK_GAP);
  }
}

// iOS has no `vibrate`, but it ticks when a switch is toggled.
let iosSwitch: HTMLLabelElement | null = null;
function tickIos() {
  if (typeof document === 'undefined' || !document.body) {
    return;
  }
  if (!iosSwitch?.isConnected) {
    iosSwitch = document.createElement('label');
    iosSwitch.hidden = true;
    iosSwitch.innerHTML = '<input type="checkbox" switch tabindex="-1">';
    // The app should not see these events, like a "click outside" that
    // closes a popover.
    for (const type of ['click', 'input', 'change']) {
      iosSwitch.addEventListener(type, (e) => e.stopPropagation());
    }
    document.body.append(iosSwitch);
  }
  iosSwitch.click();
}
