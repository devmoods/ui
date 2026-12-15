import {
  type Context,
  type ContextType,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';

import { ThemeScopeContext } from './themeScopeContext';
import {
  composedAncestors,
  PortalPlaceContext,
  portalRootOf,
} from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';

// Where the question was asked: the place of the element that was just
// pressed or has focus, and the ThemeScope of the component that asked.
// The dialog shows there, so it is on top of a native <dialog> it was asked
// from, and has its colors and language. Without either, it is where the
// provider is.
interface Place {
  portalPlace: ContextType<typeof PortalPlaceContext>;
  themeScope: ContextType<typeof ThemeScopeContext>;
}

interface Question<Options, Result> {
  options: Options;
  resolve: (answer: Result) => void;
  revision: number;
}

export type Ask<Options, Result> = (
  options: Options,
  place: Place,
) => Promise<Result>;

type RequestContext<Options, Result> = Context<Ask<Options, Result> | null>;

// The element with focus, also inside a shadow root. Not the body.
function focusedElement() {
  let element = typeof document === 'undefined' ? null : document.activeElement;
  while (element?.shadowRoot?.activeElement) {
    element = element.shadowRoot.activeElement;
  }
  return element === element?.ownerDocument.body ? null : element;
}

// The element the user just pressed with a pointer. Safari does not focus a
// button that is clicked, so focus can be on the body, or still somewhere
// else, while the question is asked from a button in a native <dialog> or
// [popover]. A press in the last second wins over focus.
let lastPress: { element: Element; time: number } | null = null;

function onPointerDown(event: PointerEvent) {
  const [target] = event.composedPath();
  lastPress =
    target instanceof Element
      ? { element: target, time: performance.now() }
      : null;
}

// Whether every native <dialog> and [popover] around the element is open.
// A button can close its dialog and then ask, and a question in the closed
// dialog would not show.
function isShown(element: Element) {
  for (const node of composedAncestors(element)) {
    if (node instanceof HTMLDialogElement && !node.open) {
      return false;
    }
    // Without the popover API, like in Safari 16, [popover] hides nothing.
    if (
      node.hasAttribute('popover') &&
      node instanceof HTMLElement &&
      typeof node.showPopover === 'function'
    ) {
      try {
        if (!node.matches(':popover-open')) {
          return false;
        }
      } catch {
        // A browser that does not know :popover-open.
      }
    }
  }
  return true;
}

// Where the question is asked from: what was just pressed, or what has
// focus.
function askedFrom() {
  if (
    lastPress?.element.isConnected &&
    performance.now() - lastPress.time < 1000 &&
    isShown(lastPress.element)
  ) {
    return lastPress.element;
  }
  const focused = focusedElement();
  return focused && isShown(focused) ? focused : null;
}

// The providers that listen for presses. They share one listener.
let listeners = 0;

// Shared by useConfirm and useActionSheet. Each provider has its own
// pending request and its own answer for cancellation.
export function DialogRequestProvider<Options, Result>({
  context: Request,
  cancelled,
  children,
  render,
}: {
  context: RequestContext<Options, Result>;
  cancelled: Result;
  children: ReactNode;
  render: (
    options: Options,
    isOpen: boolean,
    answer: (value: Result) => void,
    revision: number,
  ) => ReactNode;
}) {
  // The question stays while the dialog closes, so its text does not vanish.
  const [question, setQuestion] = useState<Question<Options, Result> | null>(
    null,
  );
  const [isOpen, setOpen] = useState(false);
  const [dialogId, setDialogId] = useState(0);
  const [place, setPlace] = useState<Place | null>(null);
  const openQuestionRef = useRef<Question<Options, Result> | null>(null);
  const isUnmountedRef = useRef(false);

  useEffect(() => {
    // The same function is added only once, so it is removed only when the
    // last provider unmounts.
    listeners += 1;
    document.addEventListener('pointerdown', onPointerDown, true);
    return () => {
      listeners -= 1;
      if (listeners === 0) {
        document.removeEventListener('pointerdown', onPointerDown, true);
      }
    };
  }, []);

  const close = useCallback(
    (closed: Question<Options, Result>, answer: Result) => {
      // A question that was replaced can still be on screen, when React waits
      // with the new one. It must not answer the one the user has not seen.
      if (openQuestionRef.current === closed) {
        openQuestionRef.current = null;
        setOpen(false);
        closed.resolve(answer);
      }
    },
    [],
  );

  // Waits until React is done, as StrictMode mounts again at once. And when
  // an Activity shows again, the layout effects of the children run before
  // the one here, and can ask.
  const closeIfStillUnmounted = useCallback(() => {
    queueMicrotask(() => {
      if (isUnmountedRef.current && openQuestionRef.current) {
        close(openQuestionRef.current, cancelled);
      }
    });
  }, [close, cancelled]);

  const ask = useCallback<Ask<Options, Result>>(
    (options, nextPlace) =>
      new Promise((resolve) => {
        // A Modal that opened after the last question made the closed dialog
        // inert, and can be above it. A new dialog is always on top. A
        // question that is still open already is, so there the new question
        // takes its place in the same dialog, and in the same place.
        const previous = openQuestionRef.current;
        if (previous) {
          previous.resolve(cancelled);
        } else {
          setDialogId((id) => id + 1);
          setPlace(nextPlace);
        }
        const nextQuestion = {
          options,
          resolve,
          revision: previous ? previous.revision + 1 : 0,
        };
        openQuestionRef.current = nextQuestion;
        setQuestion(nextQuestion);
        setOpen(true);
        if (isUnmountedRef.current) {
          closeIfStillUnmounted();
        }
      }),
    [closeIfStillUnmounted, cancelled],
  );

  useSafeLayoutEffect(() => {
    isUnmountedRef.current = false;
  }, []);

  // Not in the layout effect. Suspense cleans that up when it shows its
  // fallback, and the question must stay then.
  useEffect(
    () => () => {
      isUnmountedRef.current = true;
      closeIfStillUnmounted();
    },
    [closeIfStillUnmounted],
  );

  return (
    <Request value={ask}>
      {children}
      {question && (
        <ThemeScopeContext key={dialogId} value={place?.themeScope ?? null}>
          <PortalPlaceContext value={place?.portalPlace ?? null}>
            {render(
              question.options,
              isOpen,
              (value) => close(question, value),
              question.revision,
            )}
          </PortalPlaceContext>
        </ThemeScopeContext>
      )}
    </Request>
  );
}

export function useDialogRequest<Options, Result>(
  context: RequestContext<Options, Result>,
  name: string,
) {
  const ask = use(context);
  const themeScope = use(ThemeScopeContext);
  const request = useCallback(
    (options: Options) => {
      const field = askedFrom();
      return ask!(options, {
        // Without the portal context there: the dialog is not inside it.
        portalPlace: field && {
          field,
          place: portalRootOf(field, null),
        },
        themeScope,
      });
    },
    [ask, themeScope],
  );
  if (ask == null) {
    throw new Error(`use${name} must be used inside <${name}Provider>`);
  }
  return request;
}
