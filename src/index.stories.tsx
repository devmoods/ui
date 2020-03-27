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

export default {
  title: 'All'
};

export function Basic() {
  const [checked, setChecked] = useState(false);
  return (
    <>
      <Input
        label="Username"
        hint="A short memorable name"
        placeholder="james"
      />
      <Checkbox
        label="I understand"
        checked={checked}
        onChange={e => setChecked(e.target.checked)}
      />
      <Counter id="" name="" value={0} onChange={() => {}} />
      <Select
        options={[
          ['', ''],
          ['A', 'Label A'],
          ['B', 'Label B']
        ]}
      />
      <CircularProgress />
      <Button>Submit</Button>
      <Button variant="text">Go back</Button>
      <Alert title="Error" intent="error" onClose={() => {}}>
        Something happened.
      </Alert>

      <Accordion>
        <AccordionRow title="Question A">Yes, we can!</AccordionRow>
        <AccordionRow title="Question B">
          Just press this button <Button>Submit</Button>
        </AccordionRow>
      </Accordion>

      <Popover label="Settings">Hello WOrld</Popover>
    </>
  );
}
