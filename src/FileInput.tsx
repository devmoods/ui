import styles from './FileInput.module.scss';

import {
  useEffect,
  useRef,
  type HTMLProps,
  type ReactNode,
  useState,
  type DragEventHandler,
  type ChangeEventHandler,
} from 'react';

import { cx, useForkedRef } from './utils';

export interface FileInputProps extends Omit<
  HTMLProps<HTMLInputElement>,
  'onChange'
> {
  children?: ReactNode;
  onChange?(files: FileList): void;
}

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

// A new FileList with the same files. Returns null in browsers that can not
// create one. Old Safari has DataTransfer, but throws on `new`.
function copyFiles(files: FileList) {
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

export function FileInput({
  onChange,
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

  // Also disabled by a `<fieldset disabled>` around it, which the props do
  // not show.
  const isDisabled = () =>
    !!props.disabled || !!inputRef.current?.matches(':disabled');

  const handleDragOver: DragEventHandler<HTMLElement> = (e) => {
    // Always prevented, or the browser opens a dropped file itself.
    e.preventDefault();
    e.stopPropagation();
    // A disabled field shows that it takes no drop, and gets none.
    if (isDisabled() && e.dataTransfer) {
      e.dataTransfer.dropEffect = 'none';
    }
  };

  const handleDragEnter: DragEventHandler<HTMLElement> = (e) => {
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
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;

    if (dragCounter.current > 0) {
      return;
    }

    setDragging(false);
  };

  const handleDrop: DragEventHandler<HTMLElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    // Reset on every drop, also when it held no files, like dropped text.
    dragCounter.current = 0;

    const files = e.dataTransfer?.files;
    if (!files || files.length === 0) {
      return;
    }

    // Follow the same rules as the file dialog.
    const allowed =
      !isDisabled() &&
      (props.multiple || files.length === 1) &&
      Array.from(files).every((file) => isAccepted(file, props.accept));
    if (allowed) {
      // Put the dropped files in the input too, so a form submit sends them
      // and a cancelled dialog puts them back. Use a copy, as the input may
      // empty its list later.
      const copy = copyFiles(files);
      if (copy) {
        inputRef.current!.files = copy;
      }
      previousFiles.current = null;
      onChange?.(files);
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
      previousFiles.current = null;
      onChange?.(files);
    } else {
      // Some browsers send a change with no files when the dialog is
      // cancelled.
      restoreFiles(e.currentTarget);
    }
  };

  const input = (
    <input
      id={id}
      type="file"
      name={name}
      onChange={handleChange}
      className="dmk-visually-hidden"
      {...props}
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
    <label
      htmlFor={id}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
      className={cx(styles.dropArea, className)}
      style={style}
      data-dragging={dragging}
      data-disabled={!!props.disabled}
    >
      {input}
      {children}
    </label>
  );
}
