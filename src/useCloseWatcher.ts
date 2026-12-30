import { type RefObject, use, useRef } from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { ViewActiveContext } from './viewActiveContext';

type Watcher = EventTarget & { destroy(): void };

// The browser can close several watchers at once if the modals opened
// without a tap between them. Keep just one, for the top modal in each
// window. This includes the Picker sheet and mobile sidebar, which have
// their own portals and focus handling outside useModalStack.
interface Layer {
  watch(): void;
  stop(): void;
}

const stacks = new WeakMap<Window, Layer[]>();

/**
 * Android Back and other platform close requests. Escape is already
 * prevented when a field, a popup or the modal handles the key.
 */
export function useCloseWatcher(
  open: boolean,
  ref: RefObject<HTMLElement | null>,
  onDismiss: (() => void) | undefined,
) {
  const active = use(ViewActiveContext) !== false && open;
  const dismiss = useRef(onDismiss);
  const resume = useRef<(() => void) | null>(null);

  useSafeLayoutEffect(() => {
    // Back during a save used up the watcher. When the modal can close
    // again, restore it without moving a covered modal to the top.
    if (!dismiss.current && onDismiss) {
      resume.current?.();
    }
    dismiss.current = onDismiss;
  }, [onDismiss]);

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
      watch() {
        resume.current = null;
        try {
          watcher = new CloseWatcher();
        } catch {
          // The window can be inactive, e.g. an iframe that was removed.
          return;
        }
        watcher.addEventListener('close', () => {
          // One shot even if the app keeps the modal open. Immediately
          // replacing the watcher would trap the user on this page.
          resume.current = layer.watch;
          dismiss.current?.();
        });
      },
      stop() {
        resume.current = null;
        watcher?.destroy();
      },
    };

    stack.at(-1)?.stop();
    stack.push(layer);
    layer.watch();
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
