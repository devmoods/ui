import React, { useState } from 'react';
import { Input } from './Input';
import { Button } from './Button';
import { Counter } from './Counter';
import { Select } from './Select';
import { CircularProgress } from './CircularProgress';
import { Checkbox } from './Checkbox';
import { Alert } from './Alert';
import { AccordionRow, Accordion } from './Accordion';
import { Popover } from './Popover';
import { Stack } from './Layout';

export default {
  title: '@Devmoods UI'
};

function Section({ component, children }: any) {
  return (
    <div>
      <h3
        style={{
          marginBottom: 24,
          padding: '12px 0',
          borderBottom: '2px dashed #eee'
        }}
      >
        <code>{`<${component}/>`}</code>
      </h3>
      {children}
    </div>
  );
}

export function Basic() {
  const [checked, setChecked] = useState(false);
  return (
    <>
      <h1
        style={{
          background: '#282828',
          color: 'white',
          fontSize: 80,
          padding: 16,
          fontWeight: 600,
          letterSpacing: -2,
          transform: 'rotate(1deg)',
          userSelect: 'none'
        }}
      >
        @devmoods/ui
      </h1>

      <Stack spacing={48}>
        <Section component="Input">
          <Input
            label="Username"
            hint="A short memorable name"
            placeholder="james"
          />
        </Section>

        <Section component="Checkbox">
          <Checkbox
            label="I understand"
            checked={checked}
            onChange={e => setChecked(e.target.checked)}
          />
        </Section>

        <Section component="Counter">
          <Counter id="" name="" value={0} onChange={() => {}} />
        </Section>

        <Section component="Select">
          <Select
            options={[
              ['', ''],
              ['A', 'Label A'],
              ['B', 'Label B']
            ]}
          />
        </Section>

        <Section component="CircularProgress">
          <Stack horizontal>
            <CircularProgress />
            <CircularProgress size={32} thickness={2} />
          </Stack>
        </Section>

        <Section component="Button">
          <Stack alignItems="flex-start">
            <Stack horizontal>
              <Button>Submit</Button>
              <Button variant="text">Go back</Button>
            </Stack>

            <Button color="#343434">Continue with Google</Button>
          </Stack>
        </Section>

        <Section component="Alert">
          <Alert title="Error" intent="error" onClose={() => {}}>
            Something happened.
          </Alert>
        </Section>

        <Section component="Accordion">
          <Accordion>
            <AccordionRow title="Question A">Yes, we can!</AccordionRow>
            <AccordionRow title="Question B">
              Just press this button <Button>Submit</Button>
            </AccordionRow>
          </Accordion>
        </Section>
      </Stack>
    </>
  );
}
