import React from 'react';
import { addDecorator } from '@storybook/react';

addDecorator(storyFn => <div className="example-stack">{storyFn()}</div>);
