import styles from './ImageLightbox.module.scss';

// eslint-disable-next-line no-restricted-imports
import * as Ariakit from '@ariakit/react';
import {
  type FocusEvent,
  type KeyboardEventHandler,
  type MouseEventHandler,
  type PointerEvent,
  type ReactNode,
  use,
  useCallback,
  useEffect,
  useRef,
} from 'react';
import { IoIosArrowBack, IoIosArrowForward, IoIosClose } from 'react-icons/io';

import { Image } from './Image';
import { ThemeScopeContext } from './themeScopeContext';
import { getToastRegions } from './toastRegion';
import { usePopupEscape, usePortalPlace } from './usePortalRoot';
import { useSafeLayoutEffect } from './useSafeLayoutEffect';
import { useText } from './useText';
import { cx } from './utils';

// How far the finger must move before we decide on the swipe direction.
const START_DISTANCE = 10;
// A swipe this long, or a flick this fast, changes or closes the image.
const CHANGE_DISTANCE = 60;
const CLOSE_DISTANCE = 100;
const FLICK_VELOCITY = 0.5; // px per ms
const MIN_FLICK_DISTANCE = 20;
// While pulling to close, the image shrinks and the backdrop fades. They
// reach the end values at this distance.
const PULL_DISTANCE = 300;
const PULL_SCALE = 0.25;
const PULL_FADE = 0.7;
// How long the image takes to fly out after a pull. Matches the CSS.
const DISMISS_DURATION = 200;
// How long to wait after onClose before the image comes back, when the
// lightbox is still open. Long enough for a parent that closes it after a
// route change.
const RESTORE_DELAY = 500;
// The space between the image and the ones next to it. Matches the CSS.
const SLIDE_GAP = 16;
// How long the new image takes to slide into place after a swipe.
const SLIDE_DURATION = 300;
// A finger that stopped this long before it let go counts as still.
const STILL_TIME = 100;

export interface ImageLightboxImage {
  src: string;
  /** What the image shows. Without it, the alt text is "Image 2 of 5". */
  alt?: string;
  /** Text shown under the image. */
  caption?: ReactNode;
  /** A small version of the image for the thumbnail strip. Uses `src` if not set. */
  thumbnail?: string;
}

export interface ImageLightboxProps {
  open: boolean;
  onClose(): void;

  /** The image URLs, or objects with alt text and a caption. */
  images: (string | ImageLightboxImage)[];
  currentImage: number;
  onImageChange: (index: number) => void;
  /** Show a strip of thumbnails at the bottom when there are many images. */
  thumbnails?: boolean;
}

interface Gesture {
  pointerId: number;
  startX: number;
  startY: number;
  startTime: number;
  axis: 'x' | 'y' | null;
  // The latest sideways speed of the finger, in px per ms.
  lastX: number;
  lastTime: number;
  velocityX: number;
}

function toImage(image: string | ImageLightboxImage): ImageLightboxImage {
  return typeof image === 'string' ? { src: image } : image;
}

function isEditable(element: HTMLElement) {
  return (
    element.isContentEditable ||
    element.closest('input, textarea, select, [contenteditable]') != null
  );
}

function prefersReducedMotion() {
  return window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

export function ImageLightbox({
  open: openProp,
  onClose,
  images,
  currentImage,
  onImageChange,
  thumbnails = true,
}: ImageLightboxProps) {
  const t = useText();
  const hasMany = images.length > 1;
  // Apps often mount a closed lightbox before the photos have loaded. With
  // no images it stays closed, and it closes if they are all removed.
  const hasImages = images.length > 0;
  const open = openProp && hasImages;
  // The images can change under an open lightbox, for example when the
  // open photo is deleted. Then show the nearest one, rather than crash.
  const shownIndex = Math.max(
    0,
    Math.min(Math.floor(currentImage) || 0, images.length - 1),
  );
  // Inside a native <dialog> or [popover] the lightbox goes into it, so it
  // is not behind it. It keeps the language and the ThemeScope there.
  const place = usePortalPlace();
  const themeScope = use(ThemeScopeContext);
  // Escape that closes the lightbox does not also close a <dialog> around it.
  const escape = usePopupEscape();
  const dialog = Ariakit.useDialogStore({
    open,
    // Only Escape, a click outside and the close button change it, as
    // nothing in the lightbox opens it.
    setOpen: (value) => {
      escape.onOpenChange(value);
      onClose();
    },
  });
  // The dialog stays on screen for a moment after it closes. Keep the
  // thumbnails until then, or the image moves down as it fades out. Not
  // before it opens, so a closed lightbox does not render every thumbnail.
  const isMounted = Ariakit.useStoreState(dialog, 'mounted');
  const showThumbnails = isMounted && thumbnails && hasMany;
  const containerRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const backdropRef = useRef<HTMLDivElement>(null);
  const stripRef = useRef<HTMLDivElement | null>(null);
  const gesture = useRef<Gesture | null>(null);
  const wasDragged = useRef(false);
  const dismissTimeout = useRef<ReturnType<typeof setTimeout>>(undefined);
  // Where the new image was on screen when a swipe changed to it.
  const slideFrom = useRef<{
    index: number;
    offset: number;
    velocity: number;
  } | null>(null);

  const imageAlt = (image: ImageLightboxImage, index: number) =>
    image.alt ??
    t('imageLightbox.image', { number: index + 1, total: images.length });

  const indexFrom = (delta: number) =>
    (shownIndex + delta + images.length) % images.length;

  // Buttons, keys and thumbnails change the image without a slide.
  const changeImage = (index: number) => {
    slideFrom.current = null;
    onImageChange(index);
  };

  const handleKeyDown: KeyboardEventHandler<HTMLDivElement> = (e) => {
    e.stopPropagation();
    // Leave keys to fields in a caption, and to content that handled them.
    if (
      e.defaultPrevented ||
      isEditable(e.target as HTMLElement) ||
      // Alt+Left and the like are browser shortcuts, such as Back.
      e.altKey ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      isDismissing()
    ) {
      return;
    }
    const index = {
      ArrowLeft: indexFrom(-1),
      ArrowRight: indexFrom(1),
      Home: 0,
      End: images.length - 1,
    }[e.key];
    if (index != null) {
      // Stops the browser from also scrolling the thumbnail strip.
      e.preventDefault();
      changeImage(index);
    }
  };

  // While the image flies out, the hidden buttons must not work, and
  // nothing may ask to close a second time.
  const isDismissing = () =>
    !!containerRef.current?.hasAttribute('data-dismissing');
  const blockWhileDismissing: MouseEventHandler<HTMLDivElement> = (event) => {
    if (isDismissing()) {
      event.preventDefault();
      event.stopPropagation();
    }
  };

  const handleClick: MouseEventHandler<HTMLDivElement> = (event) => {
    // The click that ends a swipe should not close the lightbox.
    if (wasDragged.current) {
      wasDragged.current = false;
      return;
    }
    const target = event.target as HTMLElement;
    if (
      target === event.currentTarget ||
      target === trackRef.current ||
      target === stageRef.current
    ) {
      onClose();
    }
  };

  // Keeps the current thumbnail in the middle of the strip. It scrolls
  // smoothly when the image changes, and jumps there when the strip gets a
  // size, for example when the lightbox opens.
  const centerThumbnail = (smooth: boolean) => {
    const strip = stripRef.current;
    const thumbnail = strip?.children[shownIndex] as HTMLElement | undefined;
    if (strip == null || thumbnail == null) {
      return;
    }
    strip.scrollTo?.({
      left:
        thumbnail.offsetLeft +
        thumbnail.offsetWidth / 2 -
        strip.clientWidth / 2,
      behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant',
    });
    // Arrow keys on a thumbnail move focus along with the image.
    if (strip.contains(document.activeElement)) {
      thumbnail.focus({ preventScroll: true });
    }
  };
  const centerThumbnailRef = useRef(centerThumbnail);
  useSafeLayoutEffect(() => {
    centerThumbnailRef.current = centerThumbnail;
  });

  useSafeLayoutEffect(() => {
    if (open) {
      centerThumbnailRef.current(true);
    }
  }, [open, shownIndex]);

  // The element in the lightbox that last had focus, and if it was in the
  // thumbnail strip. Null until focus comes in, so it never takes focus by
  // itself.
  const lastFocus = useRef<{ element: Element; inStrip: boolean } | null>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);
  const handleFocus = (event: FocusEvent<HTMLDivElement>) => {
    lastFocus.current = {
      element: event.target,
      inStrip: !!stripRef.current?.contains(event.target),
    };
  };
  // When photos are removed, the focused button can go with them, and the
  // browser puts focus on the body. Move it to the current thumbnail, so
  // arrow keys still work, or else to the close button. Focus that was
  // moved away on purpose, for example a field that blurs itself, is left
  // alone.
  useSafeLayoutEffect(() => {
    if (!open) {
      lastFocus.current = null;
      return;
    }
    const last = lastFocus.current;
    const active = document.activeElement;
    if (
      last == null ||
      last.element.isConnected ||
      (active != null && active !== document.body)
    ) {
      return;
    }
    const thumbnail = last.inStrip
      ? (stripRef.current?.children[shownIndex] as HTMLElement | undefined)
      : undefined;
    (thumbnail ?? closeButtonRef.current)?.focus({ preventScroll: true });
  });

  // The strip mounts after the dialog opens, so observe it from its ref.
  const observeStrip = useCallback((strip: HTMLDivElement) => {
    stripRef.current = strip;
    const observer = new ResizeObserver(() =>
      centerThumbnailRef.current(false),
    );
    observer.observe(strip);
    return () => {
      observer.disconnect();
      stripRef.current = null;
    };
  }, []);

  useEffect(() => () => clearTimeout(dismissTimeout.current), []);

  // When the last image is removed from an open lightbox, it closes. Tell
  // the parent, or it opens again by itself when an image is added. Not
  // when it was not open yet, as the images may still be loading.
  const wasOpen = useRef(open);
  useEffect(() => {
    if (wasOpen.current && !hasImages && openProp) {
      onClose();
    }
    wasOpen.current = open;
  }, [open, hasImages, openProp, onClose]);

  // After a swipe, the new image is now in the middle of the row. Move the
  // row so it is still where it was on screen, then let it slide to the
  // middle. This runs before the browser paints, so nothing jumps.
  useSafeLayoutEffect(() => {
    const from = slideFrom.current;
    slideFrom.current = null;
    const track = trackRef.current;
    if (from == null || from.index !== shownIndex || track == null) {
      return;
    }
    track.style.setProperty('transition', 'none');
    track.style.setProperty('transform', `translateX(${from.offset}px)`);
    // Makes the browser use this position before the transition starts.
    void track.offsetWidth;
    // Start at the speed of the finger, so the image does not jump ahead
    // or stop when it is let go. The start of a cubic-bezier curve has the
    // slope y1 / x1, in distance per duration.
    const speed = Math.max(0, -Math.sign(from.offset) * from.velocity);
    const slope = (speed * SLIDE_DURATION) / Math.max(1, Math.abs(from.offset));
    const x1 = Math.min(0.33, 1 / slope);
    const y1 = x1 * slope;
    track.style.setProperty(
      'transition',
      `transform ${SLIDE_DURATION}ms cubic-bezier(${x1.toFixed(3)}, ${y1.toFixed(3)}, 0.3, 1)`,
    );
    track.style.removeProperty('transform');
  }, [shownIndex]);

  // Moves the images with inline styles while dragging, so it does not
  // re-render. A sideways swipe moves the row of images, so the next one
  // comes in. Pulling up or down moves only the image, shrinks it, fades
  // the backdrop and hides the buttons.
  const setDrag = (dx: number, dy: number, pulling: boolean) => {
    if (!pulling) {
      trackRef.current?.style.setProperty('transition', 'none');
      trackRef.current?.style.setProperty('transform', `translateX(${dx}px)`);
      return;
    }
    const stage = stageRef.current?.style;
    const backdrop = backdropRef.current?.style;
    const progress = Math.min(1, Math.abs(dy) / PULL_DISTANCE);
    stage?.setProperty('transition', 'none');
    stage?.setProperty(
      'transform',
      `translate(${dx}px, ${dy}px) scale(${1 - progress * PULL_SCALE})`,
    );
    backdrop?.setProperty('transition', 'none');
    backdrop?.setProperty('opacity', `${1 - progress * PULL_FADE}`);
    containerRef.current?.setAttribute('data-pulling', '');
  };

  const resetDrag = () => {
    trackRef.current?.style.removeProperty('transition');
    trackRef.current?.style.removeProperty('transform');
    stageRef.current?.style.removeProperty('transition');
    stageRef.current?.style.removeProperty('transform');
    backdropRef.current?.style.removeProperty('transition');
    backdropRef.current?.style.removeProperty('opacity');
    containerRef.current?.removeAttribute('data-pulling');
  };

  // Lets the image fly out in the direction of the pull, then closes.
  const dismiss = (dx: number, dy: number) => {
    if (prefersReducedMotion()) {
      resetDrag();
      onClose();
      return;
    }
    const progress = Math.min(1, Math.abs(dy) / PULL_DISTANCE);
    const stage = stageRef.current?.style;
    stage?.removeProperty('transition');
    stage?.setProperty(
      'transform',
      `translate(${dx}px, ${dy + Math.sign(dy) * window.innerHeight}px) scale(${1 - progress * PULL_SCALE})`,
    );
    backdropRef.current?.style.removeProperty('transition');
    backdropRef.current?.style.setProperty('opacity', '0');
    containerRef.current?.setAttribute('data-dismissing', '');
    dismissTimeout.current = setTimeout(() => {
      onClose();
      // The parent may keep the lightbox open, for example to ask first.
      // Then bring the image back, so the lightbox can be used again. When
      // it closes, the effect below clears this timer.
      dismissTimeout.current = setTimeout(() => {
        resetDrag();
        containerRef.current?.removeAttribute('data-dismissing');
      }, RESTORE_DELAY);
    }, DISMISS_DURATION);
  };

  // The dialog stays visible for a moment while it closes, so the image
  // stays where it flew to. Put it back when the lightbox opens again.
  useSafeLayoutEffect(() => {
    if (open) {
      resetDrag();
      containerRef.current?.removeAttribute('data-dismissing');
      return;
    }
    clearTimeout(dismissTimeout.current);
    gesture.current = null;
  }, [open]);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>) => {
    const target = e.target as HTMLElement;
    // Leave the buttons alone, so taps on them work as normal. The
    // thumbnail strip scrolls by itself.
    if (
      !e.isPrimary ||
      target.closest('button') ||
      stripRef.current?.contains(target) ||
      isDismissing()
    ) {
      return;
    }
    wasDragged.current = false;
    gesture.current = {
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      startTime: performance.now(),
      axis: null,
      lastX: e.clientX,
      lastTime: performance.now(),
      velocityX: 0,
    };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>) => {
    const current = gesture.current;
    if (current == null || e.pointerId !== current.pointerId) {
      return;
    }

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;

    const time = performance.now();
    if (time > current.lastTime) {
      // Mostly the newest speed, smoothed a little.
      const velocity = (e.clientX - current.lastX) / (time - current.lastTime);
      current.velocityX = 0.7 * velocity + 0.3 * current.velocityX;
      current.lastX = e.clientX;
      current.lastTime = time;
    }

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

    // A pull follows the finger freely. A swipe stays on its line.
    setDrag(dx, dy, current.axis === 'y');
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

    const dx = e.clientX - current.startX;
    const dy = e.clientY - current.startY;
    const duration = Math.max(1, performance.now() - current.startTime);
    const distance = current.axis === 'x' ? dx : dy;
    const isFlick =
      Math.abs(distance) >= MIN_FLICK_DISTANCE &&
      Math.abs(distance) / duration >= FLICK_VELOCITY;

    if (current.axis === 'x') {
      // Springs back, unless the image changes. Then the effect below
      // lets the new image slide in from where it is.
      resetDrag();
      if (Math.abs(distance) >= CHANGE_DISTANCE || isFlick) {
        const delta = distance < 0 ? 1 : -1;
        const width = trackRef.current!.offsetWidth + SLIDE_GAP;
        const isStill = performance.now() - current.lastTime > STILL_TIME;
        slideFrom.current = {
          index: indexFrom(delta),
          offset: dx + delta * width,
          velocity: isStill ? 0 : current.velocityX,
        };
        onImageChange(indexFrom(delta));
      }
    } else if (Math.abs(distance) >= CLOSE_DISTANCE || isFlick) {
      dismiss(dx, dy);
    } else {
      // Springs back.
      resetDrag();
    }
  };

  const onPointerCancel = () => {
    gesture.current = null;
    resetDrag();
  };

  const image = images.length > 0 ? toImage(images[shownIndex]) : null;
  return (
    <>
      {place.needsMarker && <template ref={place.marker} />}
      {place.found && (
        <Ariakit.PortalContext value={place.root}>
          <Ariakit.Dialog
            ref={containerRef}
            store={dialog}
            lang={place.lang}
            aria-label={t('imageLightbox.label')}
            backdrop={<div ref={backdropRef} className={styles.backdrop} />}
            modal
            // A toast shown while it is open can be read and clicked.
            getPersistentElements={() => getToastRegions(containerRef.current)}
            hideOnEscape={(event) =>
              !isDismissing() && escape.hideOnEscape(event)
            }
            hideOnInteractOutside={() => !isDismissing()}
            onClickCapture={blockWhileDismissing}
            className={cx(styles.container, themeScope?.className)}
            style={themeScope?.style}
            onClick={handleClick}
            onKeyDown={handleKeyDown}
            onFocus={handleFocus}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          >
            <div className={styles.viewport}>
              <div ref={trackRef} className={styles.track}>
                {hasMany && (
                  <Neighbor
                    className={styles.previousSlide}
                    image={toImage(images[indexFrom(-1)])}
                  />
                )}
                <div ref={stageRef} className={styles.stage}>
                  {image != null && (
                    <Image
                      className={styles.image}
                      src={image.src}
                      alt={imageAlt(image, shownIndex)}
                      fit="contain"
                      draggable={false}
                    />
                  )}
                  {image?.caption != null && (
                    <div className={styles.caption}>{image.caption}</div>
                  )}
                </div>
                {hasMany && (
                  <Neighbor
                    className={styles.nextSlide}
                    image={toImage(images[indexFrom(1)])}
                  />
                )}
              </div>

              {hasMany && (
                <>
                  <button
                    type="button"
                    className={styles.previousButton}
                    aria-label={t('imageLightbox.previous')}
                    onClick={() => changeImage(indexFrom(-1))}
                  >
                    <IoIosArrowBack aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    className={styles.nextButton}
                    aria-label={t('imageLightbox.next')}
                    onClick={() => changeImage(indexFrom(1))}
                  >
                    <IoIosArrowForward aria-hidden="true" />
                  </button>
                </>
              )}
            </div>

            {showThumbnails && (
              <div
                ref={observeStrip}
                className={styles.thumbnails}
                role="toolbar"
                aria-label={t('imageLightbox.thumbnails')}
              >
                {images.map((item, index) => {
                  const thumbnail = toImage(item);
                  const isCurrent = index === shownIndex;
                  return (
                    <button
                      // The same image can be in the list twice.
                      // oxlint-disable-next-line react/no-array-index-key
                      key={index}
                      type="button"
                      className={styles.thumbnail}
                      aria-label={
                        thumbnail.alt?.trim()
                          ? thumbnail.alt
                          : imageAlt({ src: thumbnail.src }, index)
                      }
                      aria-current={isCurrent ? 'true' : undefined}
                      // Only the current thumbnail is in the tab order. Arrow keys
                      // move between them.
                      tabIndex={isCurrent ? 0 : -1}
                      onClick={() => changeImage(index)}
                    >
                      <img
                        src={thumbnail.thumbnail ?? thumbnail.src}
                        alt=""
                        loading="lazy"
                        draggable={false}
                      />
                    </button>
                  );
                })}
              </div>
            )}

            {hasMany && (
              <div className={styles.counter} aria-hidden="true">
                {shownIndex + 1} / {images.length}
              </div>
            )}

            <Ariakit.DialogDismiss
              ref={closeButtonRef}
              className={styles.closeButton}
              aria-label={t('close')}
            >
              <IoIosClose aria-hidden="true" />
            </Ariakit.DialogDismiss>
          </Ariakit.Dialog>
        </Ariakit.PortalContext>
      )}
    </>
  );
}

// The image before or after the current one, off screen until a swipe
// brings it in. It also loads the image early.
function Neighbor({
  image,
  className,
}: {
  image: ImageLightboxImage;
  className: string;
}) {
  return (
    <div className={`${styles.stage} ${className}`} aria-hidden="true" inert>
      <Image
        className={styles.image}
        src={image.src}
        alt=""
        fit="contain"
        draggable={false}
      />
    </div>
  );
}
