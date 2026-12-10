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
  const { rerender, unmount } = render(element());
  const dialog = screen.getByRole('dialog');
  // The dialog takes focus after the next paint.
  await waitFor(() =>
    expect(dialog.contains(document.activeElement)).toBe(true),
  );
  return {
    onClose,
    onImageChange,
    dialog,
    unmount,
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
  test('renders accessible dialog, counter, alt text, captions, preloaded neighbors, and single-image layout', async () => {
    // 1. Default multi-image state: name, counter, alt fallback, preloaded neighbors hidden from AT.
    const first = await renderLightbox({ images: ['a.jpg', 'b.jpg', 'c.jpg'] });
    expect(first.dialog).toHaveAccessibleName('Image viewer');
    expect(screen.getByRole('img')).toHaveAttribute('alt', 'Image 2 of 3');
    expect(screen.getByText('2 / 3')).toBeInTheDocument();
    const track = screen.getByRole('img').parentElement!.parentElement!;
    expect(
      [...track.querySelectorAll('img')].map((img) => img.getAttribute('src')),
    ).toEqual(['a.jpg', 'b.jpg', 'c.jpg']);
    expect(screen.getAllByRole('img')).toHaveLength(1);
    first.unmount();

    // 2. Object images with custom alt and caption, and fallback alt with caption.
    const second = await renderLightbox({
      images: [
        'a.jpg',
        {
          src: 'b.jpg',
          alt: 'A grey wool blanket',
          caption: 'Folded on a bed',
        },
        { src: 'c.jpg', caption: 'In the box' },
      ],
      currentImage: 1,
    });
    expect(screen.getByRole('img')).toHaveAttribute('src', 'b.jpg');
    expect(screen.getByRole('img')).toHaveAccessibleName('A grey wool blanket');
    expect(screen.getByText('Folded on a bed')).toBeInTheDocument();

    second.rerender({ currentImage: 2 });
    expect(screen.getByRole('img')).toHaveAccessibleName('Image 3 of 3');
    expect(screen.getByText('In the box')).toBeInTheDocument();
    second.unmount();

    // 3. Single image hides navigation buttons, counter, and thumbnail strip.
    await renderLightbox({ images: ['a.jpg'], currentImage: 0 });
    expect(screen.getByRole('img')).toHaveAttribute('src', 'a.jpg');
    expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 1');
    expect(screen.queryByRole('button', { name: 'Next image' })).toBeNull();
    expect(screen.queryByText('1 / 1')).toBeNull();
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  test('closes via close button and outside/stage clicks, but stays open when clicking the image', async () => {
    const { onClose, dialog } = await renderLightbox();
    const img = screen.getByRole('img');
    const stage = img.parentElement!;

    await userEvent.click(img);
    expect(onClose).not.toHaveBeenCalled();

    await userEvent.click(dialog);
    await userEvent.click(stage);
    await userEvent.click(stage.parentElement!);
    await userEvent.click(screen.getByRole('button', { name: 'Close' }));
    expect(onClose).toHaveBeenCalledTimes(4);
  });

  test('navigates with buttons and keys, prevents scroll, ignores modified shortcuts, and yields to caption controls', async () => {
    // 1. Buttons wrap around.
    const first = await renderLightbox({ currentImage: 0 });
    await userEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(first.onImageChange).toHaveBeenLastCalledWith(1);
    await userEvent.click(
      screen.getByRole('button', { name: 'Previous image' }),
    );
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    first.unmount();

    // 2. Arrow/Home/End keys navigate, preventDefault, and ignore modifier combos.
    const second = await renderLightbox({ currentImage: 1 });
    await userEvent.keyboard('{ArrowRight}');
    expect(second.onImageChange).toHaveBeenLastCalledWith(2);
    await userEvent.keyboard('{ArrowLeft}');
    expect(second.onImageChange).toHaveBeenLastCalledWith(0);
    await userEvent.keyboard('{End}');
    expect(second.onImageChange).toHaveBeenLastCalledWith(2);
    await userEvent.keyboard('{Home}');
    expect(second.onImageChange).toHaveBeenLastCalledWith(0);
    await userEvent.keyboard('a');
    expect(second.onImageChange).toHaveBeenCalledTimes(4);

    second.onImageChange.mockClear();
    for (const modifier of ['altKey', 'ctrlKey', 'metaKey', 'shiftKey']) {
      for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
        expect(
          fireEvent.keyDown(second.dialog, { key, [modifier]: true }),
          `${modifier}+${key}`,
        ).toBe(true);
      }
    }
    expect(second.onImageChange).not.toHaveBeenCalled();

    for (const key of ['ArrowLeft', 'ArrowRight', 'Home', 'End']) {
      expect(fireEvent.keyDown(second.dialog, { key }), key).toBe(false);
    }
    expect(fireEvent.keyDown(second.dialog, { key: 'a' })).toBe(true);
    second.unmount();

    // 3. Leaves keys to form fields and controls that call preventDefault.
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

  test('handles empty galleries, loading transitions, out-of-range indices, and removing images', async () => {
    // 1. Mount empty -> open empty -> images arrive; also closed -> empty does not call onClose.
    const baseProps = {
      onClose: vi.fn(),
      onImageChange: vi.fn(),
      currentImage: 0,
    };
    const first = render(
      <ImageLightbox {...baseProps} open={false} images={['a.jpg']} />,
    );
    first.rerender(<ImageLightbox {...baseProps} open={false} images={[]} />);
    expect(baseProps.onClose).not.toHaveBeenCalled();

    first.rerender(<ImageLightbox {...baseProps} open images={[]} />);
    expect(screen.queryByRole('dialog')).toBeNull();

    first.rerender(
      <ImageLightbox {...baseProps} open images={['a.jpg', 'b.jpg']} />,
    );
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 2');
    expect(baseProps.onClose).not.toHaveBeenCalled();
    first.unmount();

    // 2. Opening a new gallery that is still loading does not call onClose.
    const loadProps = {
      onImageChange: vi.fn(),
      currentImage: 0,
      onClose: vi.fn(),
    };
    const second = render(
      <ImageLightbox {...loadProps} open={false} images={['old.jpg']} />,
    );
    second.rerender(<ImageLightbox {...loadProps} open images={[]} />);
    second.rerender(
      <ImageLightbox
        {...loadProps}
        open
        images={[{ src: 'new.jpg', alt: 'New' }]}
      />,
    );
    expect(await screen.findByRole('dialog')).toBeVisible();
    expect(screen.getByRole('img')).toHaveAccessibleName('New');
    expect(loadProps.onClose).not.toHaveBeenCalled();
    second.unmount();

    // 3. Removing the current image clamps to the last image; out-of-range indices clamp and wrap.
    const third = await renderLightbox({
      images: ['a.jpg', 'b.jpg', 'c.jpg'],
      currentImage: 5,
    });
    expect(screen.getByText('3 / 3')).toBeInTheDocument();
    expect(
      within(screen.getByRole('toolbar')).getByRole('button', {
        current: true,
      }),
    ).toHaveAccessibleName('Image 3 of 3');
    await userEvent.click(screen.getByRole('button', { name: 'Next image' }));
    expect(third.onImageChange).toHaveBeenLastCalledWith(0);

    third.rerender({ currentImage: -1 });
    expect(screen.getByText('1 / 3')).toBeInTheDocument();
    await userEvent.click(
      screen.getByRole('button', { name: 'Previous image' }),
    );
    expect(third.onImageChange).toHaveBeenLastCalledWith(2);

    third.onImageChange.mockClear();
    third.rerender({ images: ['a.jpg'], currentImage: 1 });
    expect(screen.getByRole('img')).toHaveAccessibleName('Image 1 of 1');
    expect(third.onImageChange).not.toHaveBeenCalled();
    third.unmount();

    // 4. Removing all images while open closes and calls onClose once.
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
    const fourth = render(<Gallery images={['a.jpg']} />);
    await userEvent.click(screen.getByRole('button', { name: 'Open' }));
    const dialog = await screen.findByRole('dialog');
    await waitFor(() =>
      expect(dialog.contains(document.activeElement)).toBe(true),
    );

    fourth.rerender(<Gallery images={[]} />);
    await waitFor(() => expect(dialog).not.toBeVisible());
    expect(onClose).toHaveBeenCalledTimes(1);

    // A new photo later does not reopen it by itself.
    fourth.rerender(<Gallery images={['b.jpg']} />);
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('restores focus when focused controls are removed, and leaves existing or blurred focus alone', async () => {
    // 1. Focused thumbnail removed -> focus moves to current thumbnail.
    const first = await renderLightbox({
      images: ['a.jpg', 'b.jpg', 'c.jpg'],
      currentImage: 2,
    });
    act(() => screen.getByRole('button', { name: 'Image 3 of 3' }).focus());
    first.rerender({ images: ['a.jpg', 'b.jpg'], currentImage: 2 });
    expect(screen.getByRole('button', { name: 'Image 2 of 2' })).toHaveFocus();
    await userEvent.keyboard('{ArrowLeft}');
    expect(first.onImageChange).toHaveBeenLastCalledWith(0);
    first.unmount();

    // 2. Focused Next button removed -> focus moves to Close button.
    const second = await renderLightbox({ images: ['a.jpg', 'b.jpg'] });
    act(() => screen.getByRole('button', { name: 'Next image' }).focus());
    second.rerender({ images: ['a.jpg'] });
    expect(screen.getByRole('button', { name: 'Close' })).toHaveFocus();
    second.unmount();

    // 3. Focus stays on an element that remains mounted.
    const third = await renderLightbox({ currentImage: 0 });
    const thumbnail = screen.getByRole('button', { name: 'Image 1 of 3' });
    act(() => thumbnail.focus());
    third.rerender({ images: ['a.jpg', 'b.jpg'], currentImage: 0 });
    expect(thumbnail).toHaveFocus();
    third.unmount();

    // 4. Focus is left alone when a caption field intentionally blurs itself.
    const fourth = await renderLightbox({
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

    fourth.rerender({});
    expect(screen.getByRole('button', { name: 'Close' })).not.toHaveFocus();
    expect(document.body).toHaveFocus();
  });

  test('horizontal swipe navigates, respects flick velocity, tracks finger, and ignores taps, buttons, secondary pointers, and single images', async () => {
    const first = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;
    const track = stage.parentElement!;

    // Tracks finger past deadzone, ignores secondary pointers, resets on cancel.
    fireEvent.pointerDown(first.dialog, {
      pointerId: 1,
      isPrimary: true,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(first.dialog, {
      pointerId: 1,
      clientX: 202,
      clientY: 202,
    });
    expect(track.style.transform).toBe('');
    fireEvent.pointerMove(first.dialog, {
      pointerId: 1,
      clientX: 300,
      clientY: 220,
    });
    expect(track.style.transform).toBe('translateX(100px)');
    expect(stage.style.transform).toBe('');
    expect(first.dialog).not.toHaveAttribute('data-pulling');
    fireEvent.pointerMove(first.dialog, {
      pointerId: 2,
      clientX: 0,
      clientY: 0,
    });
    fireEvent.pointerUp(first.dialog, { pointerId: 2 });
    expect(track.style.transform).toBe('translateX(100px)');
    fireEvent.pointerCancel(first.dialog, { pointerId: 1 });
    expect(track.style.transform).toBe('');

    // Short slow drag, tap, button drag, and secondary pointer do nothing.
    swipe(first.dialog, { x: -30, duration: 1000 });
    swipe(first.dialog, { x: 2 });
    swipe(first.dialog, {
      x: -150,
      target: screen.getByRole('button', { name: 'Next image' }),
    });
    fireEvent.pointerDown(first.dialog, { pointerId: 3, isPrimary: false });
    fireEvent.pointerMove(first.dialog, { pointerId: 3, clientX: -500 });
    expect(first.onImageChange).not.toHaveBeenCalled();

    // Fast flick, swipe left, and swipe right change image; post-swipe click does not close.
    swipe(first.dialog, { x: -30, duration: 30 });
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    swipe(first.dialog, { x: -100 });
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    swipe(first.dialog, { x: 100 });
    expect(first.onImageChange).toHaveBeenLastCalledWith(0);
    fireEvent.click(first.dialog);
    expect(first.onClose).not.toHaveBeenCalled();
    first.unmount();

    // Sideways swipes do nothing with a single image.
    const single = await renderLightbox({
      images: ['a.jpg'],
      currentImage: 0,
    });
    swipe(single.dialog, { x: -150 });
    expect(single.onImageChange).not.toHaveBeenCalled();
  });

  test('after a horizontal swipe, slides the new image in from its offset at finger velocity', async () => {
    const first = await renderLightbox();
    const track = screen.getByRole('img').parentElement!.parentElement!;
    const setProperty = vi.spyOn(track.style, 'setProperty');
    const transforms = () =>
      setProperty.mock.calls
        .filter(([name]) => name === 'transform')
        .map(([, value]) => value);

    // jsdom has no layout, so the next image is only the 16px gap away.
    swipe(first.dialog, { x: -100 });
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    first.rerender({ currentImage: 2 });
    expect(transforms()).toContain('translateX(-84px)');
    expect(track.style.transform).toBe('');

    setProperty.mockClear();
    swipe(first.dialog, { x: 100 });
    first.rerender({ currentImage: 1 });
    expect(transforms()).toContain('translateX(84px)');

    // A swipe the parent did not follow does not slide a later keyboard change.
    swipe(first.dialog, { x: -100 });
    setProperty.mockClear();
    await userEvent.keyboard('{ArrowRight}');
    first.rerender({ currentImage: 2 });
    expect(transforms()).toEqual([]);
    first.unmount();

    // Transition curve reflects release velocity.
    const second = await renderLightbox();
    const secondTrack = screen.getByRole('img').parentElement!.parentElement!;
    Object.defineProperty(secondTrack, 'offsetWidth', { value: 400 });
    const setSecondProperty = vi.spyOn(secondTrack.style, 'setProperty');
    const lastTransition = () =>
      setSecondProperty.mock.calls
        .filter(([name]) => name === 'transition')
        .at(-1)?.[1];

    const swipeLeft = (waitBeforeRelease: number) => {
      fireEvent.pointerDown(second.dialog, {
        pointerId: 1,
        isPrimary: true,
        clientX: 200,
        clientY: 200,
      });
      for (const x of [150, 100]) {
        now += 10;
        fireEvent.pointerMove(second.dialog, {
          pointerId: 1,
          clientX: x,
          clientY: 200,
        });
      }
      now += waitBeforeRelease;
      fireEvent.pointerUp(second.dialog, {
        pointerId: 1,
        clientX: 100,
        clientY: 200,
      });
    };

    swipeLeft(10);
    second.rerender({ currentImage: 2 });
    expect(lastTransition()).toMatch(
      /^transform 300ms cubic-bezier\(0\.23\d, 1\.000, 0\.3, 1\)$/,
    );

    swipeLeft(500);
    second.rerender({ currentImage: 0 });
    expect(lastTransition()).toBe(
      'transform 300ms cubic-bezier(0.330, 0.000, 0.3, 1)',
    );
  });

  test('pulling vertically scales and tracks the image, springs back below threshold, and flies out to close', async () => {
    const first = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    // Pull down shrinks and tracks freely, then springs back below threshold.
    fireEvent.pointerDown(first.dialog, {
      pointerId: 1,
      isPrimary: true,
      clientX: 200,
      clientY: 200,
    });
    fireEvent.pointerMove(first.dialog, {
      pointerId: 1,
      clientX: 200,
      clientY: 350,
    });
    expect(stage.style.transform).toBe('translate(0px, 150px) scale(0.875)');
    expect(first.dialog).toHaveAttribute('data-pulling');

    fireEvent.pointerMove(first.dialog, {
      pointerId: 1,
      clientX: 260,
      clientY: 260,
    });
    expect(stage.style.transform).toBe('translate(60px, 60px) scale(0.95)');

    now += 1000;
    fireEvent.pointerUp(first.dialog, {
      pointerId: 1,
      clientX: 260,
      clientY: 260,
    });
    expect(stage.style.transform).toBe('');
    expect(first.dialog).not.toHaveAttribute('data-pulling');
    expect(first.onClose).not.toHaveBeenCalled();

    // Short swipe does not close; long swipe flies out, ignores extra swipes, and resets on reopen.
    swipe(first.dialog, { y: 50 });
    expect(first.onClose).not.toHaveBeenCalled();

    swipe(first.dialog, { y: 150 });
    expect(first.dialog).toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toMatch(/^translate\(0px, \d+px\)/);
    expect(first.onClose).not.toHaveBeenCalled();

    swipe(first.dialog, { y: 150 });
    await waitFor(() => expect(first.onClose).toHaveBeenCalledTimes(1));

    const flownOut = stage.style.transform;
    first.rerender({ open: false });
    expect(first.dialog).toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toBe(flownOut);

    first.rerender({ open: true });
    expect(first.dialog).not.toHaveAttribute('data-dismissing');
    expect(stage.style.transform).toBe('');
    first.unmount();

    // Closing externally during fly-out cancels the pending onClose.
    const second = await renderLightbox();
    swipe(second.dialog, { y: 150 });
    second.rerender({ open: false });
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(second.onClose).not.toHaveBeenCalled();
  });

  test('vertical swipe with reduced motion closes immediately and resets if kept open', async () => {
    const { onClose, dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;

    mockReducedMotion();
    swipe(dialog, { y: -150 });
    expect(onClose).toHaveBeenCalledTimes(1);

    mockReducedMotion();
    swipe(dialog, { y: 150 });
    expect(onClose).toHaveBeenCalledTimes(2);
    expect(stage.style.transform).toBe('');
    expect(dialog).not.toHaveAttribute('data-pulling');
  });

  test('while flying out, ignores controls and keys, and recovers when parent keeps it open', async () => {
    const { onClose, onImageChange, dialog } = await renderLightbox();
    const stage = screen.getByRole('img').parentElement!;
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

    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(1));

    // Stays dismissed briefly so a delayed parent close does not flash it back.
    await act(() => new Promise((resolve) => setTimeout(resolve, 300)));
    expect(dialog).toHaveAttribute('data-dismissing');

    // Recovers when kept open, and both buttons and pulls work again.
    await waitFor(() => expect(dialog).not.toHaveAttribute('data-dismissing'));
    expect(stage.style.transform).toBe('');

    await userEvent.click(next);
    expect(onImageChange).toHaveBeenLastCalledWith(2);

    swipe(dialog, { y: 150 });
    await waitFor(() => expect(onClose).toHaveBeenCalledTimes(2));
  });
});

describe('<ImageLightbox /> thumbnails', () => {
  test('renders strip with active state, handles empty alt, click, keyboard focus sync, and thumbnails={false}', async () => {
    const first = await renderLightbox({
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
    expect(thumbnails.map((button) => button.tabIndex)).toEqual([-1, 0, -1]);
    expect(thumbnails[0].querySelector('img')).toHaveAttribute('src', 'a.jpg');
    expect(thumbnails[1].querySelector('img')).toHaveAttribute(
      'src',
      'b-small.jpg',
    );

    // Click selects image without closing.
    await userEvent.click(screen.getByRole('button', { name: 'Image 3 of 3' }));
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    expect(first.onClose).not.toHaveBeenCalled();

    // Arrow key on a focused thumbnail moves focus with the image.
    act(() => thumbnails[1].focus());
    await userEvent.keyboard('{ArrowRight}');
    expect(first.onImageChange).toHaveBeenLastCalledWith(2);
    first.rerender({ currentImage: 2 });
    expect(thumbnails[2]).toHaveFocus();
    first.unmount();

    // Empty alt still names the thumbnail while preserving alt="" on the main image.
    const second = await renderLightbox({
      images: ['a.jpg', { src: 'b.jpg', alt: '', caption: 'Shown in text' }],
    });
    expect(
      screen.getByRole('button', { name: 'Image 2 of 2' }),
    ).toHaveAttribute('aria-current', 'true');
    const image = screen.getByText('Shown in text').parentElement!.firstChild;
    expect(image).toHaveAttribute('src', 'b.jpg');
    expect(image).toHaveAttribute('alt', '');
    second.unmount();

    // thumbnails={false} hides the strip.
    await renderLightbox({ thumbnails: false });
    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  test('centers active thumbnail on change and resize, and ignores swipes on the strip', async () => {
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
      const { rerender, onImageChange, onClose, dialog } = await renderLightbox(
        { currentImage: 0 },
      );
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

      // ResizeObserver jumps instantly to the current thumbnail.
      scrollTo.mockClear();
      act(() => callbacks.forEach((callback) => callback()));
      expect(scrollTo).toHaveBeenCalledWith(
        expect.objectContaining({ behavior: 'instant' }),
      );

      // Swiping on the strip scrolls it without changing image or closing.
      swipe(dialog, { x: -150, target: strip });
      swipe(dialog, { y: 150, target: strip });
      expect(onImageChange).not.toHaveBeenCalled();
      expect(onClose).not.toHaveBeenCalled();
    } finally {
      vi.stubGlobal('ResizeObserver', original);
    }
  });

  test('mounts thumbnails only while open and keeps them during fade-out', async () => {
    const props = {
      onClose: () => {},
      onImageChange: () => {},
      images: ['a.jpg', 'b.jpg', 'c.jpg', 'd.jpg'],
    };
    const first = render(
      <ImageLightbox {...props} open={false} currentImage={0} />,
    );
    expect(document.querySelectorAll('img[loading="lazy"]')).toHaveLength(0);

    first.rerender(<ImageLightbox {...props} open currentImage={2} />);
    const strip = await screen.findByRole('toolbar');
    expect(within(strip).getAllByRole('button')).toHaveLength(4);
    expect(
      within(strip).getByRole('button', { name: 'Image 3 of 4' }),
    ).toHaveAttribute('aria-current', 'true');

    first.rerender(<ImageLightbox {...props} open={false} currentImage={2} />);
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
    expect(document.querySelectorAll('img[loading="lazy"]')).toHaveLength(0);
    first.unmount();

    // Keeps thumbnails mounted until fade-out transitionEnd.
    const { dialog, rerender } = await renderLightbox();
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
});
