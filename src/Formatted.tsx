import { type ReactNode } from 'react';

import {
  formatCurrency,
  formatDate,
  formatPercentage,
  formatTime,
  type FormatCurrencyOptions,
  type FormatDateOptions,
  type FormatPercentageOptions,
  type FormatTimeOptions,
} from './formatting';
import { withAs } from './utils';

export interface FormattedDateProps {
  value: Date | number | string | null | undefined;
  options?: Omit<FormatDateOptions, 'locale'>;
  locale?: FormatDateOptions['locale'];
  fallback?: ReactNode;
}

export const FormattedDate = withAs<FormattedDateProps, 'span'>(
  function FormattedDate({
    as: Component = 'span',
    value,
    options,
    locale,
    fallback = null,
    ...props
  }) {
    const text = formatDate(value, { locale, ...(options ?? {}) });
    return <Component {...props}>{text || fallback}</Component>;
  },
);

export interface FormattedTimeProps {
  value: Date | number | string | null | undefined;
  options?: Omit<FormatTimeOptions, 'locale'>;
  locale?: FormatTimeOptions['locale'];
  fallback?: ReactNode;
}

export const FormattedTime = withAs<FormattedTimeProps, 'span'>(
  function FormattedTime({
    as: Component = 'span',
    value,
    options,
    locale,
    fallback = null,
    ...props
  }) {
    const text = formatTime(value, { locale, ...(options ?? {}) });
    return <Component {...props}>{text || fallback}</Component>;
  },
);

export interface FormattedCurrencyProps {
  value: number | null | undefined;
  currency: string;
  options?: Omit<FormatCurrencyOptions, 'currency' | 'locale'>;
  locale?: FormatCurrencyOptions['locale'];
  fallback?: ReactNode;
}

export const FormattedCurrency = withAs<FormattedCurrencyProps, 'span'>(
  function FormattedCurrency({
    as: Component = 'span',
    value,
    currency,
    options,
    locale,
    fallback = null,
    ...props
  }) {
    const text = formatCurrency(value, { locale, currency, ...(options ?? {}) });
    return <Component {...props}>{text || fallback}</Component>;
  },
);

export interface FormattedPercentageProps {
  value: number | null | undefined;
  options?: Omit<FormatPercentageOptions, 'locale'>;
  locale?: FormatPercentageOptions['locale'];
  fallback?: ReactNode;
}

export const FormattedPercentage = withAs<FormattedPercentageProps, 'span'>(
  function FormattedPercentage({
    as: Component = 'span',
    value,
    options,
    locale,
    fallback = null,
    ...props
  }) {
    const text = formatPercentage(value, { locale, ...(options ?? {}) });
    return <Component {...props}>{text || fallback}</Component>;
  },
);

