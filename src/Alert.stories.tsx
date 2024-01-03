import { useState } from 'react';

import { Input, Select, useInputState } from '.';
import { ALERT_INTENTS, Alert, type AlertIntent } from './Alert';
import { Stack } from './Layout';
import { Panel } from './Panel';
import { ViewSource } from './storybook/ViewSource';

export function API() {
  const title = useInputState('Alert title');
  const description = useInputState('A longer description');
  const [intent, setIntent] = useState<AlertIntent>(ALERT_INTENTS[0]);
  return (
    <Stack>
      <Panel as={Stack}>
        <Input {...title} />
        <Input {...description} />
        <Select
          value={intent}
          onChange={(e) => setIntent(e.currentTarget.value as any)}
        >
          {ALERT_INTENTS.map((value) => (
            <option key={value} value={value}>
              {value}
            </option>
          ))}
        </Select>
      </Panel>
      <ViewSource>
        <Alert title={title.value} intent={intent}>
          {description.value}
        </Alert>
      </ViewSource>
    </Stack>
  );
}

export function Intents() {
  return (
    <Stack spacing="m">
      <Alert title="Convey a success message" intent="success" />
      <Alert title="Convey an error message" intent="error" />
      <Alert title="Convey a warning message" intent="warning" />
      <Alert title="Convey an info message" intent="info" />
      <Alert title="Convey a message with no intent" intent="none" />
    </Stack>
  );
}

export function WithCloseButton() {
  const props = {
    title: 'Alert Title',
    children: <>Failed to submit</>,
    onClose: () => {},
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
