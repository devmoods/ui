import styles from './FileInput.module.scss';
import formStyles from './Form.module.scss';

import {
  use,
  useEffect,
  useId,
  useRef,
  type HTMLProps,
  type ReactNode,
  useState,
  type DragEventHandler,
  type ChangeEventHandler,
} from 'react';

import { Label } from './Form';
import { formatNumber } from './format/number';
import { LocaleContext } from './localeContext';
import { useFormReset } from './useFormReset';
import { useText } from './useText';
import { cx, useForkedRef } from './utils';

export interface FileRejection {
  file: File;
  /**
   * `type`: a dropped file that does not match `accept`. `size`: larger than
   * `maxSize`. `count`: more files than `maxFiles`, or more than one dropped
   * without `multiple`.
   */
  reason: 'type' | 'size' | 'count';
}

export interface FileInputProps extends Omit<
  HTMLProps<HTMLInputElement>,
  'onChange' | 'label'
> {
  /** The content of the drop area. It names the field, after `label`. */
  children?: ReactNode;
  label?: ReactNode;
  hint?: ReactNode;
  error?: ReactNode;
  /** The largest size of one file, in bytes. 20 MB is `20 * 1024 * 1024`. */
  maxSize?: number;
  /**
   * The most files in one choice, for a field with `multiple`. The field
   * does not know the files the app already has, so give it the room that is
   * left.
   */
  maxFiles?: number;
  /** Gets the files that fit. Not called when none do. */
  onChange?(files: FileList): void;
  /**
   * Gets the files that were left out, after `onChange`. The field also
   * tells the user about them.
   */
  onReject?(rejections: FileRejection[]): void;
}

interface Limits {
  accept?: string;
  maxSize?: number;
  maxFiles: number;
}

interface RefusedFiles {
  count: number;
  files: string;
}

/**
 * What the message says for each reason. With the limits at the time, as the
 * app may change them.
 */
interface Refusal extends Record<FileRejection['reason'], RefusedFiles> {
  /** New for each choice, so the same message is read out again. */
  id: number;
  maxSize?: number;
  maxFiles: number;
}

// How many file names a message shows.
const maxNames = 3;

const sizeUnits = ['byte', 'kilobyte', 'megabyte', 'gigabyte'];

// Checks a file against the `accept` attribute, which lists file endings
// like ".pdf" and types like "image/*" or "application/pdf".
function isAccepted(file: File, accept: string | undefined) {
  if (!accept) {
    return true;
  }
  const name = file.name.toLocaleLowerCase();
  const type = file.type.toLocaleLowerCase();
  return accept
    .split(',')
    .map((rule) => rule.trim().toLocaleLowerCase())
    .some((rule) => {
      if (rule.startsWith('.')) {
        return name.endsWith(rule);
      }
      if (rule === '*/*') {
        return true;
      }
      if (rule.endsWith('/*')) {
        return type.startsWith(rule.slice(0, -1));
      }
      return type === rule;
    });
}

function checkFiles(
  files: FileList,
  { accept, maxSize = Infinity, maxFiles }: Limits,
) {
  const kept: File[] = [];
  const rejections: FileRejection[] = [];

  for (const file of Array.from(files)) {
    if (!isAccepted(file, accept)) {
      rejections.push({ file, reason: 'type' });
    } else if (file.size > maxSize) {
      rejections.push({ file, reason: 'size' });
    } else if (kept.length >= maxFiles) {
      rejections.push({ file, reason: 'count' });
    } else {
      kept.push(file);
    }
  }

  return { kept, rejections };
}

/** A size like "20 MB", as the locale writes it. */
function sizeText(bytes: number, locale: string | undefined) {
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < sizeUnits.length - 1) {
    value /= 1024;
    unit++;
  }

  return formatNumber(value, {
    locale,
    style: 'unit',
    unit: sizeUnits[unit],
    maximumFractionDigits: 1,
  });
}

// A new FileList with the same files. Returns null in browsers that can not
// create one. Old Safari has DataTransfer, but throws on `new`.
function copyFiles(files: ArrayLike<File>) {
  try {
    const data = new DataTransfer();

    for (const file of Array.from(files)) {
      data.items.add(file);
    }
    return data.files;
  } catch {
    return null;
  }
}

// Always a list to read from, also where a FileList can not be created.
const toFileList = (files: File[]) =>
  copyFiles(files) ??
  (Object.assign([...files], {
    item: (index: number) => files[index] ?? null,
  }) as unknown as FileList);

/** How many files were refused for a reason, and the names of the first. */
function summarize(
  rejections: FileRejection[],
  reason: FileRejection['reason'],
): RefusedFiles {
  const names = rejections
    .filter((rejection) => rejection.reason === reason)
    .map(({ file }) => file.name);
  const shown = names.slice(0, maxNames).join(', ');

  return {
    count: names.length,
    files: names.length > maxNames ? `${shown} …` : shown,
  };
}

function RefusalMessage({ id, refusal }: { id: string; refusal: Refusal }) {
  const text = useText();
  const locale = use(LocaleContext);
  const { type, size, count, maxSize = 0, maxFiles } = refusal;

  const lines = [
    type.count > 0 && text('fileInput.wrongType', { ...type }),
    size.count > 0 &&
      text('fileInput.tooLarge', { ...size, size: sizeText(maxSize, locale) }),
    count.count > 0 && text('fileInput.tooMany', { ...count, max: maxFiles }),
  ];

  // Only spans, so the field can be in a paragraph.
  return (
    <span id={id} role="alert" className={styles.refusal}>
      {lines.map(
        (line, index) =>
          line && (
            // One place for each reason.
            // oxlint-disable-next-line react/no-array-index-key
            <span key={index} className={formStyles.errorText}>
              {line}
            </span>
          ),
      )}
    </span>
  );
}

export function FileInput({
  onChange,
  onReject,
  onDragEnter,
  onDragLeave,
  onDragOver,
  onDrop,
  label,
  hint,
  error,
  maxSize,
  maxFiles,
  name,
  id,
  children,
  className,
  style,
  ref,
  ...props
}: FileInputProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const forkedRef = useForkedRef(ref, inputRef);
  // The files chosen before the dialog was opened, to put back if the user
  // cancels it.
  const previousFiles = useRef<FileList | null>(null);
  const dragCounter = useRef(0);
  const [dragging, setDragging] = useState(false);
  const [refusal, setRefusal] = useState<Refusal | null>(null);
  const reactId = useId();
  const inputId = id || reactId;

  useFormReset(inputRef, () => {
    previousFiles.current = null;
    setRefusal(null);
  });

  // Also disabled by a `<fieldset disabled>` around it, which the props do
  // not show.
  const isDisabled = () =>
    !!props.disabled || !!inputRef.current?.matches(':disabled');

  const handleDragOver: DragEventHandler<HTMLElement> = (e) => {
    onDragOver?.(e as unknown as React.DragEvent<HTMLInputElement>);
    // Always prevented, or the browser opens a dropped file itself.
    e.preventDefault();
    e.stopPropagation();
    // A disabled field shows that it takes no drop, and gets none.
    if (isDisabled() && e.dataTransfer) {
      e.dataTransfer.dropEffect = 'none';
    }
  };

  const handleDragEnter: DragEventHandler<HTMLElement> = (e) => {
    onDragEnter?.(e as unknown as React.DragEvent<HTMLInputElement>);
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    // A disabled field takes no files, so it must not look like it does.
    if (
      !isDisabled() &&
      e.dataTransfer &&
      e.dataTransfer.items &&
      e.dataTransfer.items.length > 0
    ) {
      setDragging(true);
    }
  };

  const handleDragLeave: DragEventHandler<HTMLElement> = (e) => {
    onDragLeave?.(e as unknown as React.DragEvent<HTMLInputElement>);
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current = Math.max(0, dragCounter.current - 1);

    if (dragCounter.current > 0) {
      return;
    }

    setDragging(false);
  };

  const handleDrop: DragEventHandler<HTMLElement> = (e) => {
    onDrop?.(e as unknown as React.DragEvent<HTMLInputElement>);
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    // Reset on every drop, also when it held no files, like dropped text.
    dragCounter.current = 0;

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) {
      return;
    }

    if (!isDisabled()) {
      takeFiles(files, true);
    }
  };

  // Put back the files from before the dialog was opened, if it was closed
  // without picking any.
  const restoreFiles = (input: HTMLInputElement) => {
    const previous = previousFiles.current;
    previousFiles.current = null;
    if (previous && previous.length > 0 && !input.files?.length) {
      input.files = previous;
    }
  };

  // Takes the files that fit, and tells about the others.
  const takeFiles = (files: FileList, dropped: boolean) => {
    const input = inputRef.current!;
    // Whole files only, and the app can have more than its limit already.
    // NaN, like from a limit that is not loaded yet, counts as no limit.
    const limit =
      maxFiles == null || Number.isNaN(maxFiles)
        ? Infinity
        : Math.max(0, Math.floor(maxFiles));
    // The dialog knows how many files to give: many without `multiple` when
    // it picks a folder (`webkitdirectory`).
    const room = dropped && !props.multiple ? Math.min(1, limit) : limit;
    const { kept, rejections } = checkFiles(files, {
      // The file dialog has its own check of `accept`. It can know that a
      // file fits when the name and type do not show it, like a .jpeg for
      // ".jpg", so do not refuse what it let through.
      accept: dropped ? props.accept : undefined,
      maxSize,
      maxFiles: room,
    });
    const refused = rejections.length > 0;

    // The input must hold only the files that fit, so a form submit sends
    // those. Dropped files are not in it yet. Give it a list of its own, as
    // it may empty that later.
    if (kept.length > 0) {
      previousFiles.current = null;
      if (dropped || refused) {
        const copy = copyFiles(kept);
        if (copy) {
          input.files = copy;
        } else {
          // Better no files than a refused one, or the ones from before.
          input.value = '';
        }
      }
    } else if (!dropped) {
      input.value = '';
      restoreFiles(input);
    }

    // Made before the app gets the list, as it may change it.
    const message = refused && {
      maxSize,
      maxFiles: room,
      type: summarize(rejections, 'type'),
      size: summarize(rejections, 'size'),
      count: summarize(rejections, 'count'),
    };
    setRefusal((old) =>
      message ? { ...message, id: (old?.id ?? 0) + 1 } : null,
    );

    if (kept.length > 0) {
      onChange?.(refused ? toFileList(kept) : files);
    }
    if (refused) {
      onReject?.(rejections);
    }
  };

  // React does not pass on the cancel event of an input, so listen to it
  // here.
  useEffect(() => {
    const input = inputRef.current!;
    const handleCancel = () => restoreFiles(input);
    input.addEventListener('cancel', handleCancel);
    return () => input.removeEventListener('cancel', handleCancel);
  }, []);

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      takeFiles(files, false);
    } else {
      // Some browsers send a change with no files when the dialog is
      // cancelled.
      restoreFiles(e.currentTarget);
    }
  };

  // Refused files do not make the field invalid: the files it holds are fine.
  const invalid = error ? true : (props['aria-invalid'] ?? false);

  const input = (
    <input
      id={inputId}
      type="file"
      name={name}
      onChange={handleChange}
      className="dmk-visually-hidden"
      {...props}
      aria-describedby={cx(
        props['aria-describedby'],
        !!hint && `${inputId}_hint`,
        !!error && `${inputId}_error`,
        !!refusal && `${inputId}_refusal`,
      )}
      aria-invalid={invalid}
      ref={forkedRef}
      onClick={(e) => {
        props.onClick?.(e);
        if (e.defaultPrevented) {
          return;
        }
        // Clear the old selection when the file dialog opens, so picking
        // the same file again counts as a change. Clearing empties the
        // FileList in place in some browsers, and the app may still hold it
        // from onChange. So give the input a copy to clear, and keep the
        // first list, to put back if the dialog is cancelled.
        const target = e.currentTarget;
        const files = target.files;
        const copy = files?.length ? copyFiles(files) : null;
        if (copy) {
          target.files = copy;
          previousFiles.current = files;
        }
        target.value = '';
      }}
    />
  );

  return (
    // A span, so a field can be in a paragraph. The browser closes the
    // paragraph before a div or p, which breaks hydration.
    <span className={cx(styles.root, !label && !hint && styles.bare)}>
      {label && <Label htmlFor={inputId}>{label}</Label>}
      {hint && (
        <span
          id={`${inputId}_hint`}
          className={cx(formStyles.helperText, styles.message)}
        >
          {hint}
        </span>
      )}

      <label
        htmlFor={inputId}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        className={cx(styles.dropArea, className)}
        style={style}
        data-dragging={dragging}
        data-disabled={!!props.disabled}
        data-error={invalid === true || invalid === 'true'}
      >
        {input}
        {children}
      </label>

      {error && (
        <span
          id={`${inputId}_error`}
          role="alert"
          className={cx(
            formStyles.errorText,
            formStyles.textErrorMessage,
            styles.message,
          )}
        >
          {error}
        </span>
      )}
      {refusal && (
        <RefusalMessage
          key={refusal.id}
          id={`${inputId}_refusal`}
          refusal={refusal}
        />
      )}
    </span>
  );
}
