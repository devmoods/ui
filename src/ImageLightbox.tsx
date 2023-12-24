// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type KeyboardEventHandler } from 'react';
import { IoIosClose } from 'react-icons/io/index.js';

import { Image } from './Image';
import styles from './ImageLightbox.module.scss';

export interface ImageLightboxProps {
  open: boolean;
  onClose(): void;

  images: string[];
  currentImage: number;
  onImageChange: (index: number) => void;
}

export function ImageLightbox({
  open,
  onClose,
  images,
  currentImage,
  onImageChange,
}: ImageLightboxProps) {
  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft') {
      onImageChange((currentImage + images.length - 1) % images.length);
    } else if (e.key === 'ArrowRight') {
      onImageChange((currentImage + 1) % images.length);
    } else if (e.key === 'Escape') {
      onClose();
    }
  };

  const src = images[currentImage];
  return (
    <Ariakit.Dialog
      open={open}
      onClose={onClose}
      backdrop={<div className={styles.backdrop} />}
      modal
      className={styles.container}
      onKeyDown={handleKeyDown}
    >
      <Ariakit.DialogDismiss className={styles.closeButton}>
        <IoIosClose />
      </Ariakit.DialogDismiss>
      <Image src={src} fit="contain" draggable={false} />
    </Ariakit.Dialog>
  );
}
