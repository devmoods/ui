import styles from './FileInput.module.scss';

import {
  useRef,
  type HTMLProps,
  type ReactNode,
  useState,
  type DragEventHandler,
  type ChangeEventHandler,
} from 'react';

import { cx } from './utils';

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
      if (rule.endsWith('/*')) {
        return type.startsWith(rule.slice(0, -1));
      }
      return type === rule;
    });
}

export function FileInput({
  onChange,
  name,
  id,
  children,
  className,
  style,
  ...props
}: FileInputProps) {
  const dragCounter = useRef(0);
  const [dragging, setDragging] = useState(false);

  const handleDragOver: DragEventHandler<HTMLElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
  };

  const handleDragEnter: DragEventHandler<HTMLElement> = (e) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (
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
      !props.disabled &&
      (props.multiple || files.length === 1) &&
      Array.from(files).every((file) => isAccepted(file, props.accept));
    if (allowed) {
      onChange?.(files);
    }
  };

  const handleChange: ChangeEventHandler<HTMLInputElement> = (e) => {
    const files = e.currentTarget.files;
    if (files && files.length > 0) {
      onChange?.(files);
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
      onClick={(e) => {
        // Clear the old selection when the file dialog opens, so picking
        // the same file again counts as a change. It is not cleared right
        // after onChange, as some browsers would then empty that FileList.
        e.currentTarget.value = '';
        props.onClick?.(e);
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
