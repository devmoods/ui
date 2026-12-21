import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { render } from '@testing-library/react';
import { afterEach, describe, expect, test } from 'vitest';

import { presetThemes } from './theme-presets';
import { loadThemeFonts, themeFontSpecs, useThemeFonts } from './themeFonts';
import { type ThemeKey } from './themes';

function FontLoader({ keys }: { keys: ThemeKey | readonly ThemeKey[] }) {
  useThemeFonts(keys);
  return null;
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

  test('every web font used by presetThemes is loaded by index.html or themeFontSpecs', () => {
    const html = readFileSync(resolve(process.cwd(), 'index.html'), 'utf8');
    const htmlFamilies = new Set(
      Array.from(html.matchAll(/family=([^:&"]+)/g), (match) =>
        match[1].replace(/\+/g, ' '),
      ),
    );

    for (const [key, theme] of Object.entries(presetThemes)) {
      const lazyFamilies = new Set(
        (themeFontSpecs[key as ThemeKey] ?? []).map((spec) =>
          spec.split(':')[0].replace(/\+/g, ' '),
        ),
      );

      for (const raw of [theme.tokens.fonts.base, theme.tokens.fonts.heading]) {
        const primary = raw
          .split(',')[0]
          .trim()
          .replace(/^['"]|['"]$/g, '');
        if (primary === 'system-ui' || primary.startsWith('var(')) {
          continue;
        }

        expect(
          htmlFamilies.has(primary) || lazyFamilies.has(primary),
          `Font "${primary}" in preset "${key}" must be in index.html or themeFontSpecs`,
        ).toBe(true);
      }
    }
  });
});
