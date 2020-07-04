import React from 'react';
import { addDecorator } from '@storybook/react';
import { ThemeProvider } from '../src/theme';

addDecorator(storyFn => (
  <ThemeProvider>
    <div className="example-stack">{storyFn()}</div>
  </ThemeProvider>
));
