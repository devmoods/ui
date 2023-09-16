import { Dialog } from '@headlessui/react';
import * as React from 'react';

import { Image } from './Image';
import styles from './ImageLightbox.module.scss';

export interface ImageLightboxProps {
  open: boolean;
  onClose(): void;

  mainSrc: string;
  prevSrc?: string;
  nextSrc?: string;

  onPrev(): void;
  onNext(): void;
}

export function ImageLightbox({
  open,
  onClose,
  mainSrc,
  onPrev,
  onNext,
}: ImageLightboxProps) {
  const handleKeyDown = (e: any) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft') {
      onPrev();
    } else if (e.key === 'ArrowRight') {
      onNext();
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const ref = React.useRef<HTMLDivElement>(null);

  return (
    <Dialog
      open={open}
      onClose={onClose}
      className={styles.overlay}
      initialFocus={ref}
    >
      {/* eslint-disable-next-line */}
      <div onKeyDown={handleKeyDown} tabIndex={-1} ref={ref}>
        {' '}
        <Image src={mainSrc} fit="contain" draggable={false} />
      </div>
    </Dialog>
  );
}
