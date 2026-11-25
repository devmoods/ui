import { IoIosMoon, IoIosSunny } from 'react-icons/io';

import { Button } from './Button';
import { useDarkMode } from './theme';
import { Tooltip } from './Tooltip';
import { useText } from './useText';

export function DarkModeSwitch() {
  const t = useText();
  const [darkMode, setDarkMode] = useDarkMode();
  return (
    <Tooltip title={t(darkMode ? 'darkMode.toLight' : 'darkMode.toDark')}>
      <Button
        onClick={() => setDarkMode((prev) => !prev)}
        variant="text"
        aria-label={t('darkMode.label')}
        aria-pressed={darkMode}
      >
        {darkMode ? <IoIosSunny aria-hidden /> : <IoIosMoon aria-hidden />}
      </Button>
    </Tooltip>
  );
}
