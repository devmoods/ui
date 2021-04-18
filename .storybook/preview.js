import '../dist/global.css';

import { addDecorator } from '@storybook/react';
import * as React from 'react';

import { ThemeProvider } from '../src/theme';

addDecorator(storyFn => (
  <ThemeProvider>
    <div style={{ padding: 20 }}>{storyFn()}</div>
  </ThemeProvider>
));
