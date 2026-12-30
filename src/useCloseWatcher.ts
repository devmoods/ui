import { createContext, type RefObject, use, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { ViewActiveContext } from './viewActiveContext';

type Watcher = EventTarget & { destroy(): void };
type LayerRef = RefObject<HTMLElement | null>;

// A portal keeps its React parent even when the dialogs are siblings in the DOM.
export const CloseWatcherParent = createContext<LayerRef | null>(null);

// The browser can close several watchers at once if the modals opened
// without a tap between them. Keep just one, for the top modal in each
// window. This includes the Picker sheet and mobile sidebar, which have
// their own portals and focus handling outside useModalStack.
interface Layer {
  parent: LayerRef | null;
  watch(): void;
  stop(): void;
}

const stacks = new WeakMap<Window, Layer[]>();

// A field can stop Escape before it reaches Ariakit without preventing
// the browser's close request. Remember the key for this task, even if
// the field closes one modal and exposes a different watcher.
const escapes = new WeakMap<Window, number>();

function noteEscape(this: Window, event: KeyboardEvent) {
  if (event.key === 'Escape') {
    this.clearTimeout(escapes.get(this));
    escapes.set(
      this,
      this.setTimeout(() => escapes.delete(this)),
    );
  }
}

/** Android Back and other platform close requests without a key press. */
export function useCloseWatcher(
  open: boolean,
  ref: LayerRef,
  onDismiss: (() => void) | undefined,
) {
  const active = use(ViewActiveContext) !== false && open;
  const parent = use(CloseWatcherParent);
  const latest = useRef({ onDismiss, parent });
  const resume = useRef<(() => void) | null>(null);

  useSafeLayoutEffect(() => {
    // Back during a save used up the watcher. When the modal can close
    // again, restore it without moving a covered modal to the top.
    if (!latest.current.onDismiss && onDismiss) {
      resume.current?.();
    }

    // Rotating a phone can change the parent of a modal in the sidebar.
    // Keep its place below any confirmation already open above it.
    latest.current = { onDismiss, parent };
  }, [onDismiss, parent]);

  useSafeLayoutEffect(() => {
    if (!active) {
      return;
    }
    const win = ref.current?.ownerDocument.defaultView ?? window;
    const { CloseWatcher } = win as Window & {
      CloseWatcher?: new () => Watcher;
    };
    if (typeof CloseWatcher !== 'function') {
      return;
    }

    const stack = stacks.get(win) ?? [];
    stacks.set(win, stack);
    let watcher: Watcher | undefined;
    const layer: Layer = {
      get parent() {
        return latest.current.parent;
      },
      watch() {
        resume.current = null;
        try {
          watcher = new CloseWatcher();
        } catch {
          // The window can be inactive, e.g. an iframe that was removed.
          return;
        }
        win.addEventListener('keydown', noteEscape, true);
        watcher.addEventListener('close', () => {
          layer.stop();
          // Leave Escape to the existing key handlers. The browser has
          // consumed the watcher, so replace it for the next Back.
          win.clearTimeout(escapes.get(win));
          if (escapes.delete(win)) {
            layer.watch();
            return;
          }
          // One shot even if the app keeps the modal open. Immediately
          // replacing the watcher would trap the user on this page.
          resume.current = layer.watch;
          latest.current.onDismiss?.();
        });
      },
      stop() {
        resume.current = null;
        win.removeEventListener('keydown', noteEscape, true);
        watcher?.destroy();
      },
    };

    // When both open together or a covered view returns, React can run
    // the child's layout effect first. Leave its watcher in place.
    const child = stack.findIndex((other) => other.parent === ref);
    if (child === -1) {
      stack.at(-1)?.stop();
      stack.push(layer);
      layer.watch();
    } else {
      stack.splice(child, 0, layer);
    }

    return () => {
      const wasTop = stack.at(-1) === layer;
      stack.splice(stack.indexOf(layer), 1);
      if (wasTop) {
        layer.stop();
        stack.at(-1)?.watch();
      }
    };
  }, [active, ref]);
}
