import * as Ariakit from '@ariakit/react';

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

  return (
    <Ariakit.Dialog
      open={open}
      onClose={onClose}
      backdrop={<div className={styles.backdrop} />}
      modal
      className={styles.container}
      onKeyDown={handleKeyDown}
    >
      <Image src={mainSrc} fit="contain" draggable={false} />
    </Ariakit.Dialog>
  );
}
