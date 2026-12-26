import styles from './UploadList.module.scss';

import {
  type FocusEvent,
  type HTMLProps,
  type ReactNode,
  use,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  IoIosAlert,
  IoIosCheckmarkCircle,
  IoIosClose,
  IoIosDocument,
} from 'react-icons/io';

import { getActiveElement } from './activeElement';
import { Button } from './Button';
import { CircularProgress } from './CircularProgress';
import { sizeText } from './fileSize';
import { formatNumber } from './format/number';
import { ListGroup, ListGroupItem } from './ListGroup';
import { LocaleContext } from './localeContext';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';
import { VisuallyHidden } from './VisuallyHidden';

export type UploadStatus = 'uploading' | 'done' | 'failed';

// React converts keys to strings. Keep 1 and '1' distinct, as in the
// status map and when restoring focus after a removal.
const itemKey = (id: UploadItem['id']) => `${typeof id}:${id}`;

export interface UploadItem {
  /** Your own id. The same file can be chosen twice, so do not use the name. */
  id: string | number;
  name: string;
  /** The chosen file. It gives the size, and the picture of an image. */
  file?: File;
  /** The URL of a picture, for a file that is already on the server. */
  src?: string;
  /** In bytes. Defaults to the size of `file`. */
  size?: number;
  /** Leave it out for a file that is not sent yet, or was there before. */
  status?: UploadStatus;
  /** How much is sent, from 0 to 1. Leave it out when you do not know. */
  progress?: number;
  /** Why it failed. Defaults to "Could not upload the file". */
  error?: string;
}

export interface UploadListProps<
  T extends UploadItem = UploadItem,
> extends Omit<HTMLProps<HTMLDivElement>, 'children'> {
  items: readonly T[];
  /** `grid` is for photos. Defaults to `list`. */
  layout?: 'list' | 'grid';
  /** Shows a remove button on each file. */
  onRemove?(item: T): void;
  /** Shows a "Try again" button on each file with the status `failed`. */
  onRetry?(item: T): void;
}

interface News {
  key: number;
  item: UploadItem;
}

// How long the text for screen readers stays, so it is not found later by
// someone who reads through the page.
const newsTime = 5000;

/** The URL of a picture of the file, or `undefined` when it is no image. */
function usePictureUrl({ src, file }: UploadItem) {
  const [objectUrl, setObjectUrl] = useState<string>();
  const image = !src && file?.type.startsWith('image/') ? file : undefined;

  // Before paint, so the icon does not flash first.
  useSafeLayoutEffect(() => {
    if (!image) {
      return;
    }

    const url = URL.createObjectURL(image);
    setObjectUrl(url);

    return () => URL.revokeObjectURL(url);
  }, [image]);

  return src || (image && objectUrl);
}

/** The picture, or an icon. With `named` it also says the name of the file. */
function Picture({ item, named }: { item: UploadItem; named?: boolean }) {
  const ref = useRef<HTMLImageElement>(null);
  const url = usePictureUrl(item);
  // Not every image can be shown, like a HEIC photo in Chrome.
  const [failedUrl, setFailedUrl] = useState<string>();

  // An image in the server HTML can fail before React listens.
  useSafeLayoutEffect(() => {
    const image = ref.current;
    if (image?.complete && image.naturalWidth === 0) {
      setFailedUrl(url);
    }
  }, [url]);

  if (url && url !== failedUrl) {
    return (
      <img
        ref={ref}
        src={url}
        alt={named ? item.name : ''}
        className={styles.image}
        decoding="async"
        onError={() => setFailedUrl(url)}
      />
    );
  }

  return (
    <>
      {/* The sign for these is in the same place. */}
      {item.status !== 'uploading' && item.status !== 'failed' && (
        <IoIosDocument className={styles.icon} aria-hidden />
      )}
      {named && <span className={styles.tileName}>{item.name}</span>}
    </>
  );
}

// NaN, like from 0 / 0, counts as not known.
const knownProgress = ({ progress }: UploadItem) =>
  progress == null || Number.isNaN(progress)
    ? undefined
    : Math.min(1, Math.max(0, progress));

/** The status as a sign on the picture. The text next to it says the same. */
function StatusBadge({ item }: { item: UploadItem }) {
  const progress = knownProgress(item);

  switch (item.status) {
    case 'uploading':
      return (
        <span className={styles.badge} aria-hidden="true">
          <CircularProgress
            size={24}
            thickness={3}
            color="var(--colors-primary-text)"
            value={progress == null ? undefined : progress * 100}
          />
        </span>
      );
    case 'failed':
      return (
        <span className={cx(styles.badge, styles.failed)} aria-hidden="true">
          <IoIosAlert />
        </span>
      );
    case 'done':
      return (
        <span className={cx(styles.badge, styles.done)} aria-hidden="true">
          <IoIosCheckmarkCircle />
        </span>
      );
    case undefined:
    default:
      return null;
  }
}

function useStatusText() {
  const text = useText();
  const locale = use(LocaleContext);

  return (item: UploadItem) => {
    const progress = knownProgress(item);

    switch (item.status) {
      case 'uploading':
        return progress == null
          ? text('uploadList.uploading')
          : text('uploadList.progress', {
              percent: formatNumber(progress, { locale, style: 'percent' }),
            });
      case 'failed':
        return item.error || text('uploadList.failed');
      case 'done':
        return text('uploadList.done');
      case undefined:
      default:
        return undefined;
    }
  };
}

/** Tells screen readers about files that are uploaded or have failed. */
function StatusNews({ items }: { items: readonly UploadItem[] }) {
  const statusText = useStatusText();
  const lastKey = useRef(0);
  const statuses = useRef<Map<UploadItem['id'], UploadItem['status']>>(null);
  const [news, setNews] = useState<News[]>([]);

  useEffect(() => {
    const before = statuses.current;
    statuses.current = new Map(items.map(({ id, status }) => [id, status]));
    // The files that are there from the start are not news.
    if (!before) {
      return;
    }

    const changed = items.filter(
      ({ id, status }) =>
        status !== before.get(id) &&
        // A new file that is done was there before, like when an edit form
        // has loaded its files.
        (status === 'failed' || (status === 'done' && before.has(id))),
    );

    if (changed.length > 0) {
      const added = changed.map((item) => ({ key: ++lastKey.current, item }));
      setNews((old) => [...old, ...added]);
    }
  }, [items]);

  useEffect(() => {
    if (news.length === 0) {
      return;
    }
    const timer = setTimeout(() => setNews([]), newsTime);
    return () => clearTimeout(timer);
  }, [news]);

  // Each file has its own line. Only new lines are read, so two files that
  // are done right after each other are both heard.
  return (
    <VisuallyHidden aria-live="polite">
      {news.map(({ key, item }) => (
        <div key={key}>
          {item.name}: {statusText(item)}
        </div>
      ))}
    </VisuallyHidden>
  );
}

/**
 * Shows chosen files and how their upload goes. The app sends the files and
 * keeps the list. Render it with no items too, so focus has a place to go
 * when the last file is removed. It takes no space then.
 */
export function UploadList<T extends UploadItem>({
  items,
  layout = 'list',
  onRemove,
  onRetry,
  ref,
  className,
  onFocus,
  onBlur,
  ...props
}: UploadListProps<T>) {
  const text = useText();
  const statusText = useStatusText();
  const locale = use(LocaleContext);
  const rootRef = useRef<HTMLDivElement>(null);
  const forkedRef = useForkedRef(ref, rootRef);
  const listRef = useRef<HTMLUListElement>(null);
  const [focusGroup, setFocusGroup] = useState(false);
  // The file that has focus, and its place.
  const focused = useRef<{ id: T['id']; index: number }>(null);

  const handleFocus = (e: FocusEvent<HTMLDivElement>) => {
    onFocus?.(e);
    const index = Array.from(listRef.current?.children ?? []).findIndex((row) =>
      row.contains(e.target),
    );
    focused.current = index < 0 ? null : { id: items[index].id, index };
  };

  const handleBlur = (e: FocusEvent<HTMLDivElement>) => {
    if (e.target === e.currentTarget) {
      setFocusGroup(false);
    }
    onBlur?.(e);
    // The button keeps focus in the page when the user goes to another window.
    if (e.target.ownerDocument.activeElement !== e.target) {
      focused.current = null;
    }
  };

  // The button with focus goes away when its file is removed or tried again.
  // Then focus goes to the remove button of the same file, or else of the one
  // that took its place. React sends no blur for it.
  useSafeLayoutEffect(() => {
    const last = focused.current;
    if (!last) {
      return;
    }

    const index = items.findIndex(({ id }) => id === last.id);
    if (index >= 0) {
      last.index = index;
    }

    const root = rootRef.current!;
    const { activeElement, body } = root.ownerDocument;
    if (activeElement && activeElement !== body) {
      return;
    }

    focused.current = null;
    const row =
      listRef.current?.children[Math.min(last.index, items.length - 1)];
    const button = row?.querySelector<HTMLElement>('[data-remove]');
    if (button) {
      button.focus();
    } else {
      // Tab goes on from here. Only while it has focus, so a click on a text
      // in the list does not give it focus later.
      setFocusGroup(true);
    }
  });

  // The app may have focused another field while React installed the
  // temporary tabIndex. A failed focus also leaves no blur to clear it.
  useSafeLayoutEffect(() => {
    if (!focusGroup) {
      return;
    }

    const root = rootRef.current!;
    const active = getActiveElement(root);
    if (!active || active === root.ownerDocument.body) {
      root.focus();
    }
    if (getActiveElement(root) !== root) {
      setFocusGroup(false);
    }
  }, [focusGroup]);

  const removeButton = (item: T) =>
    onRemove && (
      <Button
        variant={layout === 'grid' ? 'contained' : 'text'}
        intent="neutral"
        size={layout === 'grid' ? 's' : 'm'}
        className={cx(layout === 'grid' && styles.tileRemove)}
        icon={<IoIosClose />}
        aria-label={text('uploadList.remove', { file: item.name })}
        data-remove=""
        onClick={() => onRemove(item)}
      />
    );

  const retryButton = (item: T) => {
    const label = text('uploadList.tryAgain');

    return (
      onRetry &&
      item.status === 'failed' && (
        <Button
          variant="text"
          className={cx(layout === 'list' && styles.rowRetry)}
          aria-label={`${label}, ${item.name}`}
          onClick={() => onRetry(item)}
        >
          {label}
        </Button>
      )
    );
  };

  const description = (item: T): ReactNode => {
    if (item.status === 'failed') {
      return <span className={styles.error}>{statusText(item)}</span>;
    }
    // Short, so the row keeps its height on a phone while the number changes.
    if (item.status === 'uploading') {
      return statusText(item);
    }

    const size = item.size ?? item.file?.size;
    return (
      [size != null && sizeText(size, locale), statusText(item)]
        .filter(Boolean)
        .join(' · ') || undefined
    );
  };

  const list = (
    <ListGroup ref={listRef}>
      {items.map((item) => (
        <ListGroupItem
          key={itemKey(item.id)}
          start={
            <div className={styles.thumbnail}>
              <Picture item={item} />
              {item.status !== 'done' && <StatusBadge item={item} />}
            </div>
          }
          title={item.name}
          description={description(item)}
          end={removeButton(item)}
        >
          {retryButton(item)}
        </ListGroupItem>
      ))}
    </ListGroup>
  );

  const grid = (
    <ul ref={listRef} className={styles.grid}>
      {items.map((item) => (
        <li key={itemKey(item.id)} className={styles.gridItem}>
          <div className={styles.tile}>
            <Picture item={item} named />
            <StatusBadge item={item} />
            {removeButton(item)}
          </div>
          {item.status === 'failed' ? (
            <>
              <span className={styles.error}>{statusText(item)}</span>
              {retryButton(item)}
            </>
          ) : (
            <VisuallyHidden as="span">{statusText(item)}</VisuallyHidden>
          )}
        </li>
      ))}
    </ul>
  );

  return (
    <div
      role="group"
      aria-label={
        props['aria-labelledby'] ? undefined : text('uploadList.label')
      }
      {...props}
      tabIndex={props.tabIndex ?? (focusGroup ? -1 : undefined)}
      ref={forkedRef}
      className={cx(styles.root, items.length === 0 && styles.empty, className)}
      onFocus={handleFocus}
      onBlur={handleBlur}
    >
      {items.length > 0 && (layout === 'grid' ? grid : list)}
      <StatusNews items={items} />
    </div>
  );
}
