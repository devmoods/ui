import React from 'react';
import { RadioGroup, Radio } from './RadioGroup';
import { render, fireEvent } from '@testing-library/react';

test('<RadioGroup />', () => {
  const { container } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={() => {}}>
      <Radio label="Pizza" value="PIZZA" />
      <Radio label="Spaghetti" value="SPAGHETTI" />
    </RadioGroup>
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      class="radioGroup"
      role="radiogroup"
    >
      <label
        class="label labelSelected"
      >
        <input
          aria-checked="true"
          checked=""
          class="input"
          name="best-food"
          type="radio"
          value="PIZZA"
        />
        <span
          class="customInput"
        />
        Pizza
      </label>
      <label
        class="label"
      >
        <input
          aria-checked="false"
          class="input"
          name="best-food"
          type="radio"
          value="SPAGHETTI"
        />
        <span
          class="customInput"
        />
        Spaghetti
      </label>
    </div>
  `);
});

test('<RadioGroup /> should call onChange when an item is clicked', () => {
  const onChange = jest.fn();

  const { getByText } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onChange}>
      <Radio label="Pizza" value="PIZZA" />
      <Radio label="Spaghetti" value="SPAGHETTI" />
    </RadioGroup>
  );

  fireEvent.click(getByText('Spaghetti'));

  expect(onChange).toHaveBeenCalledWith({
    target: {
      name: 'best-food',
      value: 'SPAGHETTI'
    }
  });
});
