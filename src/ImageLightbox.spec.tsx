import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { ImageLightbox, type ImageLightboxProps } from './ImageLightbox';

async function renderLightbox({
  images = ['a.jpg', 'b.jpg', 'c.jpg'] as ImageLightboxProps['images'],
  currentImage = 1,
} = {}) {
  const onClose = vi.fn();
  const onImageChange = vi.fn();
  render(
    <ImageLightbox
      open
      onClose={onClose}
      images={images}
      currentImage={currentImage}
      onImageChange={onImageChange}
    />,
  );
  const dialog = screen.getByRole('dialog');
  // The dialog takes focus after the next paint.
  await waitFor(() =>
    expect(dialog.contains(document.activeElement)).toBe(true),
  );
  return { onClose, onImageChange, dialog };
}

let now = 0;
beforeEach(() => {
  now = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => now);
});

function swipe(
  element: HTMLElement,
  { x = 0, y = 0, duration = 1000, target = element } = {},
) {
  fireEvent.pointerDown(target, {
    pointerId: 1,
    isPrimary: true,
    clientX: 200,
    clientY: 200,
  });
  fireEvent.pointerMove(element, {
    pointerId: 1,
    clientX: 200 + x,
    clientY: 200 + y,
  });
  now += duration;
  fireEvent.pointerUp(element, {
    pointerId: 1,
    clientX: 200 + x,
    clientY: 200 + y,
  });
}

describe('<ImageLightbox />', () => {
  test('closes when clicking outside the image', async () => {
    const { onClose, dialog } = await renderLightbox();

    await userEvent.click(dialog);
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('stays open when clicking the image', async () => {
    const { onClose } = await renderLightbox();

    await userEvent.click(screen.getByRole('img'));
    expect(onClose).not.toHaveBeenCalled();
  });

  test('shows which image is open', async () => {
    await renderLightbox();

    expect(screen.getByRole('img')).toHaveAttribute('alt', 'Image 2 of 3');
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
  });

  test('changes image with the buttons, and wraps around', async () => {
    const { onImageChange } = await renderLightbox({ currentImage: 0 });

    await userEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(onImageChange).toHaveBeenLastCalledWith(1);

    await userEvent.click(
      screen.getByRole('button', { name: 'Previous image' }),
    );
    expect(onImageChange).toHaveBeenLastCalledWith(2);
  });

  test('changes image with the arrow keys', async () => {
    const { onImageChange } = await renderLightbox();

    await userEvent.keyboard('{ArrowRight}');
    expect(onImageChange).toHaveBeenLastCalledWith(2);

    await userEvent.keyboard('{ArrowLeft}');
    expect(onImageChange).toHaveBeenLastCalledWith(0);

    await userEvent.keyboard('a');
    expect(onImageChange).toHaveBeenCalledTimes(2);
  });

  test('closes once on Escape', async () => {
    const { onClose } = await renderLightbox();

    await userEvent.keyboard('{Escape}');
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('has a labelled close button', async () => {
    const { onClose } = await renderLightbox();

    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalled();
  });

  test('hides the buttons and counter with one image', async () => {
    await renderLightbox({ images: ['a.jpg'], currentImage: 0 });

    expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull();
    expect(screen.queryByText('1 / 1')).toBeNull();
  });

  test('swipe left shows the next image, swipe right the previous', async () => {
    const { onImageChange, dialog, onClose } = await renderLightbox();

    swipe(dialog, { x: -100 });
    expect(onImageChange).toHaveBeenLastCalledWith(2);

    swipe(dialog, { x: 100 });
    expect(onImageChange).toHaveBeenLastCalledWith(0);

    // The click the browser sends after the swipe does not close the
    // lightbox. user.click would start a new tap, so fire it by hand.
    fireEvent.click(dialog);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('a fast flick changes image, a short slow drag springs back', async () => {
    const { onImageChange, dialog } = await renderLightbox();

    swipe(dialog, { x: -30, duration: 1000 });
    expect(onImageChange).not.toHaveBeenCalled();

    swipe(dialog, { x: -30, duration: 30 });
    expect(onImageChange).toHaveBeenLastCalledWith(2);
  });

  test('the image follows the finger while swiping', async () => {
    const { dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    fireEvent.pointerDown(dialog, {
      pointerId: 1,
      isPrimary: true,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 202, clientY: 202 });
    expect(stage.style.transform).toBe('');

    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 200, clientY: 350 });
    expect(stage.style.transform).toBe('translate(0px, 150px)');

    // Stays on the vertical axis for the rest of the swipe.
    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 260, clientY: 300 });
    expect(stage.style.transform).toBe('translate(0px, 100px)');

    // Other pointers are ignored.
    fireEvent.pointerMove(dialog, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(dialog, { pointerId: 2 });
    expect(stage.style.transform).toBe('translate(0px, 100px)');

    fireEvent.pointerCancel(dialog, { pointerId: 1 });
    expect(stage.style.transform).toBe('');
  });

  test('swipe down closes', async () => {
    const { onClose, dialog } = await renderLightbox();

    swipe(dialog, { y: 50 });
    expect(onClose).not.toHaveBeenCalled();

    swipe(dialog, { y: 150 });
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('sideways swipes do nothing with one image', async () => {
    const { onImageChange, dialog } = await renderLightbox({
      images: ['a.jpg'],
      currentImage: 0,
    });

    swipe(dialog, { x: -150 });
    expect(onImageChange).not.toHaveBeenCalled();
  });

  test('a tap without moving is not a swipe', async () => {
    const { onImageChange, onClose, dialog } = await renderLightbox();

    swipe(dialog, { x: 2 });
    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('ignores pointers on the buttons and secondary pointers', async () => {
    const { onImageChange, dialog } = await renderLightbox();

    swipe(dialog, {
      x: -150,
      target: screen.getByRole('button', { name: 'Next image' }),
    });
    fireEvent.pointerDown(dialog, { pointerId: 3, isPrimary: false });
    fireEvent.pointerMove(dialog, { pointerId: 3, clientX: -500 });

    expect(onImageChange).not.toHaveBeenCalled();
  });
});

test('<ImageLightbox /> shows the alt text and caption of each image', async () => {
  await renderLightbox({
    images: [
      'a.jpg',
      { src: 'b.jpg', alt: 'A grey wool blanket', caption: 'Folded on a bed' },
      { src: 'c.jpg', caption: 'In the box' },
    ],
    currentImage: 1,
  });

  expect(screen.getByRole('img')).toHaveAttribute('src', 'b.jpg');
  expect(screen.getByRole('img')).toHaveAccessibleName('A grey wool blanket');
  expect(screen.getByText('Folded on a bed')).toBeInTheDocument();
});

test('<ImageLightbox /> falls back to "Image N of M" without alt text', async () => {
  await renderLightbox({
    images: ['a.jpg', { src: 'b.jpg', caption: 'In the box' }],
    currentImage: 1,
  });

  expect(screen.getByRole('img')).toHaveAccessibleName('Image 2 of 2');
  expect(screen.getByText('In the box')).toBeInTheDocument();
});

test('<ImageLightbox /> shows no caption for a plain URL', async () => {
  await renderLightbox({ images: ['a.jpg'], currentImage: 0 });

  expect(screen.getByRole('img')).toHaveAttribute('src', 'a.jpg');
  expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 1');
});
