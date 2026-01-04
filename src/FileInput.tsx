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

    if (
      e.dataTransfer &&
      e.dataTransfer.files &&
      e.dataTransfer.files.length > 0
    ) {
      onChange?.(e.dataTransfer.files);
      dragCounter.current = 0;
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
    >
      {input}
      {children}
    </label>
  );
}
