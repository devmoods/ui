import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { loadThemeFonts, themeFontSpecs, useThemeFonts } from './themeFonts';
import { type ThemeKey, themes } from './themes';

import { ThemePreviews } from '../ThemeScope.stories';

function FontLoader({ keys }: { keys: ThemeKey | readonly ThemeKey[] }) {
  useThemeFonts(keys);
  return null;
}

/** The name of a font from a part of a Google Fonts URL. */
const toFamily = (spec: string) => spec.split(':')[0].replace(/\+/g, ' ');

function getIndexFamilies() {
  const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');

  return Array.from(html.matchAll(/family=([^&"]+)/g), (match) =>
    toFamily(match[1]),
  );
}

afterEach(() => {
  for (const link of document.head.querySelectorAll(
    'link[data-storybook-fonts]',
  )) {
    link.remove();
  }
});

describe('themeFonts', () => {
  test('does not inject stylesheets for themes already covered by index.html', () => {
    loadThemeFonts('default');
    loadThemeFonts(['dieter', 'abyss', 'solarized']);

    expect(
      document.head.querySelectorAll('link[data-storybook-fonts]'),
    ).toHaveLength(0);
  });

  test('injects a stylesheet for a preset theme and deduplicates shared families', () => {
    loadThemeFonts('vaporwave');
    const linksAfterFirst = document.head.querySelectorAll(
      'link[data-storybook-fonts]',
    );

    expect(linksAfterFirst).toHaveLength(1);
    expect(linksAfterFirst[0].getAttribute('href')).toBe(
      'https://fonts.googleapis.com/css2?family=Syne:wght@500;700;800&display=swap',
    );

    // Bauhaus and Acid share Syne, so no duplicate link is added.
    loadThemeFonts(['bauhaus', 'acid']);

    expect(
      document.head.querySelectorAll('link[data-storybook-fonts]'),
    ).toHaveLength(1);

    // Chalkboard shares Patrick Hand with Notebook; loading Notebook afterwards
    // only fetches Architects Daughter.
    loadThemeFonts('chalkboard');
    loadThemeFonts('notebook');
    const linksAfterNotebook = document.head.querySelectorAll(
      'link[data-storybook-fonts]',
    );

    expect(linksAfterNotebook).toHaveLength(3);
    expect(linksAfterNotebook[2].getAttribute('href')).toBe(
      'https://fonts.googleapis.com/css2?family=Architects+Daughter&display=swap',
    );
  });

  test('batches many theme keys into stylesheet chunks via useThemeFonts', () => {
    render(
      <FontLoader
        keys={[
          'lcars',
          'gameboy',
          'arcade',
          'vaporwave',
          'frutiger-aero',
          'seventies',
          'memphis',
          'risograph',
          'art-deco',
          'ukiyo-e',
          'broadsheet',
          'grimoire',
          'herbarium',
          'notebook',
          'chalkboard',
          'magma',
        ]}
      />,
    );

    const links = document.head.querySelectorAll('link[data-storybook-fonts]');

    expect(links.length).toBeGreaterThanOrEqual(2);

    for (const link of links) {
      expect(link.getAttribute('rel')).toBe('stylesheet');
      expect(link.getAttribute('href')).toContain(
        'https://fonts.googleapis.com/css2?family=',
      );
    }
  });

  test('supports single-key and empty-list calls in useThemeFonts', () => {
    const { rerender } = render(<FontLoader keys={[]} />);

    expect(
      document.head.querySelectorAll('link[data-storybook-fonts]'),
    ).toHaveLength(0);

    rerender(<FontLoader keys="lcars" />);

    expect(
      document.head.querySelectorAll('link[data-storybook-fonts]'),
    ).toHaveLength(1);
  });

  test('removes a failed font stylesheet so reselection retries it', () => {
    loadThemeFonts('arcade');
    const firstLinks = document.head.querySelectorAll(
      'link[data-storybook-fonts]',
    );

    expect(firstLinks).toHaveLength(1);

    const firstLink = firstLinks[0];

    firstLink.dispatchEvent(new Event('error'));

    expect(
      document.head.querySelectorAll('link[data-storybook-fonts]'),
    ).toHaveLength(0);

    loadThemeFonts('arcade');
    const retriedLinks = document.head.querySelectorAll(
      'link[data-storybook-fonts]',
    );

    expect(retriedLinks).toHaveLength(1);
    expect(retriedLinks[0]).not.toBe(firstLink);
    expect(retriedLinks[0].getAttribute('href')).toBe(
      'https://fonts.googleapis.com/css2?family=Press+Start+2P&display=swap',
    );
  });

  test('loads the big stylesheets only for the themes that use them', () => {
    const blocking = getIndexFamilies();

    expect(blocking).not.toContain('Noto Sans TC');
    expect(blocking).not.toContain('Zen Maru Gothic');

    loadThemeFonts('matcha');
    loadThemeFonts('snittfart');
    // Shares the font with the theme before it.
    loadThemeFonts('untzuntz');
    const links = document.head.querySelectorAll<HTMLLinkElement>(
      'link[data-storybook-fonts]',
    );

    expect(Array.from(links, (link) => link.getAttribute('href'))).toEqual([
      'https://fonts.googleapis.com/css2?family=Zen+Maru+Gothic:wght@400;500;700&display=swap',
      'https://fonts.googleapis.com/css2?family=Noto+Sans+TC:wght@300;400;500;600;700;900&display=swap',
    ]);
  });

  test('the theme previews in the ThemeScope story load their fonts', () => {
    render(<ThemePreviews />);
    const links = document.head.querySelectorAll('link[data-storybook-fonts]');

    expect(links).toHaveLength(1);
    expect(links[0].getAttribute('href')).toContain('Zen+Maru+Gothic');
  });

  test.each(Object.keys(themes) as ThemeKey[])(
    'the web fonts of the theme %s are loaded by index.html or themeFontSpecs',
    (key) => {
      const { fonts } = themes[key].tokens;
      const loaded = [
        ...getIndexFamilies(),
        ...(themeFontSpecs[key] ?? []).map(toFamily),
      ];

      const webFonts = [fonts.base, fonts.heading]
        .map((font) =>
          font
            .split(',')[0]
            .trim()
            .replace(/^['"]|['"]$/g, ''),
        )
        .filter((font) => !/^(system-ui$|-apple-system$|var\()/.test(font));

      expect(loaded).toEqual(expect.arrayContaining(webFonts));
    },
  );
});
