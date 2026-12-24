import { type ReactNode, createContext, use } from 'react';

/**
 * `selection`: a value changed, like a switch that was toggled.
 * `impact`: a gesture reached its goal, like a pull that will refresh.
 */
export type HapticKind = 'selection' | 'impact';

export type HapticHandler = (kind: HapticKind) => void;

const HapticsContext = createContext<HapticHandler | null>(null);

export interface HapticsProviderProps {
  /**
   * Called instead of the web fallback when a component wants to tick.
   * An app in a native shell, like a `WKWebView`, can pass the call on to
   * the native haptics (`UISelectionFeedbackGenerator` and
   * `UIImpactFeedbackGenerator` on iOS).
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

// A light tick. iOS has no `vibrate`, but it ticks when a switch is
// toggled.
let iosSwitch: HTMLLabelElement | null = null;
function webHaptic(kind: HapticKind) {
  if (
    typeof navigator !== 'undefined' &&
    typeof navigator.vibrate === 'function'
  ) {
    // Chrome blocks it, with a warning, until the user has tapped the page.
    if (navigator.userActivation?.hasBeenActive ?? true) {
      navigator.vibrate(kind === 'impact' ? 8 : 4);
    }
    return;
  }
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
