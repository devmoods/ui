import { action } from '@storybook/addon-actions';
import * as React from 'react';

import { Alert } from './Alert';
import { Stack } from './Layout';

export default {
  title: 'Alert',
  component: Alert
};

export function Intents() {
  return (
    <Stack spacing="m">
      <Alert title="Convey a success message" intent="success"></Alert>
      <Alert title="Convey an error message" intent="error"></Alert>
      <Alert title="Convey a warning message" intent="warning"></Alert>
      <Alert title="Convey an info message" intent="info"></Alert>
      <Alert title="Convey a message with no intent" intent="none"></Alert>
    </Stack>
  );
}

export function WithCloseButton() {
  const props = {
    title: 'Alert Title',
    children: <>Failed to submit</>,
    onClose: action('onClose')
  };
  return (
    <Stack spacing="m">
      <Alert {...props} intent="success" />
      <Alert {...props} intent="error" />
      <Alert {...props} intent="warning" />
      <Alert {...props} intent="info" />
      <Alert {...props} intent="none" />
    </Stack>
  );
}
