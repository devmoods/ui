import * as React from 'react';

import { Button } from './Button';
import { Counter } from './Counter';
import { Input } from './Input';
import { Stack } from './Layout';
import { Select } from './Select';
import { Switch } from './Switch';
import { useBoolean } from './useBoolean';

export const Basic = () => {
  const error = useBoolean(false);
  const disabled = useBoolean(false);
  return (
    <Stack horizontal alignItems="center">
      <Input
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        placeholder="Write something..."
      />
      <Select
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        options={[
          ['a', 'Option A'],
          ['b', 'Option B']
        ]}
      />
      <Counter id="" name="" value={0} onChange={() => {}} />
      <Button
        style={{ minWidth: 120, alignSelf: 'start' }}
        disabled={disabled.value}
      >
        Submit
      </Button>
    </Stack>
  );
};

export function Login() {
  const handleSubmit: React.FormEventHandler<HTMLFormElement> = e => {
    e.preventDefault();
  };

  return (
    <Stack as="form" onSubmit={handleSubmit} spacing="xl">
      <Input name="username" label="Username" />
      <Input name="password" label="Password" />
      <Switch name="consent">Accept the terms</Switch>
      <Button type="submit">Login</Button>
    </Stack>
  );
}
