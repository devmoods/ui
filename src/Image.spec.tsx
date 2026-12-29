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

test('<Image /> shows the image with alt text and fit', () => {
  render(<Image src="kari.jpg" alt="Kari" fit="cover" className="custom" />);

  const image = screen.getByRole('img', { name: 'Kari' });

  expect(image).toHaveAttribute('src', 'kari.jpg');
  expect(image).toHaveAttribute('data-fit', 'cover');
  expect(image).toHaveClass('custom');
});

test('<Image /> uses fit cover by default, so it is not stretched', () => {
  render(<Image src="kari.jpg" alt="Kari" />);

  expect(screen.getByRole('img')).toHaveAttribute('data-fit', 'cover');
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

test('<Image /> is marked as loaded when it is already loaded', () => {
  mockComplete(true);
  render(<Image src="kari.jpg" alt="Kari" />);

  expect(screen.getByRole('img')).toHaveAttribute('data-state', 'loaded');
});

test('<Image fallback /> shows the fallback when the image failed before hydration', () => {
  // A failed image is also `complete`, but has no size.
  mockComplete(true, 0);
  const onError = vi.fn();
  render(
    <Image
      src="missing.jpg"
      fallback="fallback.jpg"
      alt="Kari"
      onError={onError}
    />,
  );
  const image = screen.getByRole('img');

  expect(image).toHaveAttribute('src', 'fallback.jpg');
  expect(image).toHaveAttribute('data-state', 'error');
  // The error event was missed, so there is no event to pass on.
  expect(onError).not.toHaveBeenCalled();
});

test('<Image /> is marked as failed when it failed before hydration', () => {
  mockComplete(true, 0);
  render(<Image src="missing.jpg" alt="Kari" />);
  const image = screen.getByRole('img');

  expect(image).toHaveAttribute('src', 'missing.jpg');
  expect(image).toHaveAttribute('data-state', 'error');
});

test('<Image /> is not hidden in the server HTML', () => {
  const html = renderToString(<Image src="kari.jpg" alt="Kari" />);

  expect(html).not.toContain('data-state');
});

test('<Image /> is marked as loading on the client until it loads', () => {
  mockComplete(false);
  const onLoad = vi.fn();
  render(<Image src="kari.jpg" alt="Kari" onLoad={onLoad} />);
  const image = screen.getByRole('img');

  expect(image).toHaveAttribute('data-state', 'loading');

  fireEvent.load(image);

  expect(image).toHaveAttribute('data-state', 'loaded');
  expect(onLoad).toHaveBeenCalledTimes(1);
});

test('<Image /> is marked as failed on error', () => {
  mockComplete(false);
  const onError = vi.fn();
  render(<Image src="missing.jpg" alt="Kari" onError={onError} />);
  const image = screen.getByRole('img');

  fireEvent.error(image);

  expect(image).toHaveAttribute('data-state', 'error');
  expect(image).toHaveAttribute('src', 'missing.jpg');
  expect(onError).toHaveBeenCalledTimes(1);
});

test('<Image fallback /> shows the fallback once when the image fails', () => {
  mockComplete(false);
  render(<Image src="missing.jpg" fallback="fallback.jpg" alt="Kari" />);
  const image = screen.getByRole('img');

  fireEvent.error(image);

  expect(image).toHaveAttribute('src', 'fallback.jpg');

  // The fallback also fails. Do not try it again and again.
  image.setAttribute('src', 'broken.jpg');
  fireEvent.error(image);

  expect(image).toHaveAttribute('src', 'broken.jpg');
  expect(image).toHaveAttribute('data-state', 'error');
});

test('<Image fallback srcSet /> drops srcset and sizes so the fallback shows', () => {
  // With srcset, the browser picks from it and ignores src.
  mockComplete(false);
  const image = () => (
    <Image
      src="missing.jpg"
      srcSet="missing-2x.jpg 2x"
      sizes="100vw"
      fallback="fallback.jpg"
      alt="Kari"
    />
  );
  const { rerender } = render(image());
  const img = screen.getByRole('img');

  fireEvent.error(img);
  rerender(image());

  expect(img).not.toHaveAttribute('srcset');
  expect(img).not.toHaveAttribute('sizes');
  expect(img.getAttribute('src')).toMatch(/fallback\.jpg$/);
});

test('<Image fallback srcSet /> puts srcset and sizes back for a new src', () => {
  mockComplete(false);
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

test('a fallback can arrive after the source failed', () => {
  mockComplete(false);
  const { rerender } = render(<Image src="missing.jpg" alt="Profile" />);
  const image = screen.getByRole('img');
  fireEvent.error(image);

  rerender(<Image src="missing.jpg" alt="Profile" fallback="new.jpg" />);

  expect(image).toHaveAttribute('src', 'new.jpg');
});

test('a failed image follows a changed or removed fallback', () => {
  mockComplete(false);
  const picture = (fallback?: string) => (
    <Image
      src="missing.jpg"
      srcSet="large.jpg 800w"
      sizes="50vw"
      fallback={fallback}
      alt="Profile"
    />
  );
  const { rerender } = render(picture('first.jpg'));
  const image = screen.getByRole('img');
  fireEvent.error(image);
  fireEvent.load(image);

  rerender(picture('second.jpg'));

  expect(image).toHaveAttribute('src', 'second.jpg');
  expect(image).not.toHaveAttribute('srcset');
  expect(image).not.toHaveAttribute('sizes');

  fireEvent.load(image);

  expect(image).toHaveAttribute('data-state', 'loaded');

  rerender(picture());

  expect(image).toHaveAttribute('src', 'missing.jpg');
  expect(image).toHaveAttribute('srcset', 'large.jpg 800w');
  expect(image).toHaveAttribute('sizes', '50vw');
});

test('<Image fallback /> keeps the fallback until src changes', () => {
  mockComplete(false);
  const { rerender } = render(
    <Image src="missing.jpg" fallback="fallback.jpg" alt="Kari" />,
  );
  const img = screen.getByRole('img');
  fireEvent.error(img);

  rerender(<Image src="missing.jpg" fallback="fallback.jpg" alt="Ola" />);

  expect(img).toHaveAttribute('src', 'fallback.jpg');

  rerender(<Image src="ola.jpg" fallback="fallback.jpg" alt="Ola" />);

  expect(img).toHaveAttribute('src', 'ola.jpg');
  expect(img).not.toHaveAttribute('srcset');
});

test('<Image /> passes the ref to the img and still sets the state', () => {
  mockComplete(true);
  const ref = createRef<HTMLImageElement>();
  render(<Image ref={ref} src="kari.jpg" alt="Kari" />);
  const image = screen.getByRole('img');

  expect(ref.current).toBe(image);
  expect(image).toHaveAttribute('data-state', 'loaded');

  fireEvent.error(image);

  expect(image).toHaveAttribute('data-state', 'error');
});

test('<Image /> passes img props like loading and fetchPriority to the img', () => {
  render(
    <Image
      src="kari.jpg"
      alt="Kari"
      loading="lazy"
      fetchPriority="high"
      decoding="async"
      width={200}
      height={100}
      srcSet="kari-2x.jpg 2x"
      sizes="100vw"
    />,
  );
  const image = screen.getByRole('img');

  expect(image).toHaveAttribute('loading', 'lazy');
  expect(image).toHaveAttribute('fetchpriority', 'high');
  expect(image).toHaveAttribute('decoding', 'async');
  expect(image).toHaveAttribute('width', '200');
  expect(image).toHaveAttribute('height', '100');
  expect(image).toHaveAttribute('srcset', 'kari-2x.jpg 2x');
  expect(image).toHaveAttribute('sizes', '100vw');
});

test('<ImageContainer /> renders a div and keeps the className', () => {
  render(<ImageContainer className="custom">Content</ImageContainer>);

  const container = screen.getByText('Content');

  expect(container.tagName).toBe('DIV');
  expect(container).toHaveClass('custom');
});

test('<ImageContainer as /> renders another element', () => {
  render(<ImageContainer as="figure">Content</ImageContainer>);

  expect(screen.getByRole('figure')).toHaveTextContent('Content');
});

test('<Image /> updates data-state when src changes without remounting', () => {
  const completeSpy = mockComplete(false);
  const { rerender } = render(<Image src="a.jpg" alt="Photo" />);
  const image = screen.getByRole('img');
  fireEvent.error(image);

  expect(image).toHaveAttribute('data-state', 'error');

  completeSpy.mockReturnValue(false);
  rerender(<Image src="b.jpg" alt="Photo" />);

  expect(image).toHaveAttribute('data-state', 'loading');
});

test('<Image /> without alt warns in development', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  const { rerender } = render(<Image src="no-alt.jpg" />);
  rerender(<Image src="no-alt.jpg" />);

  expect(warn).toHaveBeenCalledTimes(1);
  expect(warn.mock.calls[0][0]).toContain('no-alt.jpg');
  expect(warn.mock.calls[0][0]).toContain('alt=""');
});

test('<Image alt="" /> for a decorative image does not warn', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});

  render(<Image src="decorative.jpg" alt="" />);

  expect(warn).not.toHaveBeenCalled();
});
