import {
  type Context,
  type ContextType,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useInsertionEffect,
  useRef,
  useState,
} from 'react';

import { focusedElement } from './activeElement';
import { DialogRevisionContext } from './dialogRevisionContext';
import { isPromiseLike } from './isPromiseLike';
import { ListGroupAppearanceContext } from './listGroupAppearance';
import { LocaleContext } from './localeContext';
import { ThemeScopeContext } from './themeScopeContext';
import {
  closestComposed,
  composedAncestors,
  PortalPlaceContext,
  portalRootOf,
} from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { TextsContext } from './useText';
import { ViewPortalContext } from './viewActiveContext';

// The trigger determines where the dialog goes in the DOM. The caller
// supplies its theme, locale, translations and portal registration even
// with a provider at the root, so the caller's drawer keeps the dialog usable.
interface Place {
  portalPlace: ContextType<typeof PortalPlaceContext>;
  registerPortal: ContextType<typeof ViewPortalContext>;
  themeScope: ContextType<typeof ThemeScopeContext>;
  listGroupAppearance: ContextType<typeof ListGroupAppearanceContext>;
  locale: ContextType<typeof LocaleContext>;
  texts: ContextType<typeof TextsContext>;
}

interface Question<Options, Result> extends Place {
  options: Options;
  resolve: (answer: Result) => void;
  revision: number;
}

export type Ask<Options, Result> = (
  options: Options,
  place: Place,
) => Promise<Result>;

type RequestContext<Options, Result> = Context<Ask<Options, Result> | null>;

// The element the user just pressed with a pointer. Safari does not focus a
// button that is clicked, so focus can be on the body, or still somewhere
// else, while the question is asked from a button in a native <dialog> or
// [popover]. A press in the last second wins until the next keystroke.
let lastPress: { element: Element; time: number } | null = null;

function onPointerDown(event: PointerEvent) {
  const [target] = event.composedPath();
  lastPress =
    target instanceof Element
      ? { element: target, time: performance.now() }
      : null;
}

function onKeyDown() {
  lastPress = null;
}

// Whether every panel around the element is still open.
// A button can close its dialog and then ask, and a question in the closed
// dialog would not show.
function isShown(element: Element) {
  for (const node of composedAncestors(element)) {
    if (node.hasAttribute('hidden') || node.hasAttribute('inert')) {
      return false;
    }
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

// The buttons of the popups around the element, the closest first, like the
// one of a menu for its items.
function popupButtons(element: Element) {
  const buttons: HTMLElement[] = [];
  let popup = closestComposed(element, '[data-dialog]');

  while (popup) {
    const { id } = popup;
    // An id counts in its own shadow root.
    const root = popup.getRootNode() as Document | ShadowRoot;
    const button = Array.from(
      root.querySelectorAll<HTMLElement>('[aria-controls]'),
    ).find((node) =>
      node.getAttribute('aria-controls')!.split(/\s+/).includes(id),
    );
    if (!button || buttons.includes(button)) {
      break;
    }
    buttons.push(button);
    // The button can be an item in a menu too.
    popup = closestComposed(button, '[data-dialog]');
  }
  return buttons;
}

// A pointer can land on an icon inside a button. Keep the button itself,
// even when Safari leaves focus elsewhere or the button is in a shadow root.
function returnFocusRef(field: Element) {
  for (const node of composedAncestors(field)) {
    if (
      node instanceof HTMLElement &&
      (node.tabIndex >= 0 ||
        node.hasAttribute('tabindex') ||
        node.isContentEditable)
    ) {
      // A menu fades out when it closes, and is then removed from the page
      // with the item that asked. Then its button gets focus. Found now, as
      // the button does not point at a closed menu.
      const places = [node, ...popupButtons(node)];
      const isInClosedPopup = (place: Element) =>
        closestComposed(place, '[data-dialog]:not([data-open])') != null;
      return {
        // A sheet action can open a confirmation, then disappear. Fall
        // back to Ariakit's disclosure when they are all gone or hidden.
        get current() {
          return (
            places.find(
              (place) =>
                place.isConnected && isShown(place) && !isInClosedPopup(place),
            ) ?? null
          );
        },
      };
    }
  }
  return null;
}

// The providers share one set of listeners.
let listeners = 0;

// Shared by useConfirm, usePrompt and useActionSheet. Each provider has its own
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
    /** Answers when the work is done. The question stays open until then. */
    answerAfter: (
      work: (() => void | Promise<unknown>) | undefined,
      value: Result,
    ) => void | Promise<unknown>,
  ) => ReactNode;
}) {
  // The question stays while the dialog closes, so its text does not vanish.
  const [question, setQuestion] = useState<Question<Options, Result> | null>(
    null,
  );
  const [isOpen, setOpen] = useState(false);
  const [dialogId, setDialogId] = useState(0);
  const openQuestionRef = useRef<Question<Options, Result> | null>(null);
  const isUnmountedRef = useRef(false);
  // The work of the open question runs.
  const isWorkingRef = useRef(false);

  useEffect(() => {
    listeners += 1;
    if (listeners === 1) {
      document.addEventListener('pointerdown', onPointerDown, true);
      document.addEventListener('keydown', onKeyDown, true);
    }
    return () => {
      listeners -= 1;
      if (listeners === 0) {
        document.removeEventListener('pointerdown', onPointerDown, true);
        document.removeEventListener('keydown', onKeyDown, true);
        lastPress = null;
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
  // the one here, and can ask. Work that runs can not be stopped, so the
  // answer waits for it, and tells if it was done.
  const closeIfStillUnmounted = useCallback(() => {
    queueMicrotask(() => {
      if (
        isUnmountedRef.current &&
        openQuestionRef.current &&
        !isWorkingRef.current
      ) {
        close(openQuestionRef.current, cancelled);
      }
    });
  }, [close, cancelled]);

  const answerAfter = (
    asked: Question<Options, Result>,
    work: (() => void | Promise<unknown>) | undefined,
    answer: Result,
  ) => {
    // Pressed again while the dialog fades out. The work is not done twice.
    if (openQuestionRef.current !== asked) {
      return;
    }

    const stop = () => {
      isWorkingRef.current = false;
      // Then nobody is there to try again.
      closeIfStillUnmounted();
    };

    const finish = () => {
      isWorkingRef.current = false;
      close(asked, answer);
    };

    // Before the work starts, as it can ask a question itself.
    isWorkingRef.current = true;
    try {
      const result = work?.();
      if (isPromiseLike(result)) {
        return Promise.resolve(result).then(finish, (error: unknown) => {
          stop();
          throw error;
        });
      }
    } catch (error) {
      stop();
      throw error;
    }
    finish();
  };

  const ask = useCallback<Ask<Options, Result>>(
    (options, nextPlace) =>
      new Promise((resolve) => {
        // The user must see how the work goes. Waiting for it could wait
        // forever, when the work is what asks.
        if (isWorkingRef.current) {
          resolve(cancelled);
          return;
        }

        // Keep the original trigger when replacing content in the same
        // dialog. A different native dialog or popover needs a fresh portal.
        // askedFrom excludes closed roots from the new request.
        const previous = openQuestionRef.current;
        previous?.resolve(cancelled);
        const reuse =
          previous &&
          previous.portalPlace?.place.root ===
            nextPlace.portalPlace?.place.root;
        if (!reuse) {
          setDialogId((id) => id + 1);
        }
        const nextQuestion = {
          ...nextPlace,
          portalPlace: reuse ? previous.portalPlace : nextPlace.portalPlace,
          options,
          resolve,
          revision: reuse ? previous.revision + 1 : 0,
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
        <ThemeScopeContext key={dialogId} value={question.themeScope}>
          <PortalPlaceContext value={question.portalPlace}>
            <LocaleContext value={question.locale}>
              <TextsContext value={question.texts}>
                <ViewPortalContext value={question.registerPortal}>
                  <ListGroupAppearanceContext
                    value={question.listGroupAppearance}
                  >
                    <DialogRevisionContext value={question.revision}>
                      {render(
                        question.options,
                        isOpen,
                        (value) => close(question, value),
                        question.revision,
                        (work, value) => answerAfter(question, work, value),
                      )}
                    </DialogRevisionContext>
                  </ListGroupAppearanceContext>
                </ViewPortalContext>
              </TextsContext>
            </LocaleContext>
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
  const registerPortal = use(ViewPortalContext);
  const themeScope = use(ThemeScopeContext);
  const listGroupAppearance = use(ListGroupAppearanceContext);
  const locale = use(LocaleContext);
  const texts = use(TextsContext);
  // Inline themes and texts can change identity on every render. Keep the
  // callback stable and capture the latest values before callers' layout effects.
  const place = {
    themeScope,
    listGroupAppearance,
    locale,
    texts,
    registerPortal,
  };
  const caller = useRef(place);
  useInsertionEffect(() => {
    caller.current = place;
  });

  const request = useCallback(
    (options: Options) => {
      const field = askedFrom();
      return ask!(options, {
        // Without the portal context there: the dialog is not inside it.
        portalPlace: field && {
          field,
          place: portalRootOf(field, null),
          finalFocus: returnFocusRef(field),
        },
        ...caller.current,
      });
    },
    [ask],
  );
  if (ask == null) {
    throw new Error(`use${name} must be used inside <${name}Provider>`);
  }
  return request;
}
