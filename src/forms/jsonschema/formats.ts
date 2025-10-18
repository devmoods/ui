import { parseISO, isDate } from 'date-fns';

export type FormatValidator = (value: any) => boolean;

/**
 * JSON Schema draft v09 removed default `format` validations.
 *
 * But we still maintain a few built-in ones for ease-of-use.
 */
export const FORMAT_VALIDATORS: Record<string, FormatValidator> = {
  email: validateEmail,
  date: validateDate,
  'date-time': validateDate,
};

export const FORMAT_SANITIZERS: {
  [key in ValidationStringFormat]?: (value: string) => string;
} = {
  'credit-card-number': removeNonNumeric,
};

export type ValidationStringFormat<Extra extends string = string> =
  | keyof typeof FORMAT_VALIDATORS
  | Extra;

export function validateEmail(value: string | null | undefined) {
  if (!value) {
    return false;
  }

  const parts = value.split('@');

  if (parts.length !== 2) {
    return false;
  }

  if (!parts[1].includes('.')) {
    return false;
  }

  if (parts[0].substr(-1) === '.') {
    return false;
  }

  return true;
}

export function validateDate(value: string | null | undefined) {
  if (!value) {
    return false;
  }

  const parsed = parseISO(value);

  // Invalid Date is a Date
  if (isNaN(parsed.getTime())) {
    return false;
  }

  return isDate(parsed);
}

export function removeNonNumeric(value: string | null): string {
  if (typeof value !== 'string') {
    return '';
  }

  return value.replace(/\D+/g, '');
}
