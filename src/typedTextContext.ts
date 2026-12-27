import {
  createContext,
  type Ref,
  type RefObject,
  use,
  useImperativeHandle,
} from 'react';

import { useSafeLayoutEffect } from './useSafeLayoutEffect';

/** Text the user typed in a picker, which the app does not have yet. */
export interface TypedText {
  /** Gives it to the app, or drops it when it can not be used. */
  save: () => void;
  /** Drops it, and closes the popup. */
  drop: () => void;
}

interface TypedTextContextValue {
  textRef: Ref<TypedText>;
  /** The button that drops the text, outside of the picker. */
  clearButtonRef: RefObject<HTMLElement | null>;
  onTypingChange: (isTyping: boolean) => void;
}

/**
 * Lets `DateTimePicker` save or drop the text in its two pickers. A picker
 * keeps typed text until focus leaves it, and while focus is in its popup.
 */
export const TypedTextContext = createContext<TypedTextContextValue | null>(
  null,
);

/** Whether the picker is a part of a field that saves its text for it. */
export const useIsPartOfField = () => use(TypedTextContext) !== null;

/**
 * For a picker that can be a part of another field. Returns whether an event
 * is a press on the clear button of that field. The popup must not close on
 * it, as a close saves the text that the button drops.
 */
export function useTypedText(isTyping: boolean, text: TypedText) {
  const context = use(TypedTextContext);
  const onTypingChange = context?.onTypingChange;
  useImperativeHandle(context?.textRef, () => text);

  // Not in a normal effect: React renders the field in a later task then, and
  // a form sent before that would not have the text.
  useSafeLayoutEffect(() => {
    onTypingChange?.(isTyping);
  }, [isTyping, onTypingChange]);

  return (event: Pick<Event, 'target' | 'type'>) =>
    // Tab to the button is not a press, and saves the text like other keys
    // that leave the field.
    event.type !== 'focusin' &&
    !!context?.clearButtonRef.current?.contains(event.target as Node);
}
