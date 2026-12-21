import {
  FIT,
  clampZoom,
  doubleTapScale,
  fillScale,
  maxScale,
  panBy,
  scaleAround,
  zoomAround,
} from './imageZoom';

// A photo of 300 × 200 at fit size, in a view of 300 × 600.
const landscape = {
  imageWidth: 300,
  imageHeight: 200,
  viewWidth: 300,
  viewHeight: 600,
};
// A long screenshot of 50 × 600 in the same view.
const tall = {
  imageWidth: 50,
  imageHeight: 600,
  viewWidth: 300,
  viewHeight: 600,
};

test('fillScale is the scale where the image covers the view', () => {
  expect(fillScale(landscape)).toBe(3);
  expect(fillScale(tall)).toBe(6);
  // Before the image has loaded it has no size.
  expect(fillScale({ ...landscape, imageWidth: 0 })).toBe(1);
  expect(fillScale({ ...landscape, imageHeight: 0 })).toBe(1);
});

test('a narrow image can zoom further, so it can fill the view', () => {
  expect(maxScale(landscape)).toBe(6);
  expect(maxScale({ ...landscape, viewHeight: 200 })).toBe(4);
  expect(maxScale(tall)).toBe(12);
});

test('a double-tap zooms at least twice, and enough to fill the view', () => {
  expect(doubleTapScale(landscape)).toBe(3);
  expect(doubleTapScale({ ...landscape, viewHeight: 200 })).toBe(2);
  expect(doubleTapScale(tall)).toBe(6);
});

test('clampZoom keeps the scale in range and the image over the view', () => {
  expect(clampZoom({ scale: 0.5, x: 40, y: -40 }, landscape)).toEqual(FIT);
  expect(clampZoom({ scale: 10, x: 0, y: 0 }, landscape)).toEqual({
    scale: 6,
    x: 0,
    y: 0,
  });
  // Twice as big, the photo is 600 × 400: 150px wider than the view on
  // each side, and still lower than it.
  expect(clampZoom({ scale: 2, x: -500, y: 80 }, landscape)).toEqual({
    scale: 2,
    x: -150,
    y: 0,
  });
});

test('zoomAround keeps the point under the fingers', () => {
  const box = { ...landscape, viewHeight: 200 };
  const zoomed = zoomAround(FIT, 2, { x: 50, y: 20 }, box);

  expect(zoomed).toEqual({ scale: 2, x: -50, y: -20 });
  // The point 50, 20 is still at 50, 20 on screen: x + scale × point.
  expect(zoomed.x + 2 * 50).toBe(50);

  // A pinch can move the point too.
  expect(zoomAround(FIT, 2, { x: 0, y: 0 }, box, { x: 30, y: 0 })).toEqual({
    scale: 2,
    x: 30,
    y: 0,
  });
});

test('zooming out ends at fit size, but small steps in still zoom', () => {
  const box = landscape;

  expect(zoomAround({ scale: 1.012, x: 0, y: 0 }, 0.995, FIT, box).scale).toBe(
    1,
  );
  expect(zoomAround(FIT, 1.005, FIT, box).scale).toBe(1.005);
  expect(zoomAround({ scale: 2, x: 0, y: 0 }, 0.25, FIT, box)).toEqual(FIT);
});

test('panBy moves the image inside its edges', () => {
  const zoom = { scale: 2, x: 0, y: 0 };
  const box = { ...landscape, viewHeight: 200 };

  expect(panBy(zoom, 40, -30, box)).toEqual({ scale: 2, x: 40, y: -30 });
  expect(panBy(zoom, 400, 400, box)).toEqual({ scale: 2, x: 150, y: 100 });
  expect(panBy(FIT, 10, 10, box)).toEqual(FIT);
});

test('scaleAround can leave the edges, for a pinch to keep its spot', () => {
  expect(scaleAround(FIT, 1.2, { x: -60, y: 0 }, landscape)).toEqual({
    scale: 1.2,
    x: expect.closeTo(12),
    y: 0,
  });
});
