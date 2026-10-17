import styles from './ThemeGallery.module.scss';

import { startTransition, type CSSProperties } from 'react';
import { IoIosCheckmarkCircle } from 'react-icons/io';

import { DefaultThemeStore } from './store';
import { getDarkTheme, themes, themeTaglines, type ThemeKey } from './themes';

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
 * Names that are not just the key with a capital letter.
 */
const themeLabels: Partial<Record<ThemeKey, string>> = {
  github: 'GitHub',
  openai: 'OpenAI',
};

function themeLabel(key: ThemeKey) {
  const label = themeLabels[key];
  if (label) {
    return label;
  }
  return key
    .split('-')
    .map((word) => word[0].toUpperCase() + word.slice(1))
    .join(' ');
}

/**
 * Theme variables normally live on `:root`. Setting them on an element
 * scopes the theme to that element, so each card can show its own theme.
 */
function themeStyle(theme: Theme) {
  return Object.fromEntries(
    Object.entries(flatten(theme.tokens as any))
      .filter(([, token]) => token != null)
      .map(([key, token]) => [`--${key}`, String(token)]),
  ) as CSSProperties;
}

function ThemePreview({ themeKey }: { themeKey: ThemeKey }) {
  const [darkMode] = useDarkMode();
  const theme = darkMode
    ? (getDarkTheme(themeKey) ?? convertToDarkTheme(themes[themeKey]))
    : themes[themeKey];

  return (
    <div className={styles.preview} style={themeStyle(theme)} inert>
      <div className={styles.previewHeader}>
        <span className={styles.dots}>
          <span />
          <span />
          <span />
        </span>
        <span className="dmk-text-caption1">{themeLabel(themeKey)}</span>
      </div>
      <Stack spacing="s" className={styles.previewBody}>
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

  return (
    <section aria-labelledby="theme-gallery-title">
      <h2
        id="theme-gallery-title"
        className="dmk-text-title2 dmk-text-semibold"
      >
        Pick a theme
      </h2>
      <p className="dmk-margin-top-xs dmk-text-muted">
        Every theme below is made with <code>createTheme</code>. Click one to
        try it on the whole site.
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
