import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { IoIosArrowBack, IoIosArrowForward } from 'react-icons/io';

import { Counter } from '../Counter';
import { DropdownMenu } from '../DropdownMenu';
import { Stack } from '../Layout';
import { useLocale } from '../LocaleProvider';
import { numberText } from '../numberText';
import { Select, type SelectProps } from '../Select';
import { useSafeLayoutEffect } from '../useSafeLayoutEffect';
import { RichText, useText } from '../useText';

export type UsePaginationControls = ReturnType<typeof usePaginationControls>;

export interface UsePaginationControlsOptions {
  /** The current page, from 1, when you hold the state yourself. */
  page?: number;
  /** Runs with the new page when the user changes it. */
  onPageChange?: (page: number) => void;
  /** Rows per page, when you hold the state yourself. */
  limit?: number;
  /** Runs with the new limit when the user changes it. */
  onLimitChange?: (limit: number) => void;
  /** Rows per page to start with, when the hook holds the state. */
  defaultLimit?: number;
  /**
   * Go back to page 1 when one of these values changes, like the search
   * text or a filter: `[query, category]`. Values are compared with
   * `Object.is`, like the dependencies of `useEffect`, so an object made
   * during render counts as a change on every render. `undefined` turns
   * it off. Turned on again, the values are compared with the ones from
   * before it was off: the page stays when they are the same, or when
   * there were none.
   */
  resetPageOn?: readonly unknown[];
}

/**
 * A page or a limit as a whole number from 1. A value from the URL can be
 * `0`, negative, a fraction, `NaN` or `Infinity`. Without this, `paginate`
 * and the text in `PaginationControls` would not agree on the rows.
 */
const atLeastOne = (value: number) =>
  Number.isFinite(value) ? Math.max(1, Math.floor(value)) : 1;

const pageCount = (total: number, limit: number) =>
  Math.max(1, Math.ceil(total / Math.max(1, limit)));

const sameValues = (
  a: readonly unknown[] | undefined,
  b: readonly unknown[] | undefined,
) =>
  a === b ||
  (a != null &&
    b != null &&
    a.length === b.length &&
    a.every((value, i) => Object.is(value, b[i])));

/**
 * State for `PaginationControls`. `total` is the number of rows on all
 * pages, or `null` while it is not known, for example while the server
 * loads the next page. `NaN` and `Infinity` also count as not known, and a
 * negative total as 0. Pass `page` and `limit` to hold the state yourself.
 */
export function usePaginationControls(
  totalArg: number | null,
  options: UsePaginationControlsOptions = {},
) {
  const [ownLimit, setOwnLimit] = useState(options.defaultLimit ?? 10);
  // The hook's own page, and the `resetPageOn` values it was picked with.
  const [own, setOwn] = useState<{
    page: number;
    resetOn: readonly unknown[] | undefined;
  }>(() => ({ page: 1, resetOn: options.resetPageOn }));
  const limit = atLeastOne(options.limit ?? ownLimit);
  const isPageControlled = options.page !== undefined;
  const isLimitControlled = options.limit !== undefined;

  // New `resetPageOn` values move the hook's own page to 1 in this render,
  // so the rows of the old page never show. State is set only when the page
  // moves, so values that are new on every render can not loop. An app that
  // holds the page is told after render, by the effect for `resetPageOn`
  // further down. `undefined` turns it off, and the values from before stay
  // to compare with when it is turned on again.
  const { resetPageOn } = options;
  let currentOwnPage = own.page;
  if (!isPageControlled && resetPageOn !== undefined && own.page !== 1) {
    if (own.resetOn === undefined) {
      setOwn({ page: own.page, resetOn: resetPageOn });
    } else if (!sameValues(resetPageOn, own.resetOn)) {
      currentOwnPage = 1;
      setOwn({ page: 1, resetOn: resetPageOn });
    }
  }
  // The values the user sees, for the page they pick next.
  const latestResetPageOn = useRef(resetPageOn);
  useSafeLayoutEffect(() => {
    if (resetPageOn !== undefined) {
      latestResetPageOn.current = resetPageOn;
    }
  });

  // A total that is not a finite number, like `NaN` from a missing header,
  // counts as not known. Comparing `NaN` with itself would also set state
  // on every render.
  const knownTotal =
    typeof totalArg === 'number' && Number.isFinite(totalArg)
      ? Math.max(0, totalArg)
      : null;

  // While the total is not known, show the last one.
  const [lastTotal, setLastTotal] = useState(knownTotal ?? 0);
  if (knownTotal != null && knownTotal !== lastTotal) {
    setLastTotal(knownTotal);
  }
  const isTotalKnown = knownTotal != null;
  const total = knownTotal ?? lastTotal;
  const maxPage = pageCount(total, limit);

  let page: number;
  if (isPageControlled) {
    // The app owns the page. Do not move it, as the total can be out of date
    // while the next page loads.
    page = atLeastOne(options.page!);
  } else if (!isTotalKnown) {
    // Keep the page the user picked until the total is known.
    page = Math.max(1, currentOwnPage);
  } else {
    // When there are fewer items, for example after filtering, stay within
    // the pages that exist instead of showing an empty page.
    page = Math.min(Math.max(1, currentOwnPage), maxPage);
    if (page !== currentOwnPage) {
      setOwn({ page, resetOn: own.resetOn });
    }
  }

  const { onPageChange: onPageChangeProp, onLimitChange: onLimitChangeProp } =
    options;

  // The last page `onPageChange` got. When the hook moves its own page to
  // one that exists, it tells the app after render, so an app that loads
  // pages from `onPageChange` loads the page the controls show. It checks
  // on every render: a page the user picked can move back before it shows,
  // so the page on screen stays the same while the app was told another.
  const reportedPage = useRef(page);
  useEffect(() => {
    if (!isPageControlled && page !== reportedPage.current) {
      reportedPage.current = page;
      onPageChangeProp?.(page);
    }
  });

  // The app holds the page: ask it to go back to page 1.
  const reportedResetPageOn = useRef(resetPageOn);
  useEffect(() => {
    if (resetPageOn === undefined) {
      return;
    }
    const last = reportedResetPageOn.current;
    reportedResetPageOn.current = resetPageOn;
    if (
      isPageControlled &&
      page !== 1 &&
      last !== undefined &&
      !sameValues(resetPageOn, last)
    ) {
      reportedPage.current = 1;
      onPageChangeProp?.(1);
    }
  });

  const onPageChange = useCallback(
    (nextPage: number) => {
      if (!isPageControlled) {
        setOwn({ page: nextPage, resetOn: latestResetPageOn.current });
      }
      reportedPage.current = nextPage;
      onPageChangeProp?.(nextPage);
    },
    [isPageControlled, onPageChangeProp],
  );

  const onLimitChange = useCallback(
    (nextLimit: number) => {
      if (!isLimitControlled) {
        setOwnLimit(nextLimit);
      }
      onLimitChangeProp?.(nextLimit);
      // Fewer pages with a bigger limit: stay on a page that exists.
      const nextMaxPage = pageCount(total, nextLimit);
      if (isTotalKnown && page > nextMaxPage) {
        onPageChange(nextMaxPage);
      }
    },
    [
      isLimitControlled,
      onLimitChangeProp,
      isTotalKnown,
      total,
      page,
      onPageChange,
    ],
  );

  const props = useMemo(
    () => ({
      limit,
      onLimitChange,
      page,
      onPageChange,
      total,
    }),
    [limit, page, onLimitChange, onPageChange, total],
  );

  const paginate = useCallback(
    <T,>(items: T[]) => items.slice((page - 1) * limit, page * limit),
    [limit, page],
  );

  return { props, paginate };
}

export interface PaginationControlsProps {
  limit: number;
  onLimitChange: (limit: number) => void;
  page: number;
  onPageChange: (page: number) => void;
  total: number;
  limits?: number[];
}

const defaultLimits = [10, 20, 50, 100];

export function PaginationControls({
  limit,
  onLimitChange,
  page,
  onPageChange,
  total,
  limits = defaultLimits,
}: PaginationControlsProps) {
  const t = useText();
  const locale = useLocale();
  page = atLeastOne(page);
  limit = atLeastOne(limit);
  const maxPage = pageCount(total, limit);
  const offset = limit * (page - 1);
  // A page with no rows, like page 3 of 15 rows, or any page of 0 rows,
  // shows "0 to 0 of 15".
  const isEmptyPage = offset >= total;
  const from = isEmptyPage ? 0 : offset + 1;
  const to = isEmptyPage ? 0 : Math.min(offset + limit, total);
  // Text that is not a page, like an empty field, `1.5` or a page after the
  // last one, keeps the page, so the user can fix it. On blur the Counter
  // moves a number outside the pages to the nearest page, and the field
  // shows the page again.
  const [draft, setDraft] = useState<string | number | null>(null);

  return (
    <Stack horizontal wrap alignItems="center">
      <Counter
        aria-label={t('pagination.page')}
        value={draft ?? page}
        onChange={(e) => {
          const value = e.currentTarget.value;
          if (
            typeof value === 'number' &&
            Number.isInteger(value) &&
            value >= 1 &&
            value <= maxPage
          ) {
            setDraft(null);
            onPageChange(value);
          } else {
            setDraft(value);
          }
        }}
        onBlur={() => setDraft(null)}
        min={1}
        max={maxPage}
        decreaseIcon={<IoIosArrowBack />}
        increaseIcon={<IoIosArrowForward />}
        // Small, like the text button next to it.
        compact
      />
      <span style={{ whiteSpace: 'nowrap' }}>
        <RichText
          id="pagination.range"
          values={{
            from: (
              <span className="dmk-text-semibold">
                {numberText(from, locale)}
              </span>
            ),
            to: (
              <span className="dmk-text-semibold">
                {numberText(to, locale)}
              </span>
            ),
            total: (
              <span className="dmk-text-semibold">
                {numberText(total, locale)}
              </span>
            ),
          }}
        />
      </span>

      <div className="dmk-margin-left-auto">
        <DropdownMenu
          label={t('pagination.perPage', { count: limit })}
          items={limits.map((value) => ({
            label: t('pagination.perPage', { count: value }),
            action: () => onLimitChange(value),
            selected: value === limit,
            type: 'radio' as const,
          }))}
          // As tall as the page field next to it, and 44px for a finger.
          buttonProps={{ variant: 'text', size: 'm' }}
        />
      </div>
    </Stack>
  );
}

export interface PaginationControlsRowLimitSelectProps extends Omit<
  SelectProps,
  'onChange' | 'options' | 'value'
> {
  value: number | null;
  onChange: (value: number) => void;
  options: number[];
}

export function PaginationControlsRowLimitSelect({
  value,
  onChange,
  options,
  ...props
}: PaginationControlsRowLimitSelectProps) {
  const t = useText();
  const named = props.label || props['aria-labelledby'];
  return (
    <Select
      aria-label={named ? undefined : t('pagination.rowLimit')}
      {...props}
      value={typeof value === 'number' ? value.toString() : value}
      onChange={(e) => onChange(+e.target.value)}
    >
      {options.map((rows) => (
        <option key={rows} value={`${rows}`}>
          {t('pagination.rows', { count: rows })}
        </option>
      ))}
    </Select>
  );
}
