import { type ComponentPropsWithRef, type MouseEvent } from 'react';
import { IoIosMoon, IoIosSunny } from 'react-icons/io';

import { Button } from './Button';
import { useDarkMode } from './theme';
import { Tooltip } from './Tooltip';
import { useText } from './useText';

/**
 * The props of its `<button>`, like `className`, `style` and `ref`. An
 * `aria-label` wins over the text "Dark mode".
 */
export type DarkModeSwitchProps = Omit<
  ComponentPropsWithRef<'button'>,
  'children' | 'aria-pressed'
>;

export function DarkModeSwitch({ onClick, ...props }: DarkModeSwitchProps) {
  const t = useText();
  const [darkMode, setDarkMode] = useDarkMode();
  const handleClick = (event: MouseEvent<HTMLButtonElement>) => {
    onClick?.(event);
    if (!event.defaultPrevented) {
      setDarkMode((prev) => !prev);
    }
  };
  return (
    <Tooltip title={t(darkMode ? 'darkMode.toLight' : 'darkMode.toDark')}>
      <Button
        variant="text"
        aria-label={t('darkMode.label')}
        {...props}
        onClick={handleClick}
        aria-pressed={darkMode}
      >
        {darkMode ? <IoIosSunny aria-hidden /> : <IoIosMoon aria-hidden />}
      </Button>
    </Tooltip>
  );
}
