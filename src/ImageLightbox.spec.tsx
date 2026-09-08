import { fireEvent, render, screen } from '@testing-library/react';

import { ImageLightbox } from './ImageLightbox';

describe('<ImageLightbox />', () => {
  test('closes when clicking outside the image', () => {
    const onClose = vi.fn();

    render(
      <ImageLightbox
        open
        onClose={onClose}
        images={['image.jpg']}
        currentImage={0}
        onImageChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('dialog'));

    expect(onClose).toHaveBeenCalledTimes(1);
  });

  test('stays open when clicking the image', () => {
    const onClose = vi.fn();

    render(
      <ImageLightbox
        open
        onClose={onClose}
        images={['image.jpg']}
        currentImage={0}
        onImageChange={vi.fn()}
      />,
    );

    fireEvent.click(screen.getByRole('img'));

    expect(onClose).not.toHaveBeenCalled();
  });
});
