import * as React from 'react';
import { IoIosMoon, IoIosSunny } from 'react-icons/io/index.js';

import { Button } from './Button';
import { useDarkMode } from './theme';

export function DarkModeSwitch() {
  const [darkMode, setDarkMode] = useDarkMode();
  return (
    <Button onClick={() => setDarkMode((prev) => !prev)} variant="text">
      {darkMode ? <IoIosSunny /> : <IoIosMoon />}
    </Button>
  );
}
