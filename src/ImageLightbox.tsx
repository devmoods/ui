import styles from './ImageLightbox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import { type KeyboardEventHandler, type MouseEventHandler } from 'react';
import { IoIosClose } from 'react-icons/io';

import { Image } from './Image';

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

  const handleClick: MouseEventHandler<HTMLDivElement> = (event) => {
    if (event.target === event.currentTarget) {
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
      onClick={handleClick}
      onKeyDown={handleKeyDown}
    >
      <Ariakit.DialogDismiss className={styles.closeButton}>
        <IoIosClose />
      </Ariakit.DialogDismiss>
      <Image
        className={styles.image}
        src={src}
        fit="contain"
        draggable={false}
      />
    </Ariakit.Dialog>
  );
}
