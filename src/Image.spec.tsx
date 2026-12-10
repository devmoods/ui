import path from 'node:path';

import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';
import { renderToString } from 'react-dom/server';
import { compile } from 'sass';

import { Image, ImageContainer } from './Image';

function mockComplete(complete: boolean, naturalWidth = complete ? 100 : 0) {
  vi.spyOn(HTMLImageElement.prototype, 'naturalWidth', 'get').mockReturnValue(
    naturalWidth,
  );
  return vi
    .spyOn(HTMLImageElement.prototype, 'complete', 'get')
    .mockReturnValue(complete);
}

afterEach(() => {
  vi.restoreAllMocks();
});

test('<Image /> renders alt, default/custom fit, ref, and native img attributes', () => {
  mockComplete(true);
  const ref = createRef<HTMLImageElement>();
  const first = render(
    <Image
      ref={ref}
      src="kari.jpg"
      alt="Kari"
      className="custom"
      loading="lazy"
      fetchPriority="high"
      decoding="async"
      width={200}
      height={100}
      srcSet="kari-2x.jpg 2x"
      sizes="100vw"
    />,
  );
  const image = screen.getByRole('img', { name: 'Kari' });

  expect(ref.current).toBe(image);
  expect(image).toHaveAttribute('src', 'kari.jpg');
  // Uses fit cover by default so it is not stretched.
  expect(image).toHaveAttribute('data-fit', 'cover');
  expect(image).toHaveAttribute('data-state', 'loaded');
  expect(image).toHaveClass('custom');
  expect(image).toHaveAttribute('loading', 'lazy');
  expect(image).toHaveAttribute('fetchpriority', 'high');
  expect(image).toHaveAttribute('decoding', 'async');
  expect(image).toHaveAttribute('width', '200');
  expect(image).toHaveAttribute('height', '100');
  expect(image).toHaveAttribute('srcset', 'kari-2x.jpg 2x');
  expect(image).toHaveAttribute('sizes', '100vw');

  fireEvent.error(image);
  expect(image).toHaveAttribute('data-state', 'error');
  first.unmount();

  render(<Image src="kari.jpg" alt="Kari" fit="contain" />);
  expect(screen.getByRole('img')).toHaveAttribute('data-fit', 'contain');
});

test('Image styles have an object-fit rule for every fit', () => {
  // The image fills its box, so without a rule the browser default `fill`
  // stretches the photo. jsdom does not draw, so check the compiled CSS.
  const { css } = compile(path.join(__dirname, 'Image.module.scss'));
  const flat = css.replace(/\s+/g, ' ');

  for (const fit of ['none', 'cover', 'contain', 'fill', 'scale-down']) {
    expect(flat, fit).toContain(
      `.image[data-fit=${fit}] { object-fit: ${fit}; }`,
    );
  }
});

test('<Image /> tracks SSR, pre-hydration, loading, loaded, error, and src-change states', () => {
  // Server HTML is not hidden with data-state.
  const html = renderToString(<Image src="kari.jpg" alt="Kari" />);
  expect(html).not.toContain('data-state');

  // Already loaded before hydration.
  mockComplete(true);
  const preloaded = render(<Image src="kari.jpg" alt="Kari" />);
  expect(screen.getByRole('img')).toHaveAttribute('data-state', 'loaded');
  preloaded.unmount();

  // Failed before hydration (complete=true, naturalWidth=0) without and with fallback.
  mockComplete(true, 0);
  const prefailed = render(<Image src="missing.jpg" alt="Kari" />);
  expect(screen.getByRole('img')).toHaveAttribute('src', 'missing.jpg');
  expect(screen.getByRole('img')).toHaveAttribute('data-state', 'error');
  prefailed.unmount();

  const missedOnError = vi.fn();
  const prefailedFallback = render(
    <Image
      src="missing.jpg"
      fallback="fallback.jpg"
      alt="Kari"
      onError={missedOnError}
    />,
  );
  expect(screen.getByRole('img')).toHaveAttribute('src', 'fallback.jpg');
  expect(screen.getByRole('img')).toHaveAttribute('data-state', 'error');
  // The error event was missed, so there is no event to pass on.
  expect(missedOnError).not.toHaveBeenCalled();
  prefailedFallback.unmount();

  // Client loading -> loaded.
  const completeSpy = mockComplete(false);
  const onLoad = vi.fn();
  const loading = render(<Image src="kari.jpg" alt="Kari" onLoad={onLoad} />);
  const loadImg = screen.getByRole('img');
  expect(loadImg).toHaveAttribute('data-state', 'loading');
  fireEvent.load(loadImg);
  expect(loadImg).toHaveAttribute('data-state', 'loaded');
  expect(onLoad).toHaveBeenCalledTimes(1);
  loading.unmount();

  // Client loading -> error -> resets to loading when src changes without remounting.
  const onError = vi.fn();
  const { rerender } = render(
    <Image src="missing.jpg" alt="Kari" onError={onError} />,
  );
  const errImg = screen.getByRole('img');
  fireEvent.error(errImg);
  expect(errImg).toHaveAttribute('data-state', 'error');
  expect(errImg).toHaveAttribute('src', 'missing.jpg');
  expect(onError).toHaveBeenCalledTimes(1);

  completeSpy.mockReturnValue(false);
  rerender(<Image src="b.jpg" alt="Kari" onError={onError} />);
  expect(errImg).toHaveAttribute('data-state', 'loading');
});

test('<Image fallback /> applies fallback once, drops and restores srcSet/sizes, and keeps fallback until src changes', () => {
  mockComplete(false);

  // Fallback only triggers once even if the fallback image also fails.
  const once = render(
    <Image src="missing.jpg" fallback="fallback.jpg" alt="Kari" />,
  );
  const onceImg = screen.getByRole('img');
  fireEvent.error(onceImg);
  expect(onceImg).toHaveAttribute('src', 'fallback.jpg');

  onceImg.setAttribute('src', 'broken.jpg');
  fireEvent.error(onceImg);
  expect(onceImg).toHaveAttribute('src', 'broken.jpg');
  expect(onceImg).toHaveAttribute('data-state', 'error');
  once.unmount();

  // Keeps fallback across rerenders until src changes.
  const keep = render(
    <Image src="missing.jpg" fallback="fallback.jpg" alt="Kari" />,
  );
  const keepImg = screen.getByRole('img');
  fireEvent.error(keepImg);
  keep.rerender(<Image src="missing.jpg" fallback="fallback.jpg" alt="Ola" />);
  expect(keepImg).toHaveAttribute('src', 'fallback.jpg');
  keep.rerender(<Image src="ola.jpg" fallback="fallback.jpg" alt="Ola" />);
  expect(keepImg).toHaveAttribute('src', 'ola.jpg');
  expect(keepImg).not.toHaveAttribute('srcset');
  keep.unmount();

  // Drops srcset/sizes on error so fallback shows, and restores them on a new src.
  const image = (name: string, srcSet = `${name}-800.jpg 800w`) => (
    <Image
      src={`${name}.jpg`}
      srcSet={srcSet}
      sizes="50vw"
      fallback="fallback.jpg"
      alt="Kari"
    />
  );
  const { rerender } = render(image('missing'));
  const img = screen.getByRole('img');
  fireEvent.error(img);
  rerender(image('missing'));
  expect(img).not.toHaveAttribute('srcset');
  expect(img).not.toHaveAttribute('sizes');
  expect(img.getAttribute('src')).toMatch(/fallback\.jpg$/);

  // A new src and srcSet, but the same sizes.
  rerender(image('kari'));
  expect(img).toHaveAttribute('src', 'kari.jpg');
  expect(img).toHaveAttribute('srcset', 'kari-800.jpg 800w');
  expect(img).toHaveAttribute('sizes', '50vw');

  // The new image can fall back too.
  fireEvent.error(img);
  expect(img).not.toHaveAttribute('srcset');
  expect(img.getAttribute('src')).toMatch(/fallback\.jpg$/);

  // A new src, but the same srcSet.
  rerender(image('ola', 'kari-800.jpg 800w'));
  expect(img).toHaveAttribute('src', 'ola.jpg');
  expect(img).toHaveAttribute('srcset', 'kari-800.jpg 800w');
  expect(img).toHaveAttribute('sizes', '50vw');
});

test('<ImageContainer /> renders a div by default and supports as and className', () => {
  const first = render(
    <ImageContainer className="custom">Content</ImageContainer>,
  );
  const container = screen.getByText('Content');
  expect(container.tagName).toBe('DIV');
  expect(container).toHaveClass('custom');
  first.unmount();

  render(<ImageContainer as="figure">Content</ImageContainer>);
  expect(screen.getByRole('figure')).toHaveTextContent('Content');
});
