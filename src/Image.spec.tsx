import { fireEvent, render, screen } from '@testing-library/react';
import { createRef } from 'react';

import { Image, ImageContainer } from './Image';

function mockComplete(complete: boolean) {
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

test('<Image /> uses fit none by default', () => {
  render(<Image src="kari.jpg" alt="Kari" />);

  expect(screen.getByRole('img')).toHaveAttribute('data-fit', 'none');
});

test('<Image /> is marked as loaded when it is already loaded', () => {
  mockComplete(true);
  render(<Image src="kari.jpg" alt="Kari" />);

  expect(screen.getByRole('img')).toHaveAttribute('data-state', 'loaded');
});

test('<Image /> is marked as loaded on load', () => {
  mockComplete(false);
  const onLoad = vi.fn();
  render(<Image src="kari.jpg" alt="Kari" onLoad={onLoad} />);
  const image = screen.getByRole('img');
  expect(image).not.toHaveAttribute('data-state');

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
