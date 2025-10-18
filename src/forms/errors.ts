import { type ErrorMessage, type MessageWithArgs } from './types';

/**
 * Traverse an Errors data structure and figure out
 * if it has any errors.
 *
 * Errors is the type of structure you get from calling
 * one of the validation functions.
 */
export function hasErrors(errors: unknown): boolean {
  if (errors == null) {
    return false;
  }

  if (Array.isArray(errors)) {
    if (errors.length === 0) {
      return false;
    }

    return errors.some((error) => hasErrors(error));
  }

  if (isMessageWithArgs(errors)) {
    return true;
  }

  if (typeof errors === 'object') {
    return Object.keys(errors).some((key) =>
      hasErrors((errors as Record<string, any>)[key]),
    );
  }

  if (typeof errors === 'string') {
    return true;
  }

  return false;
}

/**
 * Refine the specific type of an error message
 *
 * Error messages are either simple strings or an object containing
 * a string with placeholders and values to fill those placeholders.
 *
 * @param Errors errors
 * @returns boolean
 */
export function isMessageWithArgs(errors: any): errors is MessageWithArgs {
  return !!(
    errors &&
    typeof errors === 'object' &&
    !Array.isArray(errors) &&
    typeof errors.message === 'string' &&
    errors.args
  );
}

/**
 * Convert a ErrorMessage structure to a string
 */
export function joinErrors(
  errors: ErrorMessage[],
  texts?: { [key: string]: string },
) {
  return errors
    .map((error) => {
      if (isMessageWithArgs(error)) {
        return format(texts?.[error.message] ?? error.message, error.args);
      }
      return texts?.[error] || error;
    })
    .join(', ');
}

function format(
  message: string | null | undefined,
  args: { [key: string]: any },
) {
  const pattern = Object.keys(args).join('|');
  return (message || '').replace(
    new RegExp(`{(${pattern})}`, 'g'),
    /* v8 ignore next 1 */
    (placeholder, match) => args[match] ?? placeholder,
  );
}
