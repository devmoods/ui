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

test('the collage has every scene once, and the right number', () => {
  const { container } = render(<Promo search="?collage" />);

  const tiles = [...container.querySelectorAll('iframe')].map((iframe) =>
    new URL(iframe.src).searchParams.get('scene'),
  );

  expect(tiles).toHaveLength(themes.length);
  expect(new Set(tiles)).toEqual(new Set<string | null>(themes));
  expect(screen.getByRole('heading')).toHaveTextContent(
    `Same React components. ${themes.length} themes.`,
  );
});

test.each(['', '?scene=nope', '?scene=toString'])(
  'the address "%s" shows links to all the images',
  (search) => {
    render(<Promo search={search} />);

    const links = within(screen.getByRole('list')).getAllByRole('link');

    expect(links).toHaveLength(themes.length + 1);
  },
);

test.each(['collage', ...themes])('%s has an image and an alt text', (name) => {
  const readme = readFileSync('promo/README.md', 'utf8');

  expect(existsSync(`promo/${name}.png`)).toBe(true);
  expect(readme).toMatch(new RegExp(`\\| \`${name}\\.png\` +\\| \\S.+ \\|`));
});
