import styles from './ImageLightbox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type KeyboardEventHandler,
  type MouseEventHandler,
  type PointerEvent,
  type ReactNode,
  useRef,
} from 'react';
import { IoIosArrowBack, IoIosArrowForward, IoIosClose } from 'react-icons/io';

import { Image } from './Image';
import { useText } from './useText';

// How far the finger must move before we decide on the swipe direction.
const START_DISTANCE = 10;
// A swipe this long, or a flick this fast, changes or closes the image.
const CHANGE_DISTANCE = 60;
const CLOSE_DISTANCE = 100;
const FLICK_VELOCITY = 0.5; // px per ms
const MIN_FLICK_DISTANCE = 20;

export interface ImageLightboxImage {
  src: string;
  /** What the image shows. Without it, the alt text is "Image 2 of 5". */
  alt?: string;
  /** Text shown under the image. */
  caption?: ReactNode;
}

export interface ImageLightboxProps {
  open: boolean;
  onClose(): void;

  /** The image URLs, or objects with alt text and a caption. */
  images: (string | ImageLightboxImage)[];
  currentImage: number;
  onImageChange: (index: number) => void;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  axis: 'x' | 'y' | null;
}

export function ImageLightbox({
  open,
  onClose,
  images,
  currentImage,
  onImageChange,
}: ImageLightboxProps) {
  const t = useText();
  const hasMany = images.length > 1;
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const gesture = useRef<Gesture | null>(null);
  const wasDragged = useRef(false);

  const go = (delta: number) => {
    onImageChange((currentImage + delta + images.length) % images.length);
  };

  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (e) => {
    e.stopPropagation();
    if (e.key === 'ArrowLeft') {
      go(-1);
    } else if (e.key === 'ArrowRight') {
      go(1);
    }
  };

  const handleClick: MouseEventHandler<HTMLDivElement> = (event) => {
    // The click that ends a swipe should not close the lightbox.
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }
    if (
      event.target === event.currentTarget ||
      event.target === stageRef.current
    ) {
      onClose();
    }
  };

  // Moves the image with inline styles while dragging, so it does not
  // re-render. Swiping down also fades the backdrop.
  const setDrag = (dx: number, dy: number) => {
    const stage = stageRef.current?.style;
    stage?.setProperty('transition', 'none');
    stage?.setProperty('transform', `translate(${dx}px, ${dy}px)`);
    backdropRef.current?.style.setProperty(
      'opacity',
      `${1 - Math.min(1, Math.abs(dy) / 300)}`,
    );
  };

  const resetDrag = () => {
    stageRef.current?.style.removeProperty('transition');
    stageRef.current?.style.removeProperty('transform');
    backdropRef.current?.style.removeProperty('opacity');
  };

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    // Leave the buttons alone, so taps on them work as normal.
    if (!e.isPrimary || (e.target as HTMLElement).closest('button')) {
      return;
    }
    wasDragged.current = false;
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axis: null,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;

    if (current.axis == null) {
      if (Math.abs(dx) < START_DISTANCE && Math.abs(dy) < START_DISTANCE) {
        return;
      }
      current.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
      // With one image there is nothing to swipe to.
      if (current.axis === 'x' && !hasMany) {
        gesture.current = null;
        return;
      }
      wasDragged.current = true;
      e.currentTarget.setPointerCapture?.(e.pointerId);
    }

    if (current.axis === 'x') {
      setDrag(dx, 0);
    } else {
      setDrag(0, dy);
    }
  };

  const onPointerUp = (e: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }
    gesture.current = null;
    if (current.axis == null) {
      return;
    }

    resetDrag();

    const duration = Math.max(1, performance.now() - current.startTime);
    const distance =
      current.axis === 'x'
        ? e.clientX - current.startX
        : e.clientY - current.startY;
    const isFlick =
      Math.abs(distance) >= MIN_FLICK_DISTANCE &&
      Math.abs(distance) / duration >= FLICK_VELOCITY;

    if (current.axis === 'x') {
      if (Math.abs(distance) >= CHANGE_DISTANCE || isFlick) {
        go(distance < 0 ? 1 : -1);
      }
    } else if (Math.abs(distance) >= CLOSE_DISTANCE || isFlick) {
      onClose();
    }
  };

  const onPointerCancel = () => {
    gesture.current = null;
    resetDrag();
  };

  const image = images[currentImage];
  const { src, alt, caption }: ImageLightboxImage =
    typeof image === 'string' ? { src: image } : image;
  return (
    <Ariakit.Dialog
      open={open}
      onClose={onClose}
      backdrop={<div ref={backdropRef} className={styles.backdrop} />}
      modal
      className={styles.container}
      onClick={handleClick}
      onKeyDown={handleKeyDown}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerCancel}
    >
      <div ref={stageRef} className={styles.stage}>
        <Image
          className={styles.image}
          src={src}
          alt={
            alt ??
            t('imageLightbox.image', {
              number: currentImage + 1,
              total: images.length,
            })
          }
          fit="contain"
          draggable={false}
        />
        {caption != null && <div className={styles.caption}>{caption}</div>}
      </div>

      {hasMany && (
        <>
          <div className={styles.counter} aria-hidden="true">
            {currentImage + 1} / {images.length}
          </div>
          <button
            type="button"
            className={styles.previousButton}
            aria-label={t('imageLightbox.previous')}
            onClick={() => go(-1)}
          >
            <IoIosArrowBack aria-hidden="true" />
          </button>
          <button
            type="button"
            className={styles.nextButton}
            aria-label={t('imageLightbox.next')}
            onClick={() => go(1)}
          >
            <IoIosArrowForward aria-hidden="true" />
          </button>
        </>
      )}

      <Ariakit.DialogDismiss
        className={styles.closeButton}
        aria-label={t('close')}
      >
        <IoIosClose aria-hidden="true" />
      </Ariakit.DialogDismiss>
    </Ariakit.Dialog>
  );
}
