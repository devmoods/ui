'use client';
import {
  Checkbox,
  Counter,
  DarkModeSwitch,
  RadioGroup,
  Radio,
  SearchInput,
  Rating,
  Slider,
  PullToRefresh,
  Stack,
  Spreadsheet,
  FileInput,
  CheckboxGroup,
} from '@devmoods/ui';
import { useState } from 'react';

function PullList() {
  const [count, setCount] = useState(0);
  return (
    <PullToRefresh onRefresh={() => setCount((n) => n + 1)}>
      <div data-testid="pull">Refreshes {count}</div>
    </PullToRefresh>
  );
}

export default function Page() {
  return (
    <Stack padding="m" spacing="m">
      <PullList />
      <Checkbox indeterminate disabled>
        Some
      </Checkbox>
      <Checkbox checked disabled>
        All
      </Checkbox>
      <Counter compact aria-label="Quantity" defaultValue={3} />
      <div>
        <DarkModeSwitch />
      </div>
      <div dir="rtl" style={{ overflow: 'auto' }}>
        <Rating aria-label="Quality" />
      </div>
      <div style={{ width: 'fit-content' }}>
        <RadioGroup
          onChange={() => {}}
          as={Stack}
          horizontal
          variant="toggleGroup"
          aria-label="Size"
        >
          <Radio value="s">S</Radio>
          <Radio value="m">M</Radio>
        </RadioGroup>
      </div>
      <SearchInput
        label="Find"
        defaultValue="text"
        endAdornment={
          <button type="button" style={{ width: 44, height: 44 }}>
            Go
          </button>
        }
      />
      <Slider aria-label="Speed" />
      <FileInput disabled>Upload</FileInput>
      <CheckboxGroup
        name="extras"
        value={[]}
        onChange={() => {}}
        variant="chips"
      >
        <Checkbox value="other">Other</Checkbox>
      </CheckboxGroup>
      <Spreadsheet
        aria-label="Sheet"
        columnWidth={40}
        defaultValue={[['A', 'B']]}
      />
    </Stack>
  );
}
