'use client';

import {
  Checkbox,
  CheckboxGroup,
  Radio,
  RadioGroup,
  Stack,
  useCheckboxGroupState,
  useRadioGroupState,
} from '@devmoods/ui';
import { useState } from 'react';

const noop = () => {};

function Radios({ id, error }: { id: string; error?: boolean }) {
  return (
    <RadioGroup
      id={id}
      name={id}
      aria-label={id}
      variant="chips"
      value="checked"
      onChange={noop}
      error={error}
    >
      <Radio value="open">Open</Radio>
      <Radio value="checked">Checked</Radio>
      <Radio value="disabled" disabled>
        Disabled
      </Radio>
    </RadioGroup>
  );
}

function Checkboxes({ id, error }: { id: string; error?: boolean }) {
  return (
    <CheckboxGroup
      id={id}
      name={id}
      aria-label={id}
      variant="chips"
      value={['checked']}
      onChange={noop}
      error={error}
    >
      <Checkbox value="open">Open</Checkbox>
      <Checkbox value="checked">Checked</Checkbox>
      <Checkbox value="disabled" disabled>
        Disabled
      </Checkbox>
      <Checkbox value="own" error>
        Own error
      </Checkbox>
    </CheckboxGroup>
  );
}

// Chips with and without error, to compare their published CSS, and chips
// that can be picked.
export default function Page() {
  const one = useRadioGroupState('a');
  const many = useCheckboxGroupState(['a']);
  const [some, setSome] = useState(true);
  const [shown, setShown] = useState(false);

  return (
    <Stack padding="m" spacing="l">
      <Radios id="radios" />
      <Radios id="radios-error" error />
      <Checkboxes id="checkboxes" />
      <Checkboxes id="checkboxes-error" error />
      <RadioGroup
        id="pick-one"
        name="pick-one"
        aria-label="Pick one"
        variant="chips"
        {...one}
      >
        <Radio value="a">A</Radio>
        <Radio value="b">B</Radio>
      </RadioGroup>
      <CheckboxGroup
        id="pick-many"
        name="pick-many"
        aria-label="Pick many"
        variant="chips"
        {...many}
      >
        <Checkbox value="a">A</Checkbox>
        <Checkbox value="b">B</Checkbox>
      </CheckboxGroup>
      <CheckboxGroup
        id="partly"
        name="partly"
        aria-label="Partly"
        variant="chips"
        value={['some', 'all']}
        onChange={noop}
      >
        <Checkbox value="none">None</Checkbox>
        <Checkbox value="some" indeterminate={some}>
          Some
        </Checkbox>
        <Checkbox value="all">All</Checkbox>
      </CheckboxGroup>
      {shown && (
        <Checkbox checked indeterminate={some} onChange={noop}>
          Normal
        </Checkbox>
      )}
      <button type="button" onClick={() => setShown(true)}>
        Show the normal checkbox
      </button>
      <button type="button" onClick={() => setSome(false)}>
        Pick the rest
      </button>
    </Stack>
  );
}
