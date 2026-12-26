import styles from './ThemePicker.module.scss';

import {
  type ComponentPropsWithRef,
  type ReactNode,
  useId,
  useRef,
} from 'react';
import { IoIosCheckmarkCircle } from 'react-icons/io';

import { Button } from './Button';
import { watchRadioClick } from './checkedChange';
import { convertToDarkTheme, type Theme, useDarkMode } from './theme';
import { ThemeScope } from './ThemeScope';
import { useResetChecked } from './useFormReset';
import { useText } from './useText';
import { cx } from './utils';

export interface ThemePickerOption {
  value: string;
  label: ReactNode;
  theme: Theme;
  /** Shown in dark mode. Made from `theme` when not given. */
  darkTheme?: Theme;
}

export interface ThemePickerProps extends Omit<
  ComponentPropsWithRef<'fieldset'>,
  'children' | 'defaultValue' | 'name' | 'onChange'
> {
  /** What is picked, like "Theme" or "Look of your shop". */
  label: ReactNode;
  options: ThemePickerOption[];
  value: string;
  onChange: (value: string) => void;
  /** The name of the radio buttons, for a form. */
  name?: string;
}

const SWATCHES = ['primary', 'secondary', 'success', 'danger'] as const;

// Options are often a new array on each render, but their themes are the
// same objects. Make each dark preview once.
const darkPreviews = new WeakMap<Theme, Theme>();
function darkPreview(theme: Theme) {
  let dark = darkPreviews.get(theme);
  if (dark == null) {
    dark = convertToDarkTheme(theme as any) as Theme;
    darkPreviews.set(theme, dark);
  }
  return dark;
}

/**
 * Lets the user pick one of a few themes. Each option shows a small preview
 * in its own theme. It works like radio buttons, with the arrow keys.
 */
export function ThemePicker({
  label,
  options,
  value,
  onChange,
  name,
  className,
  ...props
}: ThemePickerProps) {
  const t = useText();
  const [darkMode] = useDarkMode();
  const generatedName = useId();
  const optionsRef = useRef<HTMLDivElement>(null);

  return (
    <fieldset
      {...props}
      onClickCapture={(event) => {
        watchRadioClick(event, optionsRef.current);
        props.onClickCapture?.(event);
      }}
      className={cx(styles.picker, className)}
    >
      <legend className={styles.legend}>{label}</legend>
      <div className={styles.options} ref={optionsRef}>
        {options.map((option) => {
          const theme = darkMode
            ? (option.darkTheme ?? darkPreview(option.theme))
            : option.theme;
          const checked = option.value === value;
          return (
            // The text of the label is `option.label`.
            // oxlint-disable-next-line jsx-a11y/label-has-associated-control
            <label key={option.value} className={styles.option}>
              <ThemeRadio
                form={props.form}
                name={name ?? generatedName}
                value={option.value}
                checked={checked}
                onChange={() => onChange(option.value)}
              />
              <span className={styles.card}>
                <ThemeScope
                  as="span"
                  theme={theme}
                  className={styles.preview}
                  aria-hidden="true"
                  inert
                >
                  <span className={styles.sample}>Aa</span>
                  <span className={styles.swatches}>
                    {SWATCHES.map((color) => (
                      <span
                        key={color}
                        className={styles.swatch}
                        style={{ background: `var(--colors-${color})` }}
                      />
                    ))}
                  </span>
                  <Button as="span" size="s" tabIndex={-1}>
                    {t('themePicker.button')}
                  </Button>
                </ThemeScope>
                <span className={styles.label}>
                  {option.label}
                  {checked && (
                    <IoIosCheckmarkCircle
                      className={styles.check}
                      aria-hidden
                    />
                  )}
                </span>
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

// A form reset checks the radio the app holds, not the first one.
function ThemeRadio({
  checked,
  onChange,
  ...props
}: {
  name: string;
  form?: string;
  value: string;
  checked: boolean;
  onChange: () => void;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  useResetChecked(inputRef, checked);
  return (
    <input
      {...props}
      ref={inputRef}
      type="radio"
      className={styles.input}
      checked={checked}
      onChange={(event) => {
        if (!event.nativeEvent.defaultPrevented) {
          onChange();
        }
      }}
    />
  );
}
