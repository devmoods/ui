import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';
import { vi } from 'vitest';

import { Radio, RadioGroup } from './RadioGroup';

test('<RadioGroup />', () => {
  const { container } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={() => {}}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>,
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      class="_vstack_0151c2 _radioGroup_f39259 _stack--spacing-s_0151c2"
      data-radio-group="best-food"
      data-variant="normal"
      role="radiogroup"
      style="justify-content: flex-start; align-items: stretch;"
    >
      <label
        class="_root_f39259"
        data-checked="true"
      >
        <input
          aria-checked="true"
          aria-invalid="false"
          checked=""
          class="dmk-visually-hidden _input_f39259"
          name="best-food"
          type="radio"
          value="PIZZA"
        />
        <span
          aria-hidden="true"
          class="_radio_f39259"
        />
        <span>
          Pizza
        </span>
      </label>
      <label
        class="_root_f39259"
        data-checked="false"
      >
        <input
          aria-checked="false"
          aria-invalid="false"
          class="dmk-visually-hidden _input_f39259"
          name="best-food"
          type="radio"
          value="SPAGHETTI"
        />
        <span
          aria-hidden="true"
          class="_radio_f39259"
        />
        <span>
          Spaghetti
        </span>
      </label>
    </div>
  `);
});

test('<RadioGroup /> should call onChange when an item is clicked', () => {
  const onChange = vi.fn();

  const { getByText } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onChange}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>,
  );

  fireEvent.click(getByText('Spaghetti'));

  expect(onChange).toHaveBeenCalled();
});
