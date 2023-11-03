import { render, screen } from '@testing-library/react';

import { Image, type ImageProps } from './Image';

const defaultProps: ImageProps = {
  src: '',
};

describe('<Image />', () => {
  test('default', () => {
    render(<Image {...defaultProps} />);

    const element = screen.getByRole('img');
    expect(element).toMatchInlineSnapshot(`
      <img
        class="_image_dc3d3a"
        data-fit="none"
        data-state="loaded"
        src=""
      />
    `);
  });
});
