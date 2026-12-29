import { existsSync, readFileSync } from 'node:fs';

import { act, render, screen, within } from '@testing-library/react';

import { Promo } from './Promo';
import { scenes } from './scenes';

const themes = scenes.map((scene) => scene.theme);

const ROLES = [
  'button',
  'textbox',
  'combobox',
  'checkbox',
  'radio',
  'switch',
  'slider',
  'spinbutton',
  'tab',
] as const;

test.each(themes)(
  'the %s scene renders, and names its controls',
  async (theme) => {
    const consoleError = vi.spyOn(console, 'error');

    // Ariakit's tabs update some state after the first render.
    await act(async () => {
      render(<Promo search={`?scene=${theme}`} />);
    });

    expect(screen.getByRole('main')).toHaveAttribute('data-theme-key', theme);
    expect(screen.getByText('@devmoods/ui')).toBeInTheDocument();

    for (const role of ROLES) {
      expect(screen.queryAllByRole(role, { name: '' })).toEqual([]);
    }

    expect(consoleError).not.toHaveBeenCalled();

    consoleError.mockRestore();
  },
);

test('a tile has only the main part of the scene', () => {
  render(<Promo search="?scene=porcelain&tile" />);

  expect(screen.getByText('Cobalt teapot')).toBeInTheDocument();
  expect(screen.queryByText('Your bag')).not.toBeInTheDocument();
  expect(screen.queryByText('@devmoods/ui')).not.toBeInTheDocument();
});

test.each(['collage', 'card'])('the %s has every scene once', (name) => {
  const { container } = render(<Promo search={`?${name}`} />);

  const tiles = [...container.querySelectorAll('iframe')].map((iframe) =>
    new URL(iframe.src).searchParams.get('scene'),
  );

  expect(tiles).toHaveLength(themes.length);
  expect(new Set(tiles)).toEqual(new Set<string | null>(themes));
});

test('the social card shows the name of the package and what it is', () => {
  render(<Promo search="?card" />);

  expect(screen.getByRole('heading')).toHaveTextContent('@devmoods/ui');
  expect(screen.getByText('A UI kit for React')).toBeInTheDocument();
});

test.each(['', '?scene=nope', '?scene=toString'])(
  'the address "%s" shows links to all the images',
  (search) => {
    render(<Promo search={search} />);

    const links = within(screen.getByRole('list')).getAllByRole('link');

    expect(links).toHaveLength(themes.length + 2);
    expect(screen.getByRole('link', { name: 'Social card' })).toHaveAttribute(
      'href',
      '/promo/?card',
    );
  },
);

test.each(['collage', ...themes])('%s has an image and an alt text', (name) => {
  const readme = readFileSync('promo/README.md', 'utf8');

  expect(existsSync(`promo/${name}.png`)).toBe(true);
  expect(readme).toMatch(new RegExp(`\\| \`${name}\\.png\` +\\| \\S.+ \\|`));
});
