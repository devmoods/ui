import { fireEvent, render } from '@testing-library/react';
import * as React from 'react';

import { Radio, RadioGroup } from './RadioGroup';

test('<RadioGroup />', () => {
  const { container } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={() => {}}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>
  );

  expect(container.firstChild).toMatchInlineSnapshot(`
    <div
      class="vstack radioGroup"
      data-radio-group="best-food"
      role="radiogroup"
      style="justify-content: flex-start; align-items: stretch; --spacing: var(--spacing-s);"
    >
      <label
        class="root"
      >
        <input
          aria-checked="true"
          aria-invalid="false"
          checked=""
          class="dmk-visually-hidden input"
          name="best-food"
          type="radio"
          value="PIZZA"
        />
        <span
          class="radio"
        />
        <span>
          Pizza
        </span>
      </label>
      <label
        class="root"
      >
        <input
          aria-checked="false"
          aria-invalid="false"
          class="dmk-visually-hidden input"
          name="best-food"
          type="radio"
          value="SPAGHETTI"
        />
        <span
          class="radio"
        />
        <span>
          Spaghetti
        </span>
      </label>
    </div>
  `);
});

test('<RadioGroup /> should call onChange when an item is clicked', () => {
  const onChange = jest.fn();

  const { getByText } = render(
    <RadioGroup name="best-food" value="PIZZA" onChange={onChange}>
      <Radio value="PIZZA">Pizza</Radio>
      <Radio value="SPAGHETTI">Spaghetti</Radio>
    </RadioGroup>
  );

  fireEvent.click(getByText('Spaghetti'));

  expect(onChange).toHaveBeenCalled();
});
