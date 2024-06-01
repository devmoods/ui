import { IoIosMoon, IoIosSunny } from 'react-icons/io';

import { Button } from './Button';
import { useDarkMode } from './theme';
import { Tooltip } from './Tooltip';

export function DarkModeSwitch() {
  const [darkMode, setDarkMode] = useDarkMode();
  return (
    <Tooltip title={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}>
      <Button onClick={() => setDarkMode((prev) => !prev)} variant="text">
        {darkMode ? <IoIosSunny /> : <IoIosMoon />}
      </Button>
    </Tooltip>
  );
}
