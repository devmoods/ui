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

async function renderLightbox({
  images = ['a.jpg', 'b.jpg', 'c.jpg'] as ImageLightboxProps['images'],
  currentImage = 1,
  thumbnails = undefined as boolean | undefined,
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
