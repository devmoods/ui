import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { useState } from 'react';

import { ImageLightbox, type ImageLightboxProps } from './ImageLightbox';
import { mockBack } from './testCloseWatcher';

async function renderLightbox({
  images = ['a.jpg', 'b.jpg', 'c.jpg'] as ImageLightboxProps['images'],
  currentImage = 1,
  thumbnails = undefined as boolean | undefined,
  zoom = undefined as boolean | undefined,
} = {}) {
  const onClose = vi.fn();
  const onImageChange = vi.fn();
  const element = (props: Partial<ImageLightboxProps> = {}) => (
    <ImageLightbox
      open
      onClose={onClose}
      images={images}
      currentImage={currentImage}
      onImageChange={onImageChange}
      thumbnails={thumbnails}
      zoom={zoom}
      {...props}
    />
  );
  const { rerender } = render(element());
  const dialog = screen.getByRole('dialog');
  // The dialog takes focus after the next paint.
  await waitFor(() =>
    expect(dialog.contains(document.activeElement)).toBe(true),
  );
  return {
    onClose,
    onImageChange,
    dialog,
    rerender: (props: Partial<ImageLightboxProps>) => rerender(element(props)),
  };
}

function mockReducedMotion() {
  vi.mocked(window.matchMedia).mockImplementationOnce(
    (query) => ({ matches: true, media: query }) as MediaQueryList,
  );
}

const scrollTo = vi.fn();

beforeEach(() => {
  scrollTo.mockClear();
  HTMLElement.prototype.scrollTo = scrollTo;
});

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

  test('closes when clicking next to the image', async () => {
    const { onClose } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    await userEvent.click(stage);
    await userEvent.click(stage.parentElement!);

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  test('stays open when clicking the image', async () => {
    const { onClose } = await renderLightbox();

    await userEvent.click(screen.getByRole('img'));

    expect(onClose).not.toHaveBeenCalled();
  });

  test('has a name', async () => {
    const { dialog } = await renderLightbox();

    expect(dialog).toHaveAccessibleName('Image viewer');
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

    await userEvent.keyboard('{End}');

    expect(onImageChange).toHaveBeenLastCalledWith(2);

    await userEvent.keyboard('{Home}');

    expect(onImageChange).toHaveBeenLastCalledWith(0);

    await userEvent.keyboard('a');

    expect(onImageChange).toHaveBeenCalledTimes(4);
  });

  test('leaves browser shortcuts like Alt+Left alone', async () => {
    const { dialog, onImageChange } = await renderLightbox();

    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
        expect(fireEvent.keyDown(dialog, { key, [modifier]: true })).toBe(true);
      }
    }

    expect(onImageChange).not.toHaveBeenCalled();
  });

  test('the keys it uses do not also scroll', async () => {
    const { dialog } = await renderLightbox();

    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      expect(fireEvent.keyDown(dialog, { key })).toBe(false);
    }

    expect(fireEvent.keyDown(dialog, { key: 'a' })).toBe(true);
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
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  test('can be mounted with no images, and opens when they come', async () => {
    const props = {
      onClose: vi.fn(),
      onImageChange: vi.fn(),
      currentImage: 0,
    };
    const { rerender } = render(
      <ImageLightbox {...props} open={false} images={[]} />,
    );
    rerender(<ImageLightbox {...props} open images={[]} />);

    expect(screen.queryByRole('dialog')).toBeNull();

    rerender(<ImageLightbox {...props} open images={['a.jpg', 'b.jpg']} />);

    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 2');
    expect(props.onClose).not.toHaveBeenCalled();
  });

  test('shows the last image when the open one is removed', async () => {
    const { rerender, onImageChange } = await renderLightbox({
      images: ['a.jpg', 'b.jpg'],
      currentImage: 1,
    });

    rerender({ images: ['a.jpg'], currentImage: 1 });

    expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 1');
    expect(onImageChange).not.toHaveBeenCalled();
  });

  test('moves on from the nearest image when the index is out of range', async () => {
    const { rerender, onImageChange } = await renderLightbox({
      currentImage: 5,
    });

    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(
      within(screen.getByRole('toolbar')).getByRole('button', {
        current: true,
      }),
    ).toHaveAccessibleName('Image 3 of 3');

    await userEvent.click(screen.getByRole('button', { name: 'Next image' }));

    expect(onImageChange).toHaveBeenLastCalledWith(0);

    rerender({ currentImage: -1 });

    expect(screen.getByText('1 / 3')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Previous image' }),
    );

    expect(onImageChange).toHaveBeenLastCalledWith(2);
  });

  test('moves focus to the current thumbnail when the focused one is removed', async () => {
    const images = ['a.jpg', 'b.jpg', 'c.jpg'];
    const { rerender, onImageChange } = await renderLightbox({
      images,
      currentImage: 2,
    });
    act(() => screen.getByRole('button', { name: 'Image 3 of 3' }).focus());

    rerender({ images: images.slice(0, 2), currentImage: 2 });

    expect(screen.getByRole('button', { name: 'Image 2 of 2' })).toHaveFocus();

    await userEvent.keyboard('{ArrowLeft}');

    expect(onImageChange).toHaveBeenLastCalledWith(0);
  });

  test('moves focus to the close button when the focused button is removed', async () => {
    const { rerender } = await renderLightbox({ images: ['a.jpg', 'b.jpg'] });
    act(() => screen.getByRole('button', { name: 'Next image' }).focus());

    rerender({ images: ['a.jpg'] });

    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
  });

  test('leaves focus alone when it is still on something', async () => {
    const { rerender } = await renderLightbox({ currentImage: 0 });
    const thumbnail = screen.getByRole('button', { name: 'Image 1 of 3' });
    act(() => thumbnail.focus());

    rerender({ images: ['a.jpg', 'b.jpg'], currentImage: 0 });

    expect(thumbnail).toHaveFocus();
  });

  test('closes and calls onClose when all images are removed', async () => {
    const onClose = vi.fn();
    function Gallery({ images }: { images: string[] }) {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Open
          </button>
          <ImageLightbox
            open={open}
            onClose={() => {
              onClose();
              setOpen(false);
            }}
            images={images}
            currentImage={0}
            onImageChange={() => {}}
          />
        </>
      );
    }
    const { rerender } = render(<Gallery images={['a.jpg']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );

    rerender(<Gallery images={[]} />);
    await waitFor(() => expect(dialog).not.toBeVisible());

    expect(onClose).toHaveBeenCalledTimes(1);

    // A new photo later does not open it again by itself.
    rerender(<Gallery images={['b.jpg']} />);

    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('opens a new gallery that is still loading, without calling onClose', async () => {
    const props = { onImageChange: vi.fn(), currentImage: 0, onClose: vi.fn() };
    const { rerender } = render(
      <ImageLightbox {...props} open={false} images={['old.jpg']} />,
    );
    rerender(<ImageLightbox {...props} open images={[]} />);
    rerender(
      <ImageLightbox
        {...props}
        open
        images={[{ src: 'new.jpg', alt: 'New' }]}
      />,
    );

    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByRole('img')).toHaveAccessibleName('New');
    expect(props.onClose).not.toHaveBeenCalled();
  });

  test('leaves focus alone when a caption field blurs itself', async () => {
    const { rerender } = await renderLightbox({
      images: [
        {
          src: 'a.jpg',
          caption: (
            <input
              aria-label="Note"
              onKeyDown={(event) => {
                if (event.key === 'Enter') {
                  event.currentTarget.blur();
                }
              }}
            />
          ),
        },
      ],
      currentImage: 0,
    });
    await userEvent.click(screen.getByRole('textbox', { name: 'Note' }));
    await userEvent.keyboard('{Enter}');

    expect(document.body).toHaveFocus();

    rerender({});

    expect(screen.getByRole('button', { name: 'Close' })).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  test('does not call onClose when it has no images while closed', () => {
    const props = { onImageChange: vi.fn(), currentImage: 0 };
    const onClose = vi.fn();
    const { rerender } = render(
      <ImageLightbox
        {...props}
        onClose={onClose}
        open={false}
        images={['a.jpg']}
      />,
    );
    rerender(
      <ImageLightbox {...props} onClose={onClose} open={false} images={[]} />,
    );

    expect(onClose).not.toHaveBeenCalled();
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

  test('the images follow the finger while swiping', async () => {
    const { dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;
    const track = stage.parentElement!;

    fireEvent.pointerDown(dialog, {
      pointerId: 1,
      isPrimary: true,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 202, clientY: 202 });

    expect(track.style.transform).toBe('');

    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 300, clientY: 220 });

    // A sideways swipe moves the row of images, and stays on its line.
    expect(track.style.transform).toBe('translateX(100px)');
    expect(stage.style.transform).toBe('');
    expect(dialog).not.toHaveAttribute('data-pulling');

    // Other pointers are ignored.
    fireEvent.pointerMove(dialog, { pointerId: 2, clientX: 0, clientY: 0 });
    fireEvent.pointerUp(dialog, { pointerId: 2 });

    expect(track.style.transform).toBe('translateX(100px)');

    fireEvent.pointerCancel(dialog, { pointerId: 1 });

    expect(track.style.transform).toBe('');
  });

  test('shows the images before and after, hidden from screen readers', async () => {
    await renderLightbox({ images: ['a.jpg', 'b.jpg', 'c.jpg'] });
    const track = screen.getByRole('img').parentElement!.parentElement!;
    const sources = [...track.querySelectorAll('img')].map((img) =>
      img.getAttribute('src'),
    );

    expect(sources).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(screen.getAllByRole('img')).toHaveLength(1);
  });

  test('after a swipe the new image slides in from where it was', async () => {
    const { dialog, rerender, onImageChange } = await renderLightbox();
    const track = screen.getByRole('img').parentElement!.parentElement!;
    const setProperty = vi.spyOn(track.style, 'setProperty');
    const transforms = () =>
      setProperty.mock.calls
        .filter(([name]) => name === 'transform')
        .map(([, value]) => value);

    // jsdom has no layout, so the next image is only the 16px gap away.
    swipe(dialog, { x: -100 });

    expect(onImageChange).toHaveBeenLastCalledWith(2);

    rerender({ currentImage: 2 });

    expect(transforms()).toContain('translateX(-84px)');
    expect(track.style.transform).toBe('');

    setProperty.mockClear();
    swipe(dialog, { x: 100 });
    rerender({ currentImage: 1 });

    expect(transforms()).toContain('translateX(84px)');

    // A swipe the parent did not follow does not slide a later change.
    swipe(dialog, { x: -100 });
    setProperty.mockClear();
    await userEvent.keyboard('{ArrowRight}');
    rerender({ currentImage: 2 });

    expect(transforms()).toEqual([]);
  });

  test('the new image starts sliding at the speed of the finger', async () => {
    const { dialog, rerender } = await renderLightbox();
    const track = screen.getByRole('img').parentElement!.parentElement!;
    Object.defineProperty(track, 'offsetWidth', { value: 400 });
    const setProperty = vi.spyOn(track.style, 'setProperty');
    const lastTransition = () =>
      setProperty.mock.calls
        .filter(([name]) => name === 'transition')
        .at(-1)?.[1];

    const swipeLeft = (waitBeforeRelease: number) => {
      fireEvent.pointerDown(dialog, {
        pointerId: 1,
        isPrimary: true,
        clientX: 200,
        clientY: 200,
      });
      for (const x of [150, 100]) {
        now += 10;
        fireEvent.pointerMove(dialog, {
          pointerId: 1,
          clientX: x,
          clientY: 200,
        });
      }
      now += waitBeforeRelease;
      fireEvent.pointerUp(dialog, { pointerId: 1, clientX: 100, clientY: 200 });
    };

    // Let go while moving 5px per ms: the curve starts steep.
    swipeLeft(10);
    rerender({ currentImage: 2 });

    expect(lastTransition()).toMatch(
      /^transform 300ms cubic-bezier\(0\.23\d, 1\.000, 0\.3, 1\)$/,
    );

    // Let go after the finger stopped: the curve starts flat.
    swipeLeft(500);
    rerender({ currentImage: 0 });

    expect(lastTransition()).toBe(
      'transform 300ms cubic-bezier(0.330, 0.000, 0.3, 1)',
    );
  });

  test('pulling down moves the image freely, shrinks it and hides the buttons', async () => {
    const { dialog, onClose } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    fireEvent.pointerDown(dialog, {
      pointerId: 1,
      isPrimary: true,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 200, clientY: 350 });

    expect(stage.style.transform).toBe('translate(0px, 150px) scale(0.875)');
    expect(dialog).toHaveAttribute('data-pulling');

    // Stays a pull for the rest of the gesture, and follows sideways too.
    fireEvent.pointerMove(dialog, { pointerId: 1, clientX: 260, clientY: 260 });

    expect(stage.style.transform).toBe('translate(60px, 60px) scale(0.95)');

    // Short of the threshold, it springs back.
    now += 1000;
    fireEvent.pointerUp(dialog, { pointerId: 1, clientX: 260, clientY: 260 });

    expect(stage.style.transform).toBe('');
    expect(dialog).not.toHaveAttribute('data-pulling');
    expect(onClose).not.toHaveBeenCalled();
  });

  test('swipe down closes after the image flies out', async () => {
    const { onClose, dialog, rerender } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    swipe(dialog, { y: 50 });

    expect(onClose).not.toHaveBeenCalled();

    swipe(dialog, { y: 150 });

    expect(dialog).toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toMatch(/^translate\(0px, \d+px\)/);
    expect(onClose).not.toHaveBeenCalled();

    // A new swipe while it flies out does nothing.
    swipe(dialog, { y: 150 });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    // The dialog stays visible for a moment while it closes. The image
    // must stay out there, not spring back first.
    const flownOut = stage.style.transform;
    rerender({ open: false });

    expect(dialog).toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toBe(flownOut);

    // It is back in place the next time it opens.
    rerender({ open: true });

    expect(dialog).not.toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toBe('');
  });

  test('swipe up closes too, and at once with reduced motion', async () => {
    const { onClose, dialog } = await renderLightbox();

    mockReducedMotion();
    swipe(dialog, { y: -150 });

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('when the parent keeps it open, the image comes back', async () => {
    const { onClose, dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    swipe(dialog, { y: 150 });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
    // A parent that closes it a bit later, like after a route change,
    // does not see the image come back first.
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect(dialog).toHaveAttribute('data-dismissing');

    await waitFor(() => expect(dialog).not.toHaveAttribute('data-dismissing'));

    expect(stage.style.transform).toBe('');

    // And it can be pulled again.
    swipe(dialog, { y: 150 });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });

  test('Android Back does not dismiss twice while the image flies out', async () => {
    const back = mockBack();
    const { onClose, dialog } = await renderLightbox();

    swipe(dialog, { y: 150 });

    expect(dialog).toHaveAttribute('data-dismissing');
    expect(back.active.size).toBe(1);

    back.press();

    expect(onClose).not.toHaveBeenCalled();

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));
  });

  test('the hidden buttons and keys do nothing while the image flies out', async () => {
    const { onClose, onImageChange, dialog } = await renderLightbox();
    const next = screen.getByRole('button', { name: 'Next image' });

    swipe(dialog, { y: 150 });

    expect(dialog).toHaveAttribute('data-dismissing');

    fireEvent.click(next);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    fireEvent.click(dialog);
    act(() => next.focus());
    await userEvent.keyboard('{ArrowRight}{Enter}{Escape}');
    await userEvent.click(document.body);

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    // Only the fly-out asks to close.
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    // When the parent keeps it open, the buttons work again.
    await waitFor(() => expect(dialog).not.toHaveAttribute('data-dismissing'));
    await userEvent.click(next);

    expect(onImageChange).toHaveBeenLastCalledWith(2);
  });

  test('with reduced motion, a kept-open lightbox is put back at once', async () => {
    const { onClose, dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    mockReducedMotion();
    swipe(dialog, { y: 150 });

    expect(onClose).toHaveBeenCalledTimes(1);
    expect(stage.style.transform).toBe('');
    expect(dialog).not.toHaveAttribute('data-pulling');
  });

  test('closing during the fly-out does not call onClose again', async () => {
    const { onClose, dialog, rerender } = await renderLightbox();

    swipe(dialog, { y: 150 });
    rerender({ open: false });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));

    expect(onClose).not.toHaveBeenCalled();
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

describe('<ImageLightbox /> thumbnails', () => {
  test('shows a thumbnail for each image, and marks the current one', async () => {
    await renderLightbox({
      images: [
        'a.jpg',
        { src: 'b.jpg', alt: 'A blanket', thumbnail: 'b-small.jpg' },
        'c.jpg',
      ],
    });

    const strip = screen.getByRole('toolbar', { name: 'Images' });
    const thumbnails = within(strip).getAllByRole('button');

    expect(
      thumbnails.map((button) => button.getAttribute('aria-label')),
    ).toEqual(['Image 1 of 3', 'A blanket', 'Image 3 of 3']);
    expect(thumbnails[1]).toHaveAttribute('aria-current', 'true');
    expect(thumbnails[0]).not.toHaveAttribute('aria-current');
    // Only the current thumbnail is in the tab order.
    expect(thumbnails.map((button) => button.tabIndex)).toEqual([-1, 0, -1]);
    expect(thumbnails[0].querySelector('img')).toHaveAttribute('src', 'a.jpg');
    expect(thumbnails[1].querySelector('img')).toHaveAttribute(
      'src',
      'b-small.jpg',
    );
  });

  test('a click on a thumbnail shows that image', async () => {
    const { onImageChange, onClose } = await renderLightbox();

    await userEvent.click(screen.getByRole('button', { name: 'Image 3 of 3' }));

    expect(onImageChange).toHaveBeenLastCalledWith(2);
    expect(onClose).not.toHaveBeenCalled();
  });

  test('can be turned off', async () => {
    await renderLightbox({ thumbnails: false });

    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  test('keeps the current thumbnail in the middle of the strip', async () => {
    const { rerender } = await renderLightbox({ currentImage: 0 });
    const strip = screen.getByRole('toolbar');
    const third = within(strip).getAllByRole('button')[2];
    Object.defineProperty(strip, 'clientWidth', { value: 300 });
    Object.defineProperty(third, 'offsetLeft', { value: 400 });
    Object.defineProperty(third, 'offsetWidth', { value: 60 });

    rerender({ currentImage: 2 });

    expect(scrollTo).toHaveBeenLastCalledWith({
      left: 280,
      behavior: 'smooth',
    });

    // No smooth scrolling with reduced motion.
    mockReducedMotion();
    rerender({ currentImage: 1 });

    expect(scrollTo).toHaveBeenLastCalledWith(
      expect.objectContaining({ behavior: 'instant' }),
    );
  });

  test('jumps to the current thumbnail when the strip gets a size', async () => {
    const callbacks: (() => void)[] = [];
    const original = globalThis.ResizeObserver;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }

        observe() {}
        disconnect() {}
      },
    );
    try {
      await renderLightbox();
      scrollTo.mockClear();
      act(() => callbacks.forEach((callback) => callback()));

      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' }),
      );
    } finally {
      vi.stubGlobal('ResizeObserver', original);
    }
  });

  test('arrow keys on a thumbnail move focus with the image', async () => {
    const { onImageChange, rerender } = await renderLightbox();
    const thumbnails = within(screen.getByRole('toolbar')).getAllByRole(
      'button',
    );

    act(() => thumbnails[1].focus());
    await userEvent.keyboard('{ArrowRight}');

    expect(onImageChange).toHaveBeenLastCalledWith(2);

    rerender({ currentImage: 2 });

    expect(thumbnails[2]).toHaveFocus();
  });

  test('a swipe on the strip scrolls it, and does not change image', async () => {
    const { onImageChange, onClose, dialog } = await renderLightbox();

    swipe(dialog, { x: -150, target: screen.getByRole('toolbar') });
    swipe(dialog, { y: 150, target: screen.getByRole('toolbar') });

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });
});

test('<ImageLightbox /> leaves keys to fields and to content that used them', async () => {
  const { onImageChange } = await renderLightbox({
    images: [
      'a.jpg',
      {
        src: 'b.jpg',
        caption: (
          <>
            <input aria-label="Note" />
            <button
              type="button"
              onKeyDown={(event) =>
                event.key === 'End' && event.preventDefault()
              }
            >
              Own keys
            </button>
          </>
        ),
      },
    ],
  });

  await userEvent.click(screen.getByRole('textbox', { name: 'Note' }));
  await userEvent.keyboard('{Home}{ArrowLeft}');

  expect(onImageChange).not.toHaveBeenCalled();

  act(() => screen.getByRole('button', { name: 'Own keys' }).focus());
  await userEvent.keyboard('{End}');

  expect(onImageChange).not.toHaveBeenCalled();

  await userEvent.keyboard('{Home}');

  expect(onImageChange).toHaveBeenLastCalledWith(0);
});

test('<ImageLightbox /> names a thumbnail when the alt text is empty', async () => {
  await renderLightbox({
    images: ['a.jpg', { src: 'b.jpg', alt: '', caption: 'Shown in text' }],
  });

  expect(screen.getByRole('button', { name: 'Image 2 of 2' })).toHaveAttribute(
    'aria-current',
    'true',
  );

  // The big image keeps the empty alt text it was given.
  const image = screen.getByText('Shown in text').parentElement!.firstChild;

  expect(image).toHaveAttribute('src', 'b.jpg');
  expect(image).toHaveAttribute('alt', '');
});

test('<ImageLightbox /> renders the thumbnails only while open', async () => {
  const props = {
    onClose: () => {},
    onImageChange: () => {},
    images: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'],
  };
  const { rerender } = render(
    <ImageLightbox {...props} open={false} currentImage={0} />,
  );

  expect(document.querySelectorAll('img[loading="lazy"]')).toHaveLength(0);

  rerender(<ImageLightbox {...props} open currentImage={2} />);
  const strip = await screen.findByRole('toolbar');

  expect(within(strip).getAllByRole('button')).toHaveLength(4);
  expect(
    within(strip).getByRole('button', { name: 'Image 3 of 4' }),
  ).toHaveAttribute('aria-current', 'true');

  rerender(<ImageLightbox {...props} open={false} currentImage={2} />);
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

  expect(document.querySelectorAll('img[loading="lazy"]')).toHaveLength(0);
});

test('<ImageLightbox /> keeps the thumbnails while it fades out', async () => {
  const { dialog, rerender } = await renderLightbox();
  // jsdom has no CSS, so give the dialog a transition like in a browser.
  dialog.style.transition = 'opacity 200ms';
  rerender({ open: true });

  rerender({ open: false });
  await waitFor(() => expect(dialog).toHaveAttribute('data-leave'));

  expect(screen.getByRole('toolbar', { hidden: true })).toBeInTheDocument();

  fireEvent.transitionEnd(dialog);
  await waitFor(() =>
    expect(screen.queryByRole('toolbar', { hidden: true })).toBeNull(),
  );
});

describe('<ImageLightbox zoom />', () => {
  // jsdom has no layout. The image is 300 × 400 at fit size, in a view of
  // 400 × 600 at the top left of the screen, so its middle is at 200, 300.
  // Twice as big, the image can move 100px each way.
  function mockLayout(
    viewWidth = 400,
    viewHeight = 600,
    imageWidth = 300,
    imageHeight = 400,
  ) {
    const image = screen.getByRole('img');
    const viewport = image.parentElement!.parentElement!.parentElement!;
    Object.defineProperties(image, {
      offsetWidth: { configurable: true, value: imageWidth },
      offsetHeight: { configurable: true, value: imageHeight },
    });
    Object.defineProperties(viewport, {
      clientWidth: { configurable: true, value: viewWidth },
      clientHeight: { configurable: true, value: viewHeight },
    });
    viewport.getBoundingClientRect = () =>
      ({
        left: 0,
        top: 0,
        width: viewWidth,
        height: viewHeight,
      }) as DOMRect;
    return { image, viewport };
  }

  // The zoom from the inline transform. jsdom writes `translate(5px)` for
  // `translate(5px, 0px)`.
  function zoomOf(image: HTMLElement) {
    const match =
      /^translate\((-?[\d.]+)px(?:, (-?[\d.]+)px)?\) scale\(([\d.]+)\)$/.exec(
        image.style.transform,
      );
    if (match == null) {
      expect(image.style.transform).toBe('');

      return { x: 0, y: 0, scale: 1 };
    }
    return {
      x: Number(match[1]),
      y: Number(match[2] ?? 0),
      scale: Number(match[3]),
    };
  }

  async function renderZoom(
    options: Parameters<typeof renderLightbox>[0] = {},
  ) {
    const result = await renderLightbox({ zoom: true, ...options });
    return { ...result, ...mockLayout() };
  }

  const pointer =
    (type: 'pointerDown' | 'pointerMove' | 'pointerUp' | 'pointerCancel') =>
    (target: HTMLElement, pointerId: number, clientX = 0, clientY = 0) =>
      fireEvent[type](target, {
        pointerId,
        isPrimary: pointerId === 1,
        clientX,
        clientY,
      });
  const down = pointer('pointerDown');
  const move = pointer('pointerMove');
  const up = pointer('pointerUp');
  const cancel = pointer('pointerCancel');

  function tap(target: HTMLElement, x: number, y: number) {
    down(target, 1, x, y);
    now += 50;
    up(target, 1, x, y);
  }

  const zoomLevel = () =>
    screen.getByRole('button', { name: /^Reset zoom/ }).textContent;

  test('is off by default', async () => {
    await renderLightbox();
    const image = screen.getByRole('img');

    expect(screen.queryByRole('group', { name: 'Zoom' })).toBeNull();

    tap(image, 200, 300);
    now += 100;
    tap(image, 200, 300);

    expect(image.style.transform).toBe('');
  });

  test('the buttons zoom in and out around the middle, and show the zoom', async () => {
    const user = userEvent.setup();
    const { image } = await renderZoom();
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    const zoomOut = screen.getByRole('button', { name: 'Zoom out' });

    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Reset zoom (100%)' }));
    expect(zoomOut).toHaveAttribute('aria-disabled', 'true');

    await user.click(zoomIn);

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 2 });
    // It animates.
    expect(image.style.getPropertyValue('--ImageLightbox-zoom-duration')).toBe(
      '',
    );
    expect(zoomLevel()).toBe('200%');
    expect(zoomOut).not.toHaveAttribute('aria-disabled');

    await user.click(zoomIn);
    await user.click(zoomIn);

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 4 });
    expect(zoomIn).toHaveAttribute('aria-disabled', 'true');

    await user.click(zoomOut);

    expect(zoomLevel()).toBe('200%');

    // Focus stays on the button, also when it can not zoom out further.
    await user.click(zoomOut);

    expect(image.style.transform).toBe('');
    expect(zoomOut).toHaveFocus();
    expect(screen.getByRole('dialog')).not.toHaveAttribute('data-zoomed');

    await user.click(zoomIn);

    expect(screen.getByRole('dialog')).toHaveAttribute('data-zoomed');

    await user.click(screen.getByRole('button', { name: 'Reset zoom (200%)' }));

    expect(image.style.transform).toBe('');
    expect(zoomLevel()).toBe('100%');
  });

  test('the + - and 0 keys zoom, and Ctrl with + is left to the browser', async () => {
    const user = userEvent.setup();
    const { image, dialog } = await renderZoom();

    await user.keyboard('+');

    expect(zoomLevel()).toBe('200%');

    await user.keyboard('=');

    expect(zoomLevel()).toBe('400%');

    await user.keyboard('-');

    expect(zoomLevel()).toBe('200%');

    await user.keyboard('0');

    expect(image.style.transform).toBe('');

    // Shift is often needed to type +.
    await user.keyboard('{Shift>}+{/Shift}');

    expect(zoomLevel()).toBe('200%');

    await user.keyboard('0');

    expect(fireEvent.keyDown(dialog, { key: '+', ctrlKey: true })).toBe(true);
    expect(zoomLevel()).toBe('100%');
  });

  test('arrow keys move a zoomed image, and change image at fit size', async () => {
    const user = userEvent.setup();
    const { image, onImageChange } = await renderZoom();
    await user.keyboard('+');

    await user.keyboard('{ArrowRight}');

    expect(zoomOf(image)).toEqual({ x: -100, y: 0, scale: 2 });

    // It stays inside the edge.
    await user.keyboard('{ArrowRight}');

    expect(zoomOf(image)).toEqual({ x: -100, y: 0, scale: 2 });

    await user.keyboard('{ArrowUp}');

    expect(zoomOf(image)).toEqual({ x: -100, y: 100, scale: 2 });

    // A quarter of the view, 150px down, but only 100px fit.
    await user.keyboard('{ArrowLeft}{ArrowDown}');

    expect(zoomOf(image)).toEqual({ x: 0, y: -50, scale: 2 });
    expect(onImageChange).not.toHaveBeenCalled();

    // Home and End still change image.
    await user.keyboard('{End}');

    expect(onImageChange).toHaveBeenLastCalledWith(2);

    await user.keyboard('0{ArrowRight}');

    expect(onImageChange).toHaveBeenLastCalledWith(2);
    expect(image.style.transform).toBe('');
  });

  test('a double-tap zooms in on that spot, and another one back to fit', async () => {
    const { image, onClose } = await renderZoom();

    tap(image, 250, 300);
    now += 200;
    tap(image, 250, 300);

    // The tapped spot, 50px right of the middle, stays under the finger.
    expect(zoomOf(image)).toEqual({ x: -50, y: 0, scale: 2 });
    expect(zoomLevel()).toBe('200%');

    now += 1000;
    tap(image, 200, 300);
    now += 100;
    tap(image, 210, 310);

    expect(image.style.transform).toBe('');
    expect(onClose).not.toHaveBeenCalled();
  });

  test('a sideways drag on a single image is not the first tap of a double-tap', async () => {
    const { image } = await renderZoom({ images: ['a.jpg'], currentImage: 0 });
    mockLayout();

    down(image, 1, 100, 300);
    move(image, 1, 200, 300);
    up(image, 1, 200, 300);
    now += 100;
    tap(image, 200, 300);

    expect(image.style.transform).toBe('');

    now += 100;
    tap(image, 200, 300);

    expect(zoomOf(image).scale).toBe(2);
  });

  test('slow taps, taps far apart and taps next to the image do not zoom', async () => {
    const { image, dialog } = await renderZoom();

    tap(image, 200, 300);
    now += 400;
    tap(image, 200, 300);

    expect(image.style.transform).toBe('');

    now += 1000;
    tap(image, 200, 300);
    now += 100;
    tap(image, 260, 300);

    expect(image.style.transform).toBe('');

    now += 1000;
    tap(dialog, 200, 300);
    now += 100;
    tap(dialog, 200, 300);

    expect(image.style.transform).toBe('');

    // A drag is not a tap.
    now += 1000;
    tap(image, 200, 300);
    now += 100;
    down(image, 1, 200, 300);
    move(image, 1, 200, 330);
    up(image, 1, 200, 330);

    expect(image.style.transform).toBe('');
  });

  test('a pinch zooms around the point between the fingers', async () => {
    const { image, dialog, onImageChange, onClose } = await renderZoom();

    down(image, 1, 150, 300);
    down(image, 2, 250, 300);
    move(image, 2, 350, 300);

    // Twice as far apart, and the middle moved 50px to the right.
    expect(zoomOf(image)).toEqual({ x: 50, y: 0, scale: 2 });
    expect(image.style.getPropertyValue('--ImageLightbox-zoom-duration')).toBe(
      '0s',
    );
    // It still fades in when it loads.
    expect(image.style.transition).toBe('');
    expect(dialog).toHaveAttribute('data-zoomed');

    // Lifting one finger: the other one moves the image.
    up(image, 1, 150, 300);
    move(image, 2, 300, 280);

    expect(zoomOf(image)).toEqual({ x: 0, y: -20, scale: 2 });

    up(image, 2, 300, 280);

    expect(zoomLevel()).toBe('200%');

    // Pinching in goes back to fit, and no further.
    down(image, 1, 100, 300);
    down(image, 2, 300, 300);
    move(image, 1, 190, 300);
    move(image, 2, 210, 300);

    expect(image.style.transform).toBe('');

    up(image, 1);
    up(image, 2);

    expect(zoomLevel()).toBe('100%');

    // Two fingers on the same spot have no distance to compare with.
    down(image, 1, 200, 300);
    down(image, 2, 200, 300);
    move(image, 2, 300, 300);

    expect(image.style.transform).toBe('');

    up(image, 1);
    up(image, 2);

    fireEvent.click(dialog);

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('a pinch keeps the spot between the fingers on a narrow image', async () => {
    const { image } = await renderZoom();

    // 60px left of the middle. At first the image is narrower than the
    // view, so it stays in the middle.
    down(image, 1, 90, 300);
    down(image, 2, 190, 300);
    move(image, 1, 80, 300);
    move(image, 2, 200, 300);

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 1.2 });

    // A third finger changes nothing.
    fireEvent.pointerDown(image, {
      pointerId: 3,
      isPrimary: false,
      clientX: 0,
      clientY: 0,
    });
    move(image, 1, 40, 300);
    move(image, 2, 240, 300);

    // Twice as big, the spot is back under the fingers.
    expect(zoomOf(image)).toEqual({ x: 60, y: 0, scale: 2 });
  });

  test('a pinch that goes on after the image changed starts at fit size, with its edges', async () => {
    const callbacks: (() => void)[] = [];
    const original = globalThis.ResizeObserver;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }

        observe() {}
        disconnect() {}
      },
    );
    try {
      const { image, rerender } = await renderZoom();

      down(image, 1, 150, 300);
      down(image, 2, 250, 300);
      move(image, 2, 350, 300);

      expect(zoomOf(image).scale).toBe(2);

      // A landscape photo of 400 × 100 that is already loaded.
      mockLayout(400, 600, 400, 100);
      rerender({ currentImage: 2 });

      expect(image.style.transform).toBe('');

      // 1.1 times as far apart, and the middle 160px lower. At 1.1 the
      // photo is still lower than the view, so it stays in the middle.
      move(image, 1, 150, 620);
      move(image, 2, 370, 620);

      expect(zoomOf(image)).toEqual({ x: 5, y: 0, scale: 1.1 });

      // A photo that loads during the pinch gets its edges when it has its
      // size.
      mockLayout(400, 600, 0, 0);
      rerender({ currentImage: 0 });
      mockLayout(400, 600, 300, 400);
      act(() => callbacks.forEach((callback) => callback()));
      move(image, 2, 590, 620);

      // 440 / 220 = twice as big. The middle went 320px down from the
      // middle of the view, but the 600 × 800 image may only move 100px.
      expect(zoomOf(image)).toEqual({ x: 50, y: -100, scale: 2 });

      up(image, 1);
      up(image, 2);
    } finally {
      vi.stubGlobal('ResizeObserver', original);
    }
  });

  test('two fingers that move together do not zoom', async () => {
    const user = userEvent.setup();
    const { image } = await renderZoom();

    // The browser sends one finger at a time, so they are apart by 85px and
    // then 100px again. At fit size the closer step can not zoom out.
    const moveTogether = (dx: number) => {
      down(image, 1, 150, 300);
      down(image, 2, 250, 300);
      for (let step = 1; step <= 4; step++) {
        move(image, 1, 150 + dx * step, 300);
        move(image, 2, 250 + dx * step, 300);
      }
      up(image, 1);
      up(image, 2);
    };

    for (const dx of [-15, 15]) {
      moveTogether(dx);

      expect(zoomOf(image).scale).toBe(1);
    }

    // At the largest zoom the wider step can not zoom in.
    await user.keyboard('++');
    for (const dx of [-15, 15]) {
      moveTogether(dx);

      expect(zoomOf(image).scale).toBe(4);
    }
  });

  test('a pinch can start with a finger on a button', async () => {
    const user = userEvent.setup();
    const { image, onImageChange } = await renderZoom();
    const next = screen.getByRole('button', { name: 'Next image' });

    down(next, 1, 380, 300);
    fireEvent.pointerDown(image, {
      pointerId: 2,
      isPrimary: false,
      clientX: 280,
      clientY: 300,
    });
    move(image, 2, 180, 300);

    // 200 / 100 = twice as big.
    expect(zoomOf(image).scale).toBe(2);

    up(next, 1, 380, 300);
    up(image, 2, 180, 300);
    // The click the browser may make from the finger on the button.
    fireEvent.click(next, { detail: 1 });

    expect(onImageChange).not.toHaveBeenCalled();

    // A finger on a button alone does not move a zoomed image, and the
    // tap works at once.
    const zoomed = zoomOf(image);
    down(next, 1, 380, 300);
    move(next, 1, 300, 300);

    expect(zoomOf(image)).toEqual(zoomed);

    up(next, 1, 300, 300);
    await user.click(next);

    expect(onImageChange).toHaveBeenCalledTimes(1);

    // A finger on a button, while the first one is outside the lightbox, is
    // not a finger of a pinch.
    await user.keyboard('0');
    const other = { isPrimary: false, clientY: 300 };
    fireEvent.pointerDown(next, { ...other, pointerId: 7, clientX: 380 });
    fireEvent.pointerDown(image, { ...other, pointerId: 8, clientX: 280 });
    move(image, 8, 100, 300);

    expect(image.style.transform).toBe('');
  });

  test('a new tap right after a pinch works, like on Close', async () => {
    const user = userEvent.setup();
    const { image, onClose } = await renderZoom();

    down(image, 1, 150, 300);
    down(image, 2, 250, 300);
    move(image, 2, 350, 300);
    up(image, 1);
    up(image, 2);
    await user.click(screen.getByRole('button', { name: 'Close' }));

    expect(onClose).toHaveBeenCalled();
  });

  test('zoom keys and the wheel do nothing while the image flies out', async () => {
    const user = userEvent.setup();
    const { image, dialog, viewport } = await renderZoom();
    swipe(dialog, { y: 150 });

    expect(dialog).toHaveAttribute('data-dismissing');

    await user.keyboard('+');

    expect(fireEvent.wheel(viewport, { ctrlKey: true, deltaY: -50 })).toBe(
      true,
    );
    expect(image.style.transform).toBe('');
  });

  test('the finger left after a pinch at fit size does not swipe or close', async () => {
    const { image, onImageChange, onClose } = await renderZoom();
    const stage = image.parentElement!;
    const track = stage.parentElement!;

    down(image, 1, 150, 300);
    down(image, 2, 250, 300);
    move(image, 2, 260, 300);
    move(image, 2, 250, 300);
    up(image, 2, 250, 300);
    for (const [x, y] of [
      [100, 300],
      [-200, 300],
      [-200, 700],
    ]) {
      move(image, 1, x, y);
    }

    expect(track.style.transform).toBe('');
    expect(stage.style.transform).toBe('');

    now += 50;
    up(image, 1, -200, 700);

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    expect(image.style.transform).toBe('');
  });

  test('a second finger on a button is part of the pinch, in both orders', async () => {
    const user = userEvent.setup();
    const { image, dialog, onImageChange, onClose } = await renderZoom();
    const next = screen.getByRole('button', { name: 'Next image' });
    const track = image.parentElement!.parentElement!;

    for (const lastUp of [next, image]) {
      down(image, 1, 200, 300);
      fireEvent.pointerDown(next, {
        pointerId: 2,
        isPrimary: false,
        clientX: 380,
        clientY: 300,
      });
      move(image, 1, 120, 300);
      move(image, 1, 120, 450);

      expect(track.style.transform).toBe('');
      expect(dialog).not.toHaveAttribute('data-pulling');

      if (lastUp === next) {
        up(image, 1, 120, 450);
        up(next, 2, 380, 300);
      } else {
        up(next, 2, 380, 300);
        up(image, 1, 120, 450);
      }
      // The click the browser may make on the button is ignored.
      fireEvent.click(next, { detail: 1 });
      now += 1000;
    }

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();

    // A tap on the button, and Enter on it, still work.
    await user.click(next);

    expect(onImageChange).toHaveBeenCalledTimes(1);

    down(image, 1, 200, 300);
    down(image, 2, 300, 300);
    up(image, 1);
    up(image, 2);
    next.focus();
    await user.keyboard('{Enter}');

    expect(onImageChange).toHaveBeenCalledTimes(2);
  });

  test('a second finger stops a swipe or a pull', async () => {
    const { image, dialog, onImageChange, onClose } = await renderZoom();
    const stage = image.parentElement!;
    const track = stage.parentElement!;

    down(image, 1, 200, 300);
    move(image, 1, 100, 300);

    expect(track.style.transform).toBe('translateX(-100px)');

    down(image, 2, 240, 300);

    expect(track.style.transform).toBe('');

    // The pinch starts from where the first finger is now, 140px from the
    // second, and not from where it touched down.
    move(image, 1, 99, 300);

    expect(zoomOf(image).scale).toBeCloseTo(141 / 140);

    // 210px apart: 1.5 times as far as when the pinch started. The spot
    // between the fingers follows their middle, which moved left.
    move(image, 1, 30, 300);

    expect(zoomOf(image)).toEqual({
      x: expect.closeTo(-20, 0),
      y: 0,
      scale: expect.closeTo(1.5),
    });

    up(image, 1, 30, 300);
    up(image, 2, 240, 300);

    expect(onImageChange).not.toHaveBeenCalled();

    await userEvent.keyboard('0');

    down(image, 1, 200, 300);
    move(image, 1, 200, 500);

    expect(dialog).toHaveAttribute('data-pulling');

    down(image, 2, 300, 300);

    expect(dialog).not.toHaveAttribute('data-pulling');

    up(image, 1, 200, 500);
    up(image, 2, 300, 300);

    expect(onClose).not.toHaveBeenCalled();
  });

  test('a cancelled pinch keeps its zoom, and a new drag moves the image', async () => {
    const { image, onImageChange, onClose } = await renderZoom();

    down(image, 1, 150, 300);
    down(image, 2, 250, 300);
    move(image, 2, 350, 300);
    cancel(image, 1);
    cancel(image, 2);

    expect(zoomOf(image)).toEqual({ x: 50, y: 0, scale: 2 });
    expect(zoomLevel()).toBe('200%');

    down(image, 1, 200, 300);
    move(image, 1, 150, 300);
    up(image, 1, 150, 300);

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 2 });
    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('a zoomed image follows a drag inside its edges, and does not swipe or close', async () => {
    const user = userEvent.setup();
    const { image, dialog, onImageChange, onClose } = await renderZoom();
    await user.click(screen.getByRole('button', { name: 'Zoom in' }));

    // A tap that moves a little does not move the image.
    down(image, 1, 200, 300);
    move(image, 1, 205, 300);

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 2 });

    // Once it moves more, the image follows from where the finger started.
    move(image, 1, 230, 300);

    expect(zoomOf(image)).toEqual({ x: 30, y: 0, scale: 2 });

    move(image, 1, 600, 1000);

    expect(zoomOf(image)).toEqual({ x: 100, y: 100, scale: 2 });

    // Back the other way, it follows at once.
    move(image, 1, 590, 1000);

    expect(zoomOf(image)).toEqual({ x: 90, y: 100, scale: 2 });

    now += 10;
    up(image, 1, 590, 1000);

    // The click after the drag does not close it.
    fireEvent.click(dialog);

    expect(onImageChange).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  test('forgets a finger the browser never lifted', async () => {
    const { image, onImageChange } = await renderZoom();

    down(image, 1, 200, 300);
    // The next touch starts with a new primary pointer.
    fireEvent.pointerDown(image, {
      pointerId: 5,
      isPrimary: true,
      clientX: 200,
      clientY: 300,
    });
    move(image, 5, 50, 300);
    up(image, 5, 50, 300);

    expect(image.style.transform).toBe('');
    expect(onImageChange).toHaveBeenLastCalledWith(2);
  });

  test('turning zoom off goes back to fit, and swipes work again', async () => {
    const user = userEvent.setup();
    const { image, dialog, rerender, onImageChange, onClose } =
      await renderZoom();
    await user.keyboard('+');
    // A finger is still down.
    down(image, 1, 200, 300);

    rerender({ zoom: false });

    expect(image.style.transform).toBe('');
    expect(dialog).not.toHaveAttribute('data-zoomed');
    expect(screen.queryByRole('group', { name: 'Zoom' })).toBeNull();

    up(image, 1, 200, 300);

    swipe(dialog, { x: -100 });

    expect(onImageChange).toHaveBeenLastCalledWith(2);

    mockReducedMotion();
    swipe(dialog, { y: 150 });

    expect(onClose).toHaveBeenCalled();
  });

  test('starts at fit size for a new image, and when it opens again', async () => {
    const user = userEvent.setup();
    const { image, dialog, rerender } = await renderZoom();

    await user.keyboard('+');
    rerender({ currentImage: 2 });

    expect(image.style.transform).toBe('');
    expect(zoomLevel()).toBe('100%');
    expect(dialog).not.toHaveAttribute('data-zoomed');

    await user.keyboard('+');
    rerender({ images: ['a.jpg', 'new.jpg', 'c.jpg'], currentImage: 2 });

    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 2 });

    rerender({ images: ['a.jpg', 'new.jpg', 'other.jpg'], currentImage: 2 });

    expect(image.style.transform).toBe('');

    await user.keyboard('+');
    rerender({
      images: ['a.jpg', 'new.jpg', 'other.jpg'],
      currentImage: 2,
      open: false,
    });

    // Not while it fades out.
    expect(zoomOf(image)).toEqual({ x: 0, y: 0, scale: 2 });

    rerender({
      images: ['a.jpg', 'new.jpg', 'other.jpg'],
      currentImage: 2,
      open: true,
    });

    expect(screen.getByRole('img').style.transform).toBe('');
  });

  test('stops watching for zoom while closed and resumes on reopen', async () => {
    const original = globalThis.ResizeObserver;
    const observed = new Set<Element>();
    vi.stubGlobal(
      'ResizeObserver',
      class {
        targets = new Set<Element>();

        observe(target: Element) {
          observed.add(target);
          this.targets.add(target);
        }

        disconnect() {
          for (const target of this.targets) {
            observed.delete(target);
          }
        }
      },
    );
    try {
      const { rerender, image, viewport } = await renderZoom();
      const pinch = (target: HTMLElement) =>
        fireEvent.wheel(target, { ctrlKey: true, deltaY: -50 });

      expect(observed.has(image)).toBe(true);
      expect(observed.has(viewport)).toBe(true);
      expect(pinch(viewport)).toBe(false);

      rerender({ open: false });
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());

      expect(observed.has(image)).toBe(false);
      expect(observed.has(viewport)).toBe(false);
      expect(pinch(viewport)).toBe(true);

      rerender({ open: true });
      await screen.findByRole('dialog');
      const reopened = mockLayout();

      expect(observed.has(reopened.image)).toBe(true);
      expect(observed.has(reopened.viewport)).toBe(true);
      expect(pinch(reopened.viewport)).toBe(false);
    } finally {
      vi.stubGlobal('ResizeObserver', original);
    }
  });

  test('Ctrl with the wheel zooms at the pointer, and the wheel moves a zoomed image', async () => {
    const { image, viewport } = await renderZoom();

    // At fit size the wheel is left alone.
    expect(fireEvent.wheel(viewport, { deltaY: 30 })).toBe(true);

    // A pinch on a trackpad. Big steps are limited.
    expect(
      fireEvent.wheel(viewport, {
        ctrlKey: true,
        deltaY: -500,
        clientX: 200,
        clientY: 300,
      }),
    ).toBe(false);
    expect(zoomOf(image)).toEqual({
      x: 0,
      y: 0,
      scale: expect.closeTo(Math.exp(0.5)),
    });
    // The buttons show it when the wheel stops.
    expect(zoomLevel()).toBe('100%');

    await waitFor(() => expect(zoomLevel()).toBe('165%'));

    expect(
      fireEvent.wheel(viewport, { deltaX: 10, deltaY: 20, ctrlKey: false }),
    ).toBe(false);
    expect(zoomOf(image)).toEqual({
      x: -10,
      y: -20,
      scale: expect.closeTo(Math.exp(0.5)),
    });

    // Lines, from some mice.
    fireEvent.wheel(viewport, { deltaX: 1, deltaMode: 1 });

    expect(zoomOf(image)).toEqual({
      x: -26,
      y: -20,
      scale: expect.closeTo(Math.exp(0.5)),
    });

    // Pages are the height of the view.
    fireEvent.wheel(viewport, { deltaX: 0.01, deltaMode: 2 });

    expect(zoomOf(image)).toEqual({
      x: -32,
      y: -20,
      scale: expect.closeTo(Math.exp(0.5)),
    });

    // An unknown unit counts as px.
    fireEvent.wheel(viewport, { deltaX: 2, deltaMode: 7 });

    expect(zoomOf(image)).toEqual({
      x: -34,
      y: -20,
      scale: expect.closeTo(Math.exp(0.5)),
    });
  });

  test('the wheel is left alone without zoom', async () => {
    await renderLightbox();
    const viewport =
      screen.getByRole('img').parentElement!.parentElement!.parentElement!;

    expect(fireEvent.wheel(viewport, { ctrlKey: true, deltaY: -50 })).toBe(
      true,
    );

    const gesture = new Event('gesturestart', { cancelable: true });
    viewport.dispatchEvent(gesture);

    expect(gesture.defaultPrevented).toBe(false);
  });

  test('stops Safari from zooming the page with a pinch', async () => {
    const { viewport } = await renderZoom();
    const gesture = new Event('gesturestart', { cancelable: true });
    viewport.dispatchEvent(gesture);

    expect(gesture.defaultPrevented).toBe(true);
  });

  test('keeps a zoomed image inside the view when the view changes size', async () => {
    const callbacks: (() => void)[] = [];
    const original = globalThis.ResizeObserver;
    vi.stubGlobal(
      'ResizeObserver',
      class {
        constructor(callback: () => void) {
          callbacks.push(callback);
        }

        observe() {}
        disconnect() {}
      },
    );
    try {
      const user = userEvent.setup();
      const { image } = await renderZoom();
      await user.keyboard('+{ArrowLeft}');

      expect(zoomOf(image)).toEqual({ x: 100, y: 0, scale: 2 });

      // Turned sideways: the image can move 60px less each way.
      mockLayout(520, 600);
      act(() => callbacks.forEach((callback) => callback()));

      expect(zoomOf(image)).toEqual({ x: 40, y: 0, scale: 2 });

      // A finger that is down when the size changes goes on with the new
      // edges.
      mockLayout(400, 600);
      down(image, 1, 200, 300);
      move(image, 1, 260, 300);

      expect(zoomOf(image)).toEqual({ x: 100, y: 0, scale: 2 });

      mockLayout(580, 600);
      act(() => callbacks.forEach((callback) => callback()));

      expect(zoomOf(image)).toEqual({ x: 10, y: 0, scale: 2 });

      move(image, 1, 300, 300);
      up(image, 1, 300, 300);

      expect(zoomOf(image)).toEqual({ x: 10, y: 0, scale: 2 });

      // A pinch too.
      down(image, 1, 150, 300);
      down(image, 2, 250, 300);
      mockLayout(400, 600);
      act(() => callbacks.forEach((callback) => callback()));
      move(image, 2, 252, 300);

      expect(zoomOf(image).x).toBeLessThanOrEqual(100);

      up(image, 1);
      up(image, 2);
    } finally {
      vi.stubGlobal('ResizeObserver', original);
    }
  });

  test('restores the lightbox if onClose throws during swipe-to-dismiss', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const failure = new Error('cannot close');
    try {
      render(
        <ImageLightbox
          open
          images={[{ src: 'a.jpg', alt: 'A' }]}
          currentImage={0}
          onImageChange={() => {}}
          onClose={() => {
            throw failure;
          }}
        />,
      );
      const dialog = await screen.findByRole('dialog');
      swipe(dialog, { y: 150 });

      expect(dialog).toHaveAttribute('data-dismissing');

      expect(() => {
        act(() => {
          vi.advanceTimersByTime(250);
        });
      }).toThrow(failure);

      act(() => {
        vi.advanceTimersByTime(600);
      });

      expect(dialog).not.toHaveAttribute('data-dismissing');
    } finally {
      vi.useRealTimers();
    }
  });
});
