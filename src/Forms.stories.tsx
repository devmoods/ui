import { useId, type SubmitEventHandler } from 'react';
import { IoIosEye, IoIosEyeOff } from 'react-icons/io';

import { Button } from './Button';
import { Checkbox } from './Checkbox';
import { CheckboxGroup, useCheckboxGroupState } from './CheckboxGroup';
import { Counter, useCounterState } from './Counter';
import { FieldSet, Label, Legend, TextErrorMessage } from './Form';
import { Input, useInputState } from './Input';
import { Spacer, Stack } from './Layout';
import { Modal, useModalState } from './Modal';
import {
  InlineRadioGroupLayout,
  Radio,
  RadioGroup,
  useRadioGroupState,
} from './RadioGroup';
import { Rating, useRatingState } from './Rating';
import { Select } from './Select';
import { Switch, useSwitchState } from './Switch';
import { useBoolean } from './useBoolean';

export const category = 'forms';

export const Basic = () => {
  const error = useBoolean(false);
  const disabled = useBoolean(false);
  const counterState = useCounterState();
  const radioState = useRadioGroupState();

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    // eslint-disable-next-line no-console
    console.log(new FormData(e.currentTarget));
  };

  return (
    <Stack
      as="form"
      horizontal
      wrap
      alignItems="center"
      onSubmit={handleSubmit}
    >
      <Input
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
        aria-label="Note"
        placeholder="Write something..."
        style={{ flex: '1 1 12rem' }}
      />
      <Select
        aria-label="Option"
        style={{ width: 'auto' }}
        error={error.value ? 'error' : undefined}
        disabled={disabled.value}
      >
        <option value="a">Option A</option>
        <option value="b">Option B</option>
        <option value="c">Option C</option>
      </Select>
      <Counter
        id="counter-0"
        name="counter-0"
        aria-label="Guests"
        {...counterState}
      />
      <Switch>Enable</Switch>
      <Checkbox>Foo</Checkbox>
      <RadioGroup as={InlineRadioGroupLayout} {...radioState}>
        <Radio value="a">A</Radio>
        <Radio value="b">B</Radio>
      </RadioGroup>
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
  const showPassword = useBoolean();

  const submitted = useBoolean();
  const error = submitted.value;

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    submitted.enable();
  };

  return (
    <Stack as="form" onSubmit={onSubmit} spacing="xl">
      <Input
        id="username"
        name="username"
        label="Username"
        autoComplete="off"
        error={error ? 'Invalid username' : undefined}
      />
      <Input
        id="password"
        name="password"
        label="Password"
        hint="Choose a strong password!"
        type={showPassword.value ? 'text' : 'password'}
        error={error ? 'Invalid password' : undefined}
        endAdornment={
          <Button
            tabIndex={-1}
            aria-label="Show password"
            aria-pressed={showPassword.value}
            variant="text"
            style={{ fontSize: 32, lineHeight: 1, padding: 0 }}
            onClick={showPassword.toggle}
          >
            {showPassword.value ? <IoIosEye /> : <IoIosEyeOff />}
          </Button>
        }
      />
      <Switch id="consent" name="consent">
        Accept the terms
      </Switch>
      <Button type="submit" style={{ alignSelf: 'start' }}>
        Login
      </Button>

      <Button variant="text" onClick={() => submitted.disable()}>
        Clear
      </Button>
    </Stack>
  );
}

export function Survey() {
  const nameState = useInputState('');
  const roleState = useRadioGroupState();
  const techState = useCheckboxGroupState();
  const ratingState = useRatingState();
  const counterState = useCounterState();
  const subscribeState = useSwitchState();
  const counterId = useId();
  const roleLegendId = useId();

  const disabledState = useSwitchState(false);
  const errorState = useSwitchState(false);
  const errorMessage = errorState.checked ? 'Unknown error occured' : undefined;
  const disabled = disabledState.checked;

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    // eslint-disable-next-line no-console
    console.log(new FormData(e.currentTarget));
  };

  return (
    <Stack as="form" onSubmit={handleSubmit} spacing="xl">
      <Stack horizontal>
        <Switch {...disabledState}>Disabled</Switch>
        <Switch {...errorState}>With errors</Switch>
      </Stack>
      <Input
        {...nameState}
        label="What is your name?"
        disabled={disabled}
        error={errorMessage}
      />
      <FieldSet>
        <Legend id={roleLegendId}>What do you prefer?</Legend>
        <RadioGroup
          name="role"
          aria-labelledby={roleLegendId}
          {...roleState}
          disabled={disabled}
          error={!!errorMessage}
        >
          <Radio value="backend">
            Backend
            <div className="dmk-text-muted dmk-text-subhead">
              We use Node.js and Python/Django
            </div>
          </Radio>
          <Radio value="frontend">
            Frontend
            <div className="dmk-text-muted dmk-text-subhead">
              All our apps are written in React
            </div>
          </Radio>
          <Radio value="fullstack">
            Full-stack{' '}
            <div className="dmk-text-muted dmk-text-subhead">
              Most of our work requires that you know a little bit of everything
            </div>
          </Radio>
        </RadioGroup>
        {errorMessage && <TextErrorMessage>{errorMessage}</TextErrorMessage>}
      </FieldSet>
      <FieldSet>
        <Legend>Do you know any of these?</Legend>
        <CheckboxGroup
          name="tech"
          {...techState}
          disabled={disabled}
          error={!!errorMessage}
        >
          <Checkbox value="backend">Python</Checkbox>
          <Checkbox value="frontend">Rust</Checkbox>
          <Checkbox value="fullstack">TypeScript</Checkbox>
        </CheckboxGroup>
        {errorMessage && <TextErrorMessage>{errorMessage}</TextErrorMessage>}
      </FieldSet>

      <div>
        <Label htmlFor={counterId}>Years of experience</Label>
        <Counter
          id={counterId}
          {...counterState}
          disabled={disabled}
          error={!!errorMessage}
        />
        {errorMessage && <TextErrorMessage>{errorMessage}</TextErrorMessage>}
      </div>

      <Input
        as="textarea"
        id="other"
        name="other"
        label="Write something about yourself"
        hint="It does not have to be personal"
        rows={6}
        error={errorMessage}
        disabled={disabled}
      />

      <Select label="Pick your poison" disabled={disabled} error={errorMessage}>
        <option value="a">A</option>
        <option value="b">B</option>
        <option value="c">C</option>
      </Select>

      <FieldSet>
        <Legend>Rate this experience</Legend>
        <Rating name="rating" {...ratingState} disabled={disabled} />
      </FieldSet>

      <Switch {...subscribeState} disabled={disabled} error={!!errorMessage}>
        Subscribe to the newsletter
      </Switch>

      <Button type="submit">Submit</Button>
    </Stack>
  );
}

export function SurveyModal() {
  const [toggle, modalProps] = useModalState();
  return (
    <>
      <Modal {...modalProps} title="Survey">
        <Spacer height="m" />
        <Survey />
      </Modal>
      <Button onClick={toggle}>Open Survey</Button>
    </>
  );
}
