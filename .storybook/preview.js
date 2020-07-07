import React from 'react';
import { addDecorator } from '@storybook/react';
import { ThemeProvider } from '../src/theme';

addDecorator(storyFn => (
  <ThemeProvider>
    <div style={{ padding: 20 }}>{storyFn()}</div>
  </ThemeProvider>
));
