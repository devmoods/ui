import styles from './promo.module.scss';

import { type CSSProperties } from 'react';

import { type PromoScene, scenes } from './scenes';

import { LocaleProvider, ThemeProvider } from '../../index';
import { useThemeFonts } from '../themeFonts';
import { themeLabel, themes, type ThemeKey } from '../themes';

/** Around the title, row by row. Dark and light themes take turns. */
const collageOrder: readonly ThemeKey[] = [
  'pit-lane',
  'synthwave',
  'porcelain',
  'wall-street',
  'melon-soda',
  'blueprint',
  'art-deco',
  'clay',
  'retro-os',
  'broadsheet',
  'default',
  'brutalist',
];

const promoUrl = (search: string) => `/promo/?${search}`;

/** One theme, as an image of its own or as a tile in the collage. */
export function ScenePage({
  scene: { theme, columns, zoom, tileZoom = 1, Main, Aside },
  tile = false,
}: {
  scene: PromoScene;
  tile?: boolean;
}) {
  useThemeFonts(theme);

  return (
    <ThemeProvider theme={themes[theme]}>
      <main
        className={styles.scene}
        data-theme-key={theme}
        data-tile={tile || undefined}
        style={
          {
            '--columns': columns,
            '--zoom': tile ? tileZoom : zoom,
          } as CSSProperties
        }
      >
        <div className={styles.stage}>
          <Main />
          {!tile && <Aside />}
        </div>
        {!tile && (
          <footer className={styles.caption}>
            <span className={styles.themeName}>{themeLabel(theme)}</span>
            <span>@devmoods/ui</span>
          </footer>
        )}
      </main>
    </ThemeProvider>
  );
}

/**
 * All the themes around a title. Each tile is a page of its own in an
 * iframe, as a theme also styles the page it is on.
 */
export function CollagePage() {
  return (
    <ThemeProvider>
      <main className={styles.collage}>
        {collageOrder.map((theme) => (
          <div key={theme} className={styles.tile}>
            {/* eslint-disable-next-line react/iframe-missing-sandbox -- our own page, which needs scripts and storage */}
            <iframe
              title={themeLabel(theme)}
              src={promoUrl(`scene=${theme}&tile`)}
            />
          </div>
        ))}
        <div className={styles.title}>
          <h1>
            Same React components. <span>{collageOrder.length} themes.</span>
          </h1>
          <code>pnpm add @devmoods/ui</code>
        </div>
      </main>
    </ThemeProvider>
  );
}

/** Links to everything, for a person who opens the page. */
export function PromoIndex() {
  return (
    <ThemeProvider>
      <main className={styles.index}>
        <h1>Promo images</h1>
        <ul>
          <li>
            <a href={promoUrl('collage')}>Collage</a>
          </li>
          {scenes.map(({ theme }) => (
            <li key={theme}>
              <a href={promoUrl(`scene=${theme}`)}>{themeLabel(theme)}</a>
            </li>
          ))}
        </ul>
      </main>
    </ThemeProvider>
  );
}

/** Picks the page from the address, like `?scene=porcelain` or `?collage`. */
export function Promo({ search }: { search: string }) {
  const params = new URLSearchParams(search);
  const scene = scenes.find(({ theme }) => theme === params.get('scene'));

  return (
    <LocaleProvider locale="en-US">
      {scene ? (
        <ScenePage scene={scene} tile={params.has('tile')} />
      ) : params.has('collage') ? (
        <CollagePage />
      ) : (
        <PromoIndex />
      )}
    </LocaleProvider>
  );
}
