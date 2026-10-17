import { render } from '@testing-library/react';

import { Skeleton, SkeletonText } from './Skeleton';

test('<Skeleton />', () => {
  const { container } = render(
    <Skeleton width={100} className="custom" style={{ opacity: 0.5 }} />,
  );
  const element = container.firstChild as HTMLElement;

  expect(element).toHaveAttribute('aria-hidden', 'true');
  expect(element).toHaveAttribute('data-variant', 'text');
  expect(element).toHaveClass('dmk-animate-pulse', 'custom');
  expect(element.style.width).toBe('100px');
  expect(element.style.opacity).toBe('0.5');
});

test('<Skeleton /> without animation', () => {
  const { container } = render(
    <Skeleton as="span" variant="circle" animate={false} />,
  );
  const element = container.firstChild as HTMLElement;

  expect(element.tagName).toBe('SPAN');
  expect(element).toHaveAttribute('data-variant', 'circle');
  expect(element).not.toHaveClass('dmk-animate-pulse');
});

test('<SkeletonText />', () => {
  const { container } = render(<SkeletonText lines={3} />);
  const root = container.firstChild as HTMLElement;
  const lines = Array.from(root.children) as HTMLElement[];

  expect(root).toHaveClass('dmk-animate-pulse');
  expect(lines).toHaveLength(3);
  expect(lines.map((line) => line.style.width)).toEqual([
    '100%',
    '100%',
    '60%',
  ]);
  expect(lines[0]).not.toHaveClass('dmk-animate-pulse');
});

test('<SkeletonText /> with one line and no animation', () => {
  const { container } = render(<SkeletonText lines={1} animate={false} />);
  const root = container.firstChild as HTMLElement;

  expect(root).not.toHaveClass('dmk-animate-pulse');
  expect((root.firstChild as HTMLElement).style.width).toBe('100%');
});
