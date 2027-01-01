import { useEffect } from 'react';

import { type ThemeKey } from './themes';

// The stylesheet of this one is about 200 KB, also with gzip.
const notoSansTC = 'Noto+Sans+TC:wght@300;400;500;600;700;900';

/**
 * Google Fonts that only some themes use, loaded on demand instead of blocking
 * first paint in `index.html`.
 */
export const themeFontSpecs: Partial<Record<ThemeKey, readonly string[]>> = {
  matcha: ['Zen+Maru+Gothic:wght@400;500;700'],
  snittfart: [notoSansTC],
  untzuntz: [notoSansTC],
  'pit-lane': ['Racing+Sans+One'],
  'melon-soda': ['DynaPuff:wght@700'],
  'star-chart': ['Cinzel:wght@500;700'],
  lcars: ['Antonio:wght@400;600;700'],
  gameboy: ['Silkscreen:wght@400;700'],
  arcade: ['Press+Start+2P'],
  vaporwave: ['Syne:wght@500;700;800'],
  'frutiger-aero': ['Plus+Jakarta+Sans:wght@400;500;600;700'],
  seventies: ['Shrikhand'],
  memphis: ['Righteous'],
  risograph: ['Archivo+Black'],
  bauhaus: ['Syne:wght@500;700;800'],
  'art-deco': ['Cinzel:wght@500;700', 'Josefin+Sans:wght@400;500;600;700'],
  'ukiyo-e': ['Shippori+Mincho:wght@500;700'],
  broadsheet: [
    'UnifrakturMaguntia',
    'Newsreader:opsz,wght@6..72,400;6..72,500;6..72,600;6..72,700',
  ],
  grimoire: ['Cinzel+Decorative:wght@700', 'EB+Garamond:wght@400;500;600;700'],
  herbarium: ['Playfair+Display:wght@600;700', 'Lora:wght@400;500;600;700'],
  notebook: ['Patrick+Hand', 'Architects+Daughter'],
  chalkboard: ['Patrick+Hand', 'Fredericka+the+Great'],
  acid: ['Syne:wght@500;700;800'],
  magma: ['Bebas+Neue'],
};

const MAX_FAMILIES_PER_LINK = 10;

function getLoadedSpecs(): Set<string> {
  const loaded = new Set<string>();

  for (const link of document.head.querySelectorAll<HTMLLinkElement>(
    'link[data-storybook-fonts]',
  )) {
    for (const spec of link.dataset.storybookFonts!.split('|')) {
      loaded.add(spec);
    }
  }
  return loaded;
}

/**
 * Injects Google Fonts stylesheets for the given theme key(s), skipping any
 * families already requested.
 */
export function loadThemeFonts(themeKeys: ThemeKey | readonly ThemeKey[]) {
  const keys: readonly ThemeKey[] =
    typeof themeKeys === 'string' ? [themeKeys] : themeKeys;
  const loaded = getLoadedSpecs();
  const missing: string[] = [];

  for (const key of keys) {
    const specs = themeFontSpecs[key];
    if (!specs) {
      continue;
    }
    for (const spec of specs) {
      if (!loaded.has(spec)) {
        loaded.add(spec);
        missing.push(spec);
      }
    }
  }

  for (let i = 0; i < missing.length; i += MAX_FAMILIES_PER_LINK) {
    const batch = missing.slice(i, i + MAX_FAMILIES_PER_LINK);
    const query = batch.map((spec) => `family=${spec}`).join('&');
    const link = document.createElement('link');
    link.rel = 'stylesheet';
    link.href = `https://fonts.googleapis.com/css2?${query}&display=swap`;
    link.setAttribute('data-storybook-fonts', batch.join('|'));
    link.addEventListener('error', () => {
      link.remove();
    });
    document.head.appendChild(link);
  }
}

export function useThemeFonts(themeKeys: ThemeKey | readonly ThemeKey[]) {
  const keySignature =
    typeof themeKeys === 'string' ? themeKeys : themeKeys.join(',');

  useEffect(() => {
    loadThemeFonts(keySignature ? (keySignature.split(',') as ThemeKey[]) : []);
  }, [keySignature]);
}
