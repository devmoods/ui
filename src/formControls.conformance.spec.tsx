// The rules every form field follows (see "API" in AGENTS.md), checked the
// same way for all of them. A field that does not have a feature says why,
// in `notApplicable`.
//
// Each field gets `data-testid="field"`. It ends up on the element that
// takes the other HTML props: the input, select or button, or the group.
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { type UserEvent, userEvent } from '@testing-library/user-event';
import { createRef, type ReactElement, useState } from 'react';
import { flushSync } from 'react-dom';

import { Checkbox } from './Checkbox';
import { CheckboxGroup } from './CheckboxGroup';
import { Combobox } from './Combobox';
import { Counter } from './Counter';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { FileInput } from './FileInput';
import { Input } from './Input';
import { MessageInput } from './MessageInput';
import { NumberInput } from './NumberInput';
import { OtpInput } from './OtpInput';
import { Picker } from './Picker';
import { Radio, RadioGroup } from './RadioGroup';
import { Rating } from './Rating';
import { SearchInput } from './SearchInput';
import { Segment, SegmentedControl } from './SegmentedControl';
import { Select } from './Select';
import { Slider } from './Slider';
import { Switch } from './Switch';
import { createTheme } from './theme';
import { ThemePicker } from './ThemePicker';
import { TimePicker } from './TimePicker';

// The props differ from field to field, and the tests pass them on as they
// are.
// oxlint-disable-next-line typescript/no-explicit-any
type Props = Record<string, any>;

interface FormControl {
  name: string;
  render: (props: Props) => ReactElement;
  /** The element with `aria-invalid`, the hint and the error. Default: the field. */
  invalidTarget?: () => HTMLElement;
  /** The prop that gives it `aria-invalid`. Default: `aria-invalid`. */
  ariaInvalidProp?: string;
  /** The value the user sees. */
  shown: (field: HTMLElement) => string;
  /** Props with a value, for a field that is controlled. */
  controlled: Props;
  /** The prop that holds a controlled value. Default: `value`. */
  valueProp?: string;
  /**
   * Props with a default value, for a field that keeps its own value. Left
   * out for a field that is always controlled.
   */
  uncontrolled?: Props;
  /** Changes the value like a user does. */
  change: (user: UserEvent, field: HTMLElement) => Promise<void>;
  /** Everything a user can try to change the value with. */
  tries: (user: UserEvent, field: HTMLElement) => Promise<void>;
  /**
   * A handler of the user, and an action that changes the value or opens a
   * popup unless the handler prevents the default. The handler prevents
   * the default after `arm()` is called.
   */
  prevented?: {
    prop: string;
    action: (
      user: UserEvent,
      field: HTMLElement,
      arm: () => void,
    ) => Promise<void>;
  };
  /** `error` is text with `label` and `hint`, or only true or false. */
  error?: 'text' | 'boolean';
  notApplicable: Partial<Record<Feature, string>>;
}

type Feature = 'readOnly' | 'reset' | 'prevented' | 'error';

const inputValue = (field: HTMLElement) => (field as HTMLInputElement).value;

// The new value from what a field gives `onChange`: an event, or the value.
const fromChange = (arg: unknown, valueProp: string): unknown => {
  if (arg && typeof arg === 'object' && 'target' in arg) {
    const target = arg.target as { value: unknown; checked?: boolean };
    return valueProp === 'checked' ? target.checked : target.value;
  }
  return arg;
};

const checked = (field: HTMLElement) =>
  String((field as HTMLInputElement).checked);

// The checked radio of a group, or nothing.
const checkedRadio = (group: HTMLElement) =>
  within(group)
    .queryAllByRole('radio')
    .find((radio) => (radio as HTMLInputElement).checked)
    ?.getAttribute('value') ?? '';

const typeText =
  (text: string) => async (user: UserEvent, field: HTMLElement) => {
    await user.click(field);
    await user.keyboard(text);
  };

// Leaves the field, which fixes typed text in some fields.
const blur = async (user: UserEvent, field: HTMLElement) => {
  act(() => field.focus());
  await user.tab();
};

// Clicks a button when there is one a user can see.
const clickIfThere = async (user: UserEvent, element: HTMLElement | null) => {
  if (element) {
    await user.click(element);
  }
};

// Types, after the handler of the user is armed.
const armedText =
  (text: string) =>
  async (user: UserEvent, field: HTMLElement, arm: () => void) => {
    arm();
    await typeText(text)(user, field);
  };

// Opens the popup and closes it with Escape, then presses Arrow Down,
// which opens it again unless the handler of the user prevents it.
const arrowDownAfterEscape = async (
  user: UserEvent,
  field: HTMLElement,
  arm: () => void,
) => {
  await user.click(field);
  await user.keyboard('{Escape}');
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  arm();
  await user.keyboard('{ArrowDown}');
};

// The two fields in a DateTimePicker.
const dateField = () => screen.getByRole('combobox', { name: 'Date' });
const timeField = () => screen.getByRole('combobox', { name: 'Time' });

const fruits = [
  { value: 'apple', label: 'Apple' },
  { value: 'banana', label: 'Banana' },
];

const themes = [
  { value: 'green', label: 'Green', theme: createTheme({}) },
  { value: 'blue', label: 'Blue', theme: createTheme({}) },
];

const controls: FormControl[] = [
  {
    name: 'Input',
    render: (props) => <Input {...props} />,
    shown: inputValue,
    controlled: { value: 'abc', onChange: () => {} },
    uncontrolled: { defaultValue: 'abc' },
    change: typeText('x'),
    tries: async (user, field) => {
      await typeText('x{Backspace}{Backspace}')(user, field);
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('x') },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'Input multiline',
    render: (props) => <Input multiline {...props} />,
    shown: inputValue,
    controlled: { value: 'abc', onChange: () => {} },
    uncontrolled: { defaultValue: 'abc' },
    change: typeText('x'),
    tries: async (user, field) => {
      await typeText('x{Backspace}{Backspace}{Enter}')(user, field);
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('x') },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'NumberInput',
    render: (props) => <NumberInput {...props} />,
    shown: inputValue,
    controlled: { value: '5', onChange: () => {} },
    uncontrolled: { defaultValue: '5', min: 10 },
    change: typeText('1'),
    tries: async (user, field) => {
      await typeText('1{Backspace}{Backspace}')(user, field);
      // Leaving the field clamps the value to `min`.
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('1') },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'SearchInput',
    render: (props) => <SearchInput {...props} />,
    shown: inputValue,
    controlled: { value: 'abc', onChange: () => {} },
    uncontrolled: { defaultValue: 'abc' },
    change: typeText('x'),
    tries: async (user, field) => {
      await typeText('x{Escape}')(user, field);
      await clickIfThere(
        user,
        screen.queryByRole('button', { name: 'Clear search' }),
      );
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('{Escape}') },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'MessageInput',
    render: (props) => <MessageInput onSubmit={() => {}} {...props} />,
    shown: inputValue,
    controlled: { value: 'abc', onChange: () => {} },
    uncontrolled: { defaultValue: 'abc' },
    change: typeText('x'),
    tries: async (user, field) => {
      // Sending empties a field that keeps its own text.
      await typeText('x{Backspace}{Shift>}{Enter}{/Shift}{Enter}')(user, field);
      await clickIfThere(user, screen.getByRole('button', { name: 'Send' }));
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('x{Enter}') },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'OtpInput',
    render: (props) => <OtpInput {...props} />,
    shown: inputValue,
    controlled: { value: '12', onChange: () => {} },
    uncontrolled: { defaultValue: '12' },
    change: typeText('3'),
    tries: async (user, field) => {
      await typeText('3{Backspace}{Backspace}')(user, field);
      await user.click(field);
      await user.paste('654321');
    },
    prevented: {
      prop: 'onPaste',
      action: async (user, field, arm) => {
        arm();
        await user.click(field);
        await user.paste('654321');
      },
    },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'FileInput',
    render: (props) => <FileInput {...props}>Files</FileInput>,
    shown: (field) => `${(field as HTMLInputElement).files?.length ?? 0}`,
    controlled: {},
    uncontrolled: {},
    change: (user, field) =>
      user.upload(field, new File(['a'], 'a.txt', { type: 'text/plain' })),
    tries: async (user, field) => {
      const file = new File(['a'], 'a.txt', { type: 'text/plain' });
      await user.upload(field, file);
      fireEvent.drop(field.closest('label')!, {
        dataTransfer: { files: [file], items: [file] },
      });
    },
    prevented: {
      prop: 'onClick',
      action: (user, field, arm) => {
        arm();
        return user.upload(
          field,
          new File(['a'], 'a.txt', { type: 'text/plain' }),
        );
      },
    },
    error: 'text',
    notApplicable: {
      readOnly: 'HTML has no read-only file field. Use disabled.',
      reset: 'The browser empties it. jsdom keeps the files of upload().',
    },
  },
  {
    name: 'Counter',
    render: (props) => <Counter {...props} />,
    shown: inputValue,
    controlled: { value: 3, onChange: () => {} },
    uncontrolled: { defaultValue: 3, min: 5 },
    change: typeText('{ArrowUp}'),
    tries: async (user, field) => {
      await typeText('{ArrowUp}{ArrowDown}{Home}{End}1')(user, field);
      await clickIfThere(
        user,
        screen.getByRole('button', { name: 'Increase' }),
      );
      await clickIfThere(
        user,
        screen.getByRole('button', { name: 'Decrease' }),
      );
      // Leaving the field clamps the value to `min`.
      await blur(user, field);
    },
    prevented: { prop: 'onKeyDown', action: armedText('{ArrowUp}') },
    error: 'boolean',
    notApplicable: {},
  },
  {
    name: 'Checkbox',
    render: (props) => <Checkbox {...props}>Accept</Checkbox>,
    shown: checked,
    controlled: { checked: true, onChange: () => {} },
    valueProp: 'checked',
    uncontrolled: { defaultChecked: true },
    change: (user, field) => user.click(field),
    tries: async (user, field) => {
      await user.click(field);
      await user.click(screen.getByText('Accept'));
      field.focus();
      await user.keyboard(' ');
    },
    error: 'boolean',
    notApplicable: {
      readOnly: 'HTML has no read-only checkbox. Use disabled.',
      prevented:
        'A lone checkbox has no behavior of its own. CheckboxGroup checks it for a group.',
    },
  },
  {
    name: 'CheckboxGroup',
    render: ({
      value,
      onChange,
      onCheckboxChange,
      checkboxAriaInvalid,
      ...props
    }) => (
      <CheckboxGroup
        name="group"
        value={value ?? []}
        onChange={onChange ?? (() => {})}
        {...props}
      >
        <Checkbox value="a">A</Checkbox>
        <Checkbox
          value="b"
          onChange={onCheckboxChange}
          aria-invalid={checkboxAriaInvalid}
        >
          B
        </Checkbox>
      </CheckboxGroup>
    ),
    invalidTarget: () => screen.getByRole('checkbox', { name: 'B' }),
    ariaInvalidProp: 'checkboxAriaInvalid',
    shown: () =>
      screen
        .getAllByRole<HTMLInputElement>('checkbox')
        .filter((el) => el.checked)
        .map((el) => el.value)
        .join(','),
    controlled: { value: ['a'] },
    change: (user) => user.click(screen.getByRole('checkbox', { name: 'B' })),
    tries: async (user) => {
      await user.click(screen.getByRole('checkbox', { name: 'B' }));
      await user.click(screen.getByText('B'));
      screen.getByRole('checkbox', { name: 'A' }).focus();
      await user.keyboard(' ');
    },
    error: 'boolean',
    notApplicable: {
      readOnly: 'HTML has no read-only checkbox. Use disabled.',
      prevented:
        'Tested in CheckboxGroup.spec.tsx; jsdom flips a controlled checkbox twice when click is prevented in onChange.',
    },
  },
  {
    name: 'Switch',
    render: (props) => <Switch {...props}>Accept</Switch>,
    shown: checked,
    controlled: { checked: true, onChange: () => {} },
    valueProp: 'checked',
    uncontrolled: { defaultChecked: true },
    change: (user, field) => user.click(field),
    tries: async (user, field) => {
      await user.click(field);
      await user.click(screen.getByText('Accept'));
      field.focus();
      await user.keyboard(' ');
    },
    error: 'boolean',
    notApplicable: {
      readOnly: 'HTML has no read-only checkbox. Use disabled.',
      prevented:
        'A lone checkbox has no behavior of its own. CheckboxGroup checks it for a group.',
    },
  },
  {
    name: 'Radio',
    render: (props) => (
      <Radio name="solo" value="a" {...props}>
        Accept
      </Radio>
    ),
    shown: checked,
    controlled: { checked: false, onChange: () => {} },
    valueProp: 'checked',
    uncontrolled: { defaultChecked: false },
    change: (user, field) => user.click(field),
    tries: async (user, field) => {
      await user.click(field);
      await user.click(screen.getByText('Accept'));
      field.focus();
      await user.keyboard(' ');
    },
    error: 'boolean',
    notApplicable: {
      readOnly: 'HTML has no read-only radio. Use disabled.',
      prevented:
        'A lone radio has no behavior of its own. RadioGroup checks it for a group.',
    },
  },
  {
    name: 'RadioGroup',
    render: ({
      value,
      onChange,
      onRadioChange,
      radioAriaInvalid,
      ...props
    }) => (
      <RadioGroup value={value} onChange={onChange ?? (() => {})} {...props}>
        <Radio value="a">A</Radio>
        <Radio
          value="b"
          onChange={onRadioChange}
          aria-invalid={radioAriaInvalid}
        >
          B
        </Radio>
      </RadioGroup>
    ),
    invalidTarget: () => screen.getByRole('radio', { name: 'B' }),
    ariaInvalidProp: 'radioAriaInvalid',
    shown: checkedRadio,
    controlled: { value: 'a' },
    change: (user) => user.click(screen.getByRole('radio', { name: 'B' })),
    tries: async (user) => {
      await user.click(screen.getByRole('radio', { name: 'B' }));
      await user.click(screen.getByText('B'));
      screen.getByRole('radio', { name: 'A' }).focus();
      await user.keyboard('{ArrowDown}');
    },
    // An option's own onChange runs first, and can keep the group as it is.
    prevented: {
      prop: 'onRadioChange',
      action: (user, _field, arm) => {
        arm();
        return user.click(screen.getByRole('radio', { name: 'B' }));
      },
    },
    error: 'boolean',
    notApplicable: {
      readOnly: 'HTML has no read-only radio. Use disabled.',
    },
  },
  {
    name: 'SegmentedControl',
    render: ({ onSegmentChange, ...props }) => (
      <SegmentedControl aria-label="Show" {...props}>
        <Segment value="a">A</Segment>
        <Segment value="b" count={2} onChange={onSegmentChange}>
          B
        </Segment>
      </SegmentedControl>
    ),
    shown: checkedRadio,
    controlled: { value: 'a', onChange: () => {} },
    uncontrolled: { defaultValue: 'a' },
    change: (user) => user.click(screen.getByRole('radio', { name: 'B 2' })),
    tries: async (user) => {
      await user.click(screen.getByRole('radio', { name: 'B 2' }));
      await user.click(screen.getByText('B'));
      screen.getByRole('radio', { name: 'A' }).focus();
      await user.keyboard('{ArrowRight}');
    },
    // A segment's own onChange runs first, and can keep the value.
    prevented: {
      prop: 'onSegmentChange',
      action: (user, _field, arm) => {
        arm();
        return user.click(screen.getByRole('radio', { name: 'B 2' }));
      },
    },
    notApplicable: {
      readOnly: 'HTML has no read-only radio. Use disabled.',
      error: 'It switches views and filters, so it has no error state.',
    },
  },
  {
    name: 'ThemePicker',
    render: ({ value, onChange, ...props }) => (
      <ThemePicker
        label="Theme"
        options={themes}
        value={value}
        onChange={onChange ?? (() => {})}
        {...props}
      />
    ),
    shown: checkedRadio,
    controlled: { value: 'green' },
    change: (user) => user.click(screen.getByRole('radio', { name: /Blue/ })),
    tries: async (user) => {
      await user.click(screen.getByRole('radio', { name: /Blue/ }));
      await user.click(screen.getByText('Blue'));
      screen.getByRole('radio', { name: /Green/ }).focus();
      await user.keyboard('{ArrowDown}');
    },
    notApplicable: {
      readOnly: 'HTML has no read-only radio. Use disabled.',
      prevented: 'Covered by the canceled radio activation test.',
      error: 'It has no error state.',
    },
  },
  {
    name: 'Slider',
    render: (props) => <Slider aria-label="Volume" {...props} />,
    shown: inputValue,
    controlled: { value: 20, onChange: () => {} },
    uncontrolled: { defaultValue: 20 },
    change: async (_user, field) => {
      fireEvent.change(field, { target: { value: '30' } });
    },
    tries: async (user, field) => {
      await user.click(field);
      field.focus();
      await user.keyboard('{ArrowRight}{End}');
    },
    notApplicable: {
      readOnly: 'HTML has no read-only range field. Use disabled.',
      prevented:
        "It is a plain range input with no behavior of its own. The keys and the pointer are the browser's.",
      error: 'It has no error state.',
    },
  },
  {
    name: 'Rating',
    render: (props) => <Rating aria-label="Stars" {...props} />,
    shown: checkedRadio,
    controlled: { value: 2, onChange: () => {} },
    uncontrolled: { defaultValue: 2 },
    change: (user) => user.click(screen.getByLabelText('4 stars')),
    tries: async (user) => {
      await user.click(screen.getByLabelText('4 stars'));
      screen.getByLabelText('2 stars').focus();
      await user.keyboard('{ArrowRight}');
    },
    notApplicable: {
      readOnly: 'HTML has no read-only radio. Use disabled.',
      prevented: 'Covered by the canceled radio activation test.',
      error: 'It has no error state.',
    },
  },
  {
    name: 'Select',
    render: (props) => (
      <Select {...props}>
        <option value="a">A</option>
        <option value="b">B</option>
      </Select>
    ),
    shown: inputValue,
    controlled: { value: 'a', onChange: () => {} },
    uncontrolled: { defaultValue: 'a' },
    change: (user, field) => user.selectOptions(field, 'b'),
    tries: async (user, field) => {
      await user.selectOptions(field, 'b').catch(() => {});
      field.focus();
      await user.keyboard('{ArrowDown}');
    },
    error: 'text',
    notApplicable: {
      readOnly: 'HTML has no read-only select. Use disabled.',
      prevented: 'It has no behavior of its own to prevent.',
    },
  },
  {
    name: 'Picker',
    render: (props) => (
      <Picker sheet={false} clearable options={fruits} {...props} />
    ),
    shown: (field) => field.textContent ?? '',
    controlled: { value: 'apple', onChange: () => {} },
    uncontrolled: { defaultValue: 'apple' },
    change: async (user, field) => {
      await user.click(field);
      await user.click(await screen.findByRole('option', { name: 'Banana' }));
    },
    tries: async (user, field) => {
      await user.click(field);
      field.focus();
      await user.keyboard('{ArrowDown}{Enter}b');
      await clickIfThere(user, screen.queryByRole('button', { name: 'Clear' }));

      expect(screen.queryByRole('listbox')).toBeNull();
    },
    prevented: {
      prop: 'onKeyDown',
      action: async (user, field, arm) => {
        arm();
        field.focus();
        await user.keyboard('{ArrowDown}');
      },
    },
    error: 'text',
    notApplicable: {
      readOnly: 'It is a button, like a select. Use disabled.',
    },
  },
  {
    name: 'Picker multiple',
    render: (props) => (
      <Picker sheet={false} multiple options={fruits} {...props} />
    ),
    shown: (field) => field.textContent ?? '',
    controlled: { value: ['apple'], onChange: () => {} },
    uncontrolled: { defaultValue: ['apple'] },
    change: async (user, field) => {
      await user.click(field);
      await user.click(await screen.findByRole('option', { name: 'Banana' }));
      await user.keyboard('{Escape}');
    },
    tries: async (user, field) => {
      await user.click(field);
      field.focus();
      await user.keyboard('{ArrowDown}{Enter}b');

      expect(screen.queryByRole('listbox')).toBeNull();
    },
    prevented: {
      prop: 'onKeyDown',
      action: async (user, field, arm) => {
        arm();
        field.focus();
        await user.keyboard('{ArrowDown}');
      },
    },
    error: 'text',
    notApplicable: {
      readOnly: 'It is a button, like a select. Use disabled.',
    },
  },
  {
    name: 'Combobox',
    render: (props) => (
      <Combobox
        suggestions={['Apple', 'Banana']}
        value=""
        onChange={() => {}}
        {...props}
      />
    ),
    shown: inputValue,
    controlled: { value: 'A' },
    change: typeText('p'),
    tries: async (user, field) => {
      await typeText('{ArrowDown}{Enter}p')(user, field);

      expect(screen.queryByRole('listbox')).toBeNull();
    },
    prevented: {
      prop: 'onKeyDown',
      action: async (user, field, arm) => {
        arm();
        act(() => field.focus());
        await user.keyboard('{ArrowDown}');
      },
    },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'DatePicker',
    render: (props) => <DatePicker {...props} />,
    shown: inputValue,
    controlled: { value: new Date(2026, 9, 17), onChange: () => {} },
    uncontrolled: { defaultValue: new Date(2026, 9, 17) },
    change: typeText('{Control>}a{/Control}2026-01-01{Enter}'),
    tries: async (user, field) => {
      await clickIfThere(
        user,
        screen.getByRole('button', { name: 'Choose date' }),
      );
      await typeText('{ArrowDown}{Enter}')(user, field);
      await user.keyboard('{Control>}a{/Control}2026-01-01{Enter}');
      await blur(user, field);

      expect(screen.queryByRole('dialog')).toBeNull();
    },
    prevented: { prop: 'onKeyDown', action: arrowDownAfterEscape },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'DateRangePicker',
    // It has a name for each date.
    render: ({ name, ...props }) => (
      <DateRangePicker
        clearable
        startName={name && `${name}-start`}
        endName={name && `${name}-end`}
        {...props}
      />
    ),
    shown: inputValue,
    controlled: {
      value: { start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) },
      onChange: () => {},
    },
    uncontrolled: {
      defaultValue: {
        start: new Date(2026, 9, 17),
        end: new Date(2026, 9, 20),
      },
    },
    change: typeText('{Control>}a{/Control}2026-01-01 - 2026-01-05{Enter}'),
    tries: async (user, field) => {
      await clickIfThere(
        user,
        screen.getByRole('button', { name: 'Choose dates' }),
      );
      await clickIfThere(
        user,
        screen.queryByRole('button', { name: 'Clear dates' }),
      );
      await typeText('{ArrowDown}{Enter}{ArrowRight}{Enter}')(user, field);
      await user.keyboard(
        '{Control>}a{/Control}2026-01-01 - 2026-01-05{Enter}',
      );
      await blur(user, field);

      expect(screen.queryByRole('dialog')).toBeNull();
    },
    prevented: { prop: 'onKeyDown', action: arrowDownAfterEscape },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'TimePicker',
    render: (props) => <TimePicker {...props} />,
    shown: inputValue,
    controlled: { value: '10:00', onChange: () => {} },
    uncontrolled: { defaultValue: '10:00' },
    change: typeText('{Control>}a{/Control}11:00{Enter}'),
    tries: async (user, field) => {
      await clickIfThere(
        user,
        screen.getByRole('button', { name: 'Choose time' }),
      );
      await typeText('{ArrowDown}{Enter}')(user, field);
      await user.keyboard('{Control>}a{/Control}11:00{Enter}');
      await blur(user, field);

      expect(screen.queryByRole('dialog')).toBeNull();
    },
    prevented: { prop: 'onKeyDown', action: arrowDownAfterEscape },
    error: 'text',
    notApplicable: {},
  },
  {
    name: 'DateTimePicker',
    render: (props) => <DateTimePicker clearable {...props} />,
    invalidTarget: dateField,
    shown: () => `${inputValue(dateField())} ${inputValue(timeField())}`,
    controlled: { value: new Date(2026, 9, 17, 10, 0), onChange: () => {} },
    change: async (user) => {
      await user.clear(timeField());
      await user.keyboard('11:00{Enter}');
    },
    tries: async (user) => {
      for (const name of [
        'Choose date',
        'Choose time',
        'Clear date and time',
      ]) {
        await user.click(screen.getByRole('button', { name }));
      }
      await typeText('{Control>}a{/Control}2026-01-01{Enter}')(
        user,
        dateField(),
      );
      await typeText('{Control>}a{/Control}11:00{Enter}')(user, timeField());
      await blur(user, timeField());

      expect(screen.queryByRole('dialog')).toBeNull();
    },
    prevented: {
      prop: 'onKeyDown',
      action: (user, _field, arm) =>
        arrowDownAfterEscape(user, timeField(), arm),
    },
    error: 'text',
    notApplicable: {},
  },
];

// jsdom has no layout. Ariakit only moves focus to elements that take up
// room on the screen.
beforeAll(() => {
  Element.prototype.scrollIntoView = vi.fn();
  vi.spyOn(HTMLElement.prototype, 'getClientRects').mockImplementation(
    () => [new DOMRect(0, 0, 100, 20)] as unknown as DOMRectList,
  );
});

const field = () => screen.getByTestId('field');

test.each(['Rating', 'ThemePicker'])(
  '%s ignores a canceled radio activation and accepts the next one',
  async (name) => {
    const user = userEvent.setup();
    const control = controls.find((entry) => entry.name === name)!;
    const onChange = vi.fn();
    let cancel = true;
    render(
      control.render({
        ...control.controlled,
        onChange,
        'data-testid': 'field',
        onClickCapture: (event: React.MouseEvent) => {
          if (cancel && (event.target as Element).tagName === 'INPUT') {
            event.preventDefault();
          }
        },
      }),
    );
    const label =
      within(field()).getAllByRole<HTMLInputElement>('radio')[1].labels![0];
    const before = control.shown(field());

    await user.click(label);

    expect(onChange).not.toHaveBeenCalled();
    expect(control.shown(field())).toBe(before);

    cancel = false;
    await user.click(label);

    expect(onChange).toHaveBeenCalledOnce();
  },
);

describe.each([
  { name: 'Counter', Field: Counter },
  { name: 'NumberInput', Field: NumberInput },
])('$name', ({ Field }) => {
  test.each(
    [
      { action: 'reset', expected: '3' },
      { action: 'cancel', expected: '5' },
      { action: 'cancel then reset', expected: '3' },
      { action: 'cancel then reset without changing the value', expected: '9' },
      { action: 'replace', expected: '3' },
      { action: 'replace', expected: '3', cancelFirst: true },
      { action: 'replace outside the limits', expected: '8' },
      { action: 'disable', expected: '9' },
      { action: 'disable', expected: '9', cancelFirst: true },
      { action: 'lock', expected: '9' },
    ].map((entry) => ({ cancelFirst: false, ...entry })),
  )(
    'resolves a blur during a reset when handlers $action (cancel first: $cancelFirst)',
    async ({ action, expected, cancelFirst }) => {
      const user = userEvent.setup();
      const change = vi.fn();
      let resetCount = 0;

      function Form() {
        const [value, setValue] = useState<string | number>(3);
        const [locked, setLocked] = useState(false);

        return (
          <form
            data-testid="form"
            onReset={(event) => {
              resetCount++;
              const next = screen.getByText('Next');
              if (cancelFirst) {
                event.preventDefault();
              } else {
                next.focus();
              }

              if (
                action === 'reset' ||
                action === 'replace' ||
                (action === 'cancel then reset' && resetCount === 2)
              ) {
                setValue(3);
              } else if (action === 'replace outside the limits') {
                setValue(8);
              } else if (action === 'disable' || action === 'lock') {
                setLocked(true);
              }

              if (cancelFirst) {
                next.focus();
              } else if (action !== 'reset' && resetCount === 1) {
                event.preventDefault();
              }
            }}
          >
            <Field
              data-testid="field"
              name="amount"
              max={5}
              disabled={locked && action === 'disable'}
              readOnly={locked && action === 'lock'}
              value={value}
              onChange={(event: { target: { value: string | number } }) => {
                setValue(event.target.value);
                change(event.target.value);
              }}
            />
            <button type="button">Next</button>
          </form>
        );
      }

      render(<Form />);
      const form = screen.getByTestId<HTMLFormElement>('form');

      await user.clear(field());
      await user.keyboard('9');
      change.mockClear();

      act(() => {
        form.reset();
        if (action.startsWith('cancel then reset')) {
          form.reset();
        }
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

      expect(change).toHaveBeenCalledTimes(action === 'cancel' ? 1 : 0);
      expect(field()).toHaveValue(expected);
      expect(new FormData(form).get('amount')).toBe(
        action === 'disable' ? null : expected,
      );
    },
  );
});

test('every form field is checked', () => {
  expect(controls.map((control) => control.name)).toEqual([
    'Input',
    'Input multiline',
    'NumberInput',
    'SearchInput',
    'MessageInput',
    'OtpInput',
    'FileInput',
    'Counter',
    'Checkbox',
    'CheckboxGroup',
    'Switch',
    'Radio',
    'RadioGroup',
    'SegmentedControl',
    'ThemePicker',
    'Slider',
    'Rating',
    'Select',
    'Picker',
    'Picker multiple',
    'Combobox',
    'DatePicker',
    'DateRangePicker',
    'TimePicker',
    'DateTimePicker',
  ]);
});

describe.each(controls)('$name', (control) => {
  const { notApplicable } = control;
  // Some fields load suggestions after the first render. Wait for them.
  const renderControl = async (props: Props = {}) => {
    const result = render(control.render({ 'data-testid': 'field', ...props }));
    await act(async () => {});
    return result;
  };

  const invalidTarget = () => (control.invalidTarget ?? field)();
  const valueProps = control.uncontrolled ?? control.controlled;

  test('gives the ref to the field', async () => {
    const ref = createRef<HTMLElement>();
    await renderControl({ ...control.controlled, ref });

    expect(ref.current).toBe(field());
  });

  test('keeps its own class and style next to the ones it is given', async () => {
    const { container } = await renderControl({
      ...control.controlled,
      className: 'mine',
      style: { marginTop: '7px' },
    });
    const element = container.querySelector<HTMLElement>('.mine')!;

    expect(element).not.toBeNull();
    expect(element.classList.length).toBeGreaterThan(1);
    expect(element.style.marginTop).toBe('7px');
  });

  test.each(
    notApplicable.readOnly
      ? (['disabled'] as const)
      : (['disabled', 'readOnly'] as const),
  )('a %s field can not be changed', async (prop) => {
    // Also clicks what a user can not click, as a stricter test.
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const onChange = vi.fn();
    await renderControl({ ...valueProps, onChange, [prop]: true });
    const before = control.shown(field());

    await control.tries(user, field());

    expect(control.shown(field())).toBe(before);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('a field in a disabled fieldset can not be changed', async () => {
    const user = userEvent.setup({ pointerEventsCheck: 0 });
    const onChange = vi.fn();
    render(
      <fieldset disabled>
        {control.render({ 'data-testid': 'field', ...valueProps, onChange })}
      </fieldset>,
    );
    await act(async () => {});
    const before = control.shown(field());

    await control.tries(user, field());

    expect(control.shown(field())).toBe(before);
    expect(onChange).not.toHaveBeenCalled();
  });

  test('can be changed when it is not disabled', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    await renderControl({ ...valueProps, onChange });
    await control.change(user, field());
    await waitFor(() => expect(onChange).toHaveBeenCalled());
  });

  if (!notApplicable.reset && control.uncontrolled) {
    test('a form reset goes back to the default value', async () => {
      const user = userEvent.setup();
      render(
        <form data-testid="form">
          {control.render({
            'data-testid': 'field',
            name: 'it',
            ...control.uncontrolled,
          })}
        </form>,
      );
      const form = screen.getByTestId<HTMLFormElement>('form');
      const sent = () => [...new FormData(form).entries()];
      const sentBefore = sent();
      const before = control.shown(field());
      await control.change(user, field());
      await waitFor(() => expect(control.shown(field())).not.toBe(before));

      act(() => form.reset());

      // Code that reads the form right after a reset gets the default too.
      expect(sent()).toEqual(sentBefore);

      await waitFor(() => expect(control.shown(field())).toBe(before));

      expect(sent()).toEqual(sentBefore);
    });

    // In a browser, React renders an update from a reset handler before
    // the reset itself, as the handler of a real reset button runs on its
    // own. flushSync does the same here.
    test('a form reset goes back to the default value when the form renders in onReset', async () => {
      const user = userEvent.setup();
      function Form() {
        const [, setResets] = useState(0);
        return (
          <form
            data-testid="form"
            onReset={() => flushSync(() => setResets((n) => n + 1))}
          >
            {control.render({
              'data-testid': 'field',
              name: 'it',
              ...control.uncontrolled,
            })}
          </form>
        );
      }
      render(<Form />);
      const form = screen.getByTestId<HTMLFormElement>('form');
      const sent = () => [...new FormData(form).entries()];
      const sentBefore = sent();
      const before = control.shown(field());
      await control.change(user, field());
      await waitFor(() => expect(control.shown(field())).not.toBe(before));

      act(() => form.reset());

      expect(sent()).toEqual(sentBefore);

      await waitFor(() => expect(control.shown(field())).toBe(before));

      expect(sent()).toEqual(sentBefore);
    });
  }

  if (!notApplicable.reset) {
    // The browser resets the native field the value is sent with. The form
    // must still send what the field shows.
    const resetAndCheck = async () => {
      const form = screen.getByTestId<HTMLFormElement>('form');
      const sent = () => [...new FormData(form).entries()];
      const before = sent();
      const shown = control.shown(field());

      act(() => form.reset());

      // Read at once, like code that reads the form right after a reset.
      expect(sent()).toEqual(before);

      await act(() => new Promise((resolve) => setTimeout(resolve, 10)));

      expect(sent()).toEqual(before);
      expect(control.shown(field())).toBe(shown);
    };

    if (
      ['DatePicker', 'DateRangePicker', 'TimePicker'].includes(control.name)
    ) {
      const draft =
        control.name === 'TimePicker'
          ? '12:30'
          : control.name === 'DatePicker'
            ? '2026-01-01'
            : '2026-01-01 - 2026-01-05';

      test.each(['before', 'after'])(
        'drops the draft when a reset disables the fieldset and is canceled %s blur',
        async (order) => {
          const user = userEvent.setup();
          const change = vi.fn();

          function Form() {
            const [disabled, setDisabled] = useState(false);

            return (
              <form
                data-testid="form"
                onReset={(event) => {
                  if (order === 'before') {
                    event.preventDefault();
                  }
                  screen.getByText('Next').focus();
                  setDisabled(true);
                  if (order === 'after') {
                    event.preventDefault();
                  }
                }}
              >
                <fieldset disabled={disabled}>
                  {control.render({
                    ...control.controlled,
                    name: 'it',
                    'data-testid': 'field',
                    onChange: change,
                  })}
                </fieldset>
                <button type="button" onClick={() => setDisabled(false)}>
                  Next
                </button>
              </form>
            );
          }

          render(<Form />);
          const form = screen.getByTestId<HTMLFormElement>('form');
          const sent = () => [...new FormData(form).entries()];
          const saved = sent();
          const shown = control.shown(field());

          await user.clear(field());
          await user.keyboard(draft);

          expect(field()).toHaveValue(draft);

          act(() => form.reset());
          await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

          expect(field()).toBeDisabled();
          expect(field()).toHaveValue(shown);
          expect(sent()).toEqual([]);

          await user.click(screen.getByText('Next'));

          expect(field()).toBeEnabled();
          expect(field()).toHaveValue(shown);
          expect(sent()).toEqual(saved);
          expect(change).not.toHaveBeenCalled();
        },
      );

      test.each(['before', 'after'])(
        'keeps a new value when the app cancels %s moving focus during reset',
        async (order) => {
          const user = userEvent.setup();
          const change = vi.fn();

          function Form() {
            const [value, setValue] = useState<unknown>(null);

            return (
              <form
                data-testid="form"
                onReset={(event) => {
                  const next = screen.getByText('Next');
                  if (order === 'after') {
                    next.focus();
                  }
                  event.preventDefault();
                  setValue(control.controlled.value);
                  if (order === 'before') {
                    next.focus();
                  }
                }}
              >
                {control.render({
                  value,
                  name: 'it',
                  'data-testid': 'field',
                  onChange: (next: unknown) => {
                    change(next);
                    setValue(next);
                  },
                })}
                <button type="button">Next</button>
              </form>
            );
          }

          render(<Form />);
          const form = screen.getByTestId<HTMLFormElement>('form');
          const expected =
            control.name === 'TimePicker'
              ? ['10:00']
              : control.name === 'DatePicker'
                ? ['2026-10-17']
                : ['2026-10-17', '2026-10-20'];

          await user.type(field(), draft);

          expect(field()).toHaveValue(draft);

          act(() => form.reset());
          await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

          expect(change).not.toHaveBeenCalled();
          expect(field()).toHaveValue(expected.join(' – '));
          expect([...new FormData(form).values()]).toEqual(expected);
        },
      );

      test.each([
        { during: false, cancelled: false },
        { during: true, cancelled: false },
        { during: false, cancelled: true },
        { during: true, cancelled: true },
      ])(
        'reset with blur during dispatch: $during, cancelled: $cancelled',
        async ({ during, cancelled }) => {
          const user = userEvent.setup();
          const change = vi.fn();

          function ControlledPicker() {
            const [value, setValue] = useState(control.controlled.value);

            return (
              <div
                onReset={(event) => {
                  // This listener runs after the form moved focus.
                  if (cancelled) {
                    event.preventDefault();
                  }
                }}
              >
                <form
                  data-testid="form"
                  onReset={() => {
                    if (during) {
                      screen.getByText('Next').focus();
                    }
                  }}
                >
                  {control.render({
                    value,
                    name: 'it',
                    'data-testid': 'field',
                    onChange: (next: unknown) => {
                      change(next);
                      setValue(next);
                    },
                  })}
                  <button type="button">Next</button>
                </form>
              </div>
            );
          }

          render(<ControlledPicker />);
          const form = screen.getByTestId<HTMLFormElement>('form');
          const sent = () => [...new FormData(form).values()].join(' ');
          // The text in the field. What is sent follows when it is saved.
          const shown = () => control.shown(field());
          const before = sent();
          const shownBefore = shown();

          await user.clear(field());
          await user.keyboard(draft);

          expect(shown()).toBe(draft);

          act(() => {
            form.reset();

            expect(shown()).toBe(cancelled ? draft : shownBefore);

            if (!during) {
              screen.getByText('Next').focus();
            }
          });

          // React has rendered the blur, but the reset timer has not run.
          expect(shown() === shownBefore).toBe(!cancelled);

          await act(() => new Promise((resolve) => setTimeout(resolve, 0)));

          expect(change).toHaveBeenCalledTimes(cancelled ? 1 : 0);
          expect(sent() === before).toBe(!cancelled);
          expect(shown() === shownBefore).toBe(!cancelled);
        },
      );
    }

    if (control.uncontrolled) {
      test('a form reset sends the same value with a default value', async () => {
        render(
          <form data-testid="form">
            {control.render({
              'data-testid': 'field',
              name: 'it',
              ...control.uncontrolled,
            })}
          </form>,
        );
        await resetAndCheck();
      });
    }

    // The value is changed first, as the browser resets a field to its
    // first value, not to the one the app holds.
    test('a form reset keeps a controlled value the user changed', async () => {
      const user = userEvent.setup();
      const valueProp = control.valueProp ?? 'value';
      function Controlled() {
        const [value, setValue] = useState(control.controlled[valueProp]);
        return control.render({
          'data-testid': 'field',
          name: 'it',
          ...control.controlled,
          [valueProp]: value,
          onChange: (arg: unknown) => setValue(fromChange(arg, valueProp)),
        });
      }
      render(
        <form data-testid="form">
          <Controlled />
        </form>,
      );
      await act(async () => {});
      const first = control.shown(field());
      await control.change(user, field());
      await waitFor(() => expect(control.shown(field())).not.toBe(first));
      await blur(user, field());

      await resetAndCheck();
    });
  }

  if (control.prevented) {
    const { prop, action } = control.prevented;

    test('a handler of the user that prevents the default stops it', async () => {
      const user = userEvent.setup();
      const onChange = vi.fn();
      let armed = false;
      const handler = vi.fn((e: Event) => {
        if (armed) {
          e.preventDefault();
        }
      });
      await renderControl({ ...valueProps, onChange, [prop]: handler });
      const before = control.shown(field());

      await action(user, field(), () => {
        armed = true;
      });
      await act(() => new Promise((resolve) => setTimeout(resolve, 20)));

      expect(handler).toHaveBeenCalled();
      expect(control.shown(field())).toBe(before);
      expect(onChange).not.toHaveBeenCalled();
      expect(screen.queryByRole('listbox')).toBeNull();
      expect(screen.queryByRole('dialog')).toBeNull();
    });
  }

  if (control.error === 'text') {
    test('links the label, hint and error to the field', async () => {
      await renderControl({
        ...control.controlled,
        label: 'Name',
        hint: 'The hint',
        error: 'The error',
      });

      expect(screen.getByLabelText('Name')).toBe(field());
      expect(invalidTarget()).toHaveAccessibleDescription(/The hint/);
      expect(invalidTarget()).toHaveAccessibleDescription(/The error/);
      expect(invalidTarget()).toHaveAttribute('aria-invalid', 'true');
    });

    // The same hint above the box keeps fields in a row at the same height.
    test('shows the hint like Input does', async () => {
      const { unmount } = render(<Input hint="The hint" />);
      const inputHint = screen.getByText('The hint').className;
      unmount();
      await renderControl({ ...control.controlled, hint: 'The hint' });

      expect(screen.getByText('The hint').className).toBe(inputHint);
    });
  }

  if (control.error) {
    test('error marks the field invalid', async () => {
      await renderControl({
        ...control.controlled,
        error: control.error === 'text' ? 'Wrong' : true,
      });

      expect(invalidTarget()).toHaveAttribute('aria-invalid', 'true');
    });

    test('keeps aria-invalid from the user', async () => {
      await renderControl({
        ...control.controlled,
        [control.ariaInvalidProp ?? 'aria-invalid']: true,
      });

      expect(invalidTarget()).toHaveAttribute('aria-invalid', 'true');
    });
  }

  test('two fields with the same name have their own ids', async () => {
    const extra =
      control.error === 'text'
        ? { label: 'Name', hint: 'The hint', error: 'The error' }
        : control.error === 'boolean'
          ? { error: true }
          : {};
    const { container } = render(
      <>
        {control.render({ ...control.controlled, ...extra, name: 'same' })}
        {control.render({ ...control.controlled, ...extra, name: 'same' })}
      </>,
    );
    await act(async () => {});
    const ids = [...container.querySelectorAll('[id]')].map(
      (element) => element.id,
    );
    if (control.error === 'text') {
      expect(ids.length).toBeGreaterThan(0);
    }

    expect(new Set(ids).size).toBe(ids.length);

    // Every id that is pointed at is there.
    for (const element of container.querySelectorAll(
      '[aria-describedby], [aria-labelledby], [for]',
    )) {
      const refs = [
        element.getAttribute('aria-describedby'),
        element.getAttribute('aria-labelledby'),
        element.getAttribute('for'),
      ]
        .join(' ')
        .split(/\s+/)
        .filter((id) => id && id !== 'null');

      for (const id of refs) {
        expect(ids).toContain(id);
      }
    }
  });
});
