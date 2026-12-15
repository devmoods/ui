// The math for zooming the image in ImageLightbox. Not exported from the
// package.
//
// The zoomed image is moved by `x` and `y` and then scaled by `scale`
// around its middle. Points are in px from the middle of the view, where
// the image sits at fit size.

export interface Zoom {
  scale: number;
  x: number;
  y: number;
}

export interface ZoomBox {
  /** The size of the image at fit size. */
  imageWidth: number;
  imageHeight: number;
  /** The size of the space the image is shown in. */
  viewWidth: number;
  viewHeight: number;
}

export interface Point {
  x: number;
  y: number;
}

export const FIT: Zoom = { scale: 1, x: 0, y: 0 };

// The image can always be made this big. A narrow image, like a long
// screenshot, can go further, see maxScale.
export const MAX_SCALE = 4;
// Zooming out to a scale this close to 1 ends at fit size.
const SNAP = 0.01;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

/** The scale where the image covers the whole view. */
export function fillScale(box: ZoomBox) {
  if (box.imageWidth <= 0 || box.imageHeight <= 0) {
    return 1;
  }
  return Math.max(
    1,
    box.viewWidth / box.imageWidth,
    box.viewHeight / box.imageHeight,
  );
}

export function maxScale(box: ZoomBox) {
  return Math.max(MAX_SCALE, fillScale(box) * 2);
}

/** How far a double-tap zooms: at least twice, and enough to fill the view. */
export function doubleTapScale(box: ZoomBox) {
  return Math.min(maxScale(box), Math.max(2, fillScale(box)));
}

/** Keeps the scale in range, and the image over the middle of the view. */
export function clampZoom(zoom: Zoom, box: ZoomBox): Zoom {
  const scale = clamp(zoom.scale, 1, maxScale(box));
  const maxX = Math.max(0, (box.imageWidth * scale - box.viewWidth) / 2);
  const maxY = Math.max(0, (box.imageHeight * scale - box.viewHeight) / 2);
  return {
    scale,
    // `+ 0` turns -0 into 0.
    x: clamp(zoom.x, -maxX, maxX) + 0,
    y: clamp(zoom.y, -maxY, maxY) + 0,
  };
}

/**
 * Scales by `factor` around the point `from`, and moves that point to
 * `to`. For a pinch they are the point between the fingers before and
 * after they moved. The image can end up outside its edges, see
 * zoomAround.
 */
export function scaleAround(
  zoom: Zoom,
  factor: number,
  from: Point,
  box: ZoomBox,
  to: Point = from,
): Zoom {
  let scale = clamp(zoom.scale * factor, 1, maxScale(box));
  // Not when zooming in, or small steps from 1 would never get away.
  if (factor < 1 && scale < 1 + SNAP) {
    scale = 1;
  }
  const ratio = scale / zoom.scale;
  return {
    scale,
    x: to.x - ratio * (from.x - zoom.x),
    y: to.y - ratio * (from.y - zoom.y),
  };
}

/** Like scaleAround, and keeps the image inside its edges. */
export function zoomAround(
  zoom: Zoom,
  factor: number,
  from: Point,
  box: ZoomBox,
  to: Point = from,
): Zoom {
  return clampZoom(scaleAround(zoom, factor, from, box, to), box);
}

export function panBy(zoom: Zoom, dx: number, dy: number, box: ZoomBox) {
  return clampZoom({ ...zoom, x: zoom.x + dx, y: zoom.y + dy }, box);
}

export function isZoomed(zoom: Zoom) {
  return zoom.scale > 1;
}
