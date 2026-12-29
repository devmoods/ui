import styles from './ThemeGallery.module.scss';

import { startTransition } from 'react';
import { IoIosCheckmarkCircle } from 'react-icons/io';

import { DefaultThemeStore } from './store';
import { useThemeFonts } from './themeFonts';
import {
  getDarkTheme,
  themeLabel,
  themes,
  themeTaglines,
  type ThemeKey,
} from './themes';

import { Badge } from '../Badge';
import { Button } from '../Button';
import { Input } from '../Input';
import { Stack } from '../Layout';
import { Switch } from '../Switch';
import { convertToDarkTheme, useDarkMode, type Theme } from '../theme';
import { flatten } from '../utils';

const swatches = [
  'primary',
  'secondary',
  'danger',
  'warning',
  'success',
  'info',
] as const;

/**
 * Theme variables normally live on `:root`. Setting them on an element
 * scopes the theme to that element, so each card can show its own theme.
 */
function themeStyle(theme: Theme) {
  return Object.fromEntries(
    Object.entries(flatten(theme.tokens as Record<string, object>))
      .filter(([, token]) => token != null)
      .map(([key, token]) => [`--${key}`, String(token)]),
  );
}

function ThemePreview({ themeKey }: { themeKey: ThemeKey }) {
  const [darkMode] = useDarkMode();
  const theme = darkMode
    ? (getDarkTheme(themeKey) ?? convertToDarkTheme(themes[themeKey]))
    : themes[themeKey];
  const style = themeStyle(theme);

  return (
    <div className={styles.preview} style={style} inert>
      <div className={styles.previewHeader}>
        <span className={styles.dots}>
          <span />
          <span />
          <span />
        </span>
        <span className="dmk-text-caption1">{themeLabel(themeKey)}</span>
      </div>
      <Stack
        spacing="s"
        className={styles.previewBody}
        data-illustrated={style['--theme-hero-background'] ? '' : undefined}
      >
        <h3 className={styles.previewTitle}>Aa Bb Cc</h3>
        <Input placeholder="you@example.com" aria-label="Email" />
        <Stack horizontal spacing="s" alignItems="center" wrap={false}>
          <Button size="s">Save</Button>
          <Button size="s" variant="outlined">
            Cancel
          </Button>
        </Stack>
        <Stack
          horizontal
          spacing="s"
          alignItems="center"
          justifyContent="space-between"
          wrap={false}
        >
          <Switch defaultChecked>On</Switch>
          <Badge intent="success">New</Badge>
        </Stack>
        <div className={styles.swatches}>
          {swatches.map((swatch) => (
            <span
              key={swatch}
              style={{ background: `var(--colors-${swatch})` }}
            />
          ))}
        </div>
      </Stack>
    </div>
  );
}

export function ThemeGallery() {
  const theme = DefaultThemeStore.useValue();
  const setTheme = DefaultThemeStore.useDispatch();

  const themeKeys = (Object.keys(themes) as ThemeKey[]).filter(
    (key) => themeTaglines[key] != null,
  );

  useThemeFonts(themeKeys);

  return (
    <section aria-labelledby="theme-gallery-title">
      <h2
        id="theme-gallery-title"
        className="dmk-text-title2 dmk-text-semibold"
      >
        Pick a theme
      </h2>
      <p className="dmk-margin-top-xs dmk-text-muted">
        Choose a look for the whole demo. These are examples built with{' '}
        <code>createTheme</code>. The package includes the default and classic
        themes.
      </p>
      <ul className={styles.grid}>
        {themeKeys.map((key) => {
          const selected = key === theme;
          return (
            <li
              key={key}
              className={styles.card}
              data-selected={selected}
              data-theme-key={key}
            >
              <ThemePreview themeKey={key} />
              <div className={styles.footer}>
                <button
                  type="button"
                  className={styles.select}
                  aria-pressed={selected}
                  onClick={() => startTransition(() => setTheme(key))}
                >
                  <span className="dmk-text-semibold">{themeLabel(key)}</span>
                  {selected && <IoIosCheckmarkCircle aria-label="Selected" />}
                </button>
                <p className="dmk-text-caption1 dmk-text-muted">
                  {themeTaglines[key]}
                </p>
              </div>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
