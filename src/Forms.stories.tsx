import styles from './Forms.stories.module.scss';
import inputStyles from './Input.stories.module.scss';

import { useId, useState, type SubmitEventHandler } from 'react';
import { HiOutlineEye, HiOutlineEyeSlash } from 'react-icons/hi2';

import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { Checkbox } from './Checkbox';
import { CheckboxGroup, useCheckboxGroupState } from './CheckboxGroup';
import { Combobox } from './Combobox';
import { Counter, useCounterState } from './Counter';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { FieldSet, Label, Legend, TextErrorMessage } from './Form';
import { Input, useInputState } from './Input';
import { Spacer, Stack } from './Layout';
import { Modal, useModalState } from './Modal';
import { NumberInput } from './NumberInput';
import { Picker } from './Picker';
import {
  InlineRadioGroupLayout,
  Radio,
  RadioGroup,
  useRadioGroupState,
} from './RadioGroup';
import { Rating, useRatingState } from './Rating';
import { Select } from './Select';
import { Switch, useSwitchState } from './Switch';
import { TimePicker } from './TimePicker';
import { useBoolean } from './useBoolean';

export const category = 'forms';

/**
 * A flight search with the fields in one row. Input, DatePicker, Select and
 * Button have the same height, so the row lines up at the bottom. On a
 * phone the fields wrap and fill the width.
 */
export function FlightSearch() {
  const tripState = useRadioGroupState('return');
  const [depart, setDepart] = useState<Date | null>(null);
  const [searched, setSearched] = useState(false);

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    setSearched(true);
  };

  return (
    <Stack
      as="form"
      onSubmit={handleSubmit}
      spacing="m"
      className={styles.search}
    >
      <RadioGroup
        as={InlineRadioGroupLayout}
        name="trip"
        aria-label="Trip"
        {...tripState}
      >
        <Radio value="return">Return</Radio>
        <Radio value="oneWay">One way</Radio>
      </RadioGroup>
      <div className={styles.searchRow}>
        <Input label="From" name="from" defaultValue="Oslo (OSL)" />
        <Input label="To" name="to" placeholder="City or airport" />
        <DatePicker
          label="Depart"
          value={depart}
          onChange={setDepart}
          minDate={new Date()}
        />
        <Select label="Passengers" name="passengers" defaultValue="1">
          <option value="1">1 adult</option>
          <option value="2">2 adults</option>
          <option value="3">3 adults</option>
          <option value="4">4 adults</option>
        </Select>
        <Button type="submit">Search</Button>
      </div>
      <Checkbox name="direct">Direct flights only</Checkbox>
      {searched && (
        <p className={styles.muted} role="status">
          This is a demo, so there are no flights to show.
        </p>
      )}
    </Stack>
  );
}

/**
 * Every field that holds text is the same height, in every theme, so
 * fields of different kinds line up in a row. The height comes from the
 * forms padding and border tokens of the theme.
 */
export function FieldsInARow() {
  const [date, setDate] = useState<Date | null>(new Date(2026, 9, 17));
  const [time, setTime] = useState<string | null>('09:30');
  const [city, setCity] = useState('Bergen');
  return (
    <div className={styles.fieldRow} data-testid="field-row">
      <Input label="Name" defaultValue="Kari" />
      <NumberInput label="Guests" defaultValue="2" />
      <Select label="Room" defaultValue="double">
        <option value="single">Single</option>
        <option value="double">Double</option>
      </Select>
      <DatePicker label="Date" value={date} onChange={setDate} />
      <TimePicker label="Time" value={time} onChange={setTime} />
      <DateRangePicker
        label="Stay"
        clearable
        defaultValue={{
          start: new Date(2026, 9, 17),
          end: new Date(2026, 9, 20),
        }}
      />
      <Combobox
        label="City"
        value={city}
        onChange={setCity}
        suggestions={['Bergen', 'Oslo', 'Tromsø', 'Trondheim']}
      />
      <Picker
        label="Meal"
        defaultValue="breakfast"
        options={[
          { value: 'none', label: 'None' },
          { value: 'breakfast', label: 'Breakfast' },
        ]}
      />
    </div>
  );
}

/**
 * A sign in form in a card. The eye button shows the password, with
 * `aria-pressed` so screen readers know if it is on. Send the form empty to
 * see the field errors, or filled in to see the error for a wrong password.
 */
export function SignIn() {
  const showPassword = useBoolean();
  const [errors, setErrors] = useState<{
    email?: string;
    password?: string;
    form?: boolean;
  }>({});

  const onSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    const email = String(data.get('email') ?? '').trim();
    const password = String(data.get('password') ?? '');
    setErrors({
      email: email ? undefined : 'Enter your email.',
      password: password ? undefined : 'Enter your password.',
      form: !!email && !!password,
    });
  };

  return (
    <Card
      as="form"
      noValidate
      onSubmit={onSubmit}
      className={styles.signIn}
      title="Sign in"
      description="Welcome back to Fjordkode."
    >
      <Stack spacing="m" marginTop="m">
        {errors.form && (
          <Alert intent="error" title="Wrong email or password">
            Check them and try again, or reset your password.
          </Alert>
        )}
        <Input
          name="email"
          type="email"
          label="Email"
          autoComplete="email"
          error={errors.email}
        />
        <Input
          name="password"
          label="Password"
          type={showPassword.value ? 'text' : 'password'}
          autoComplete="current-password"
          error={errors.password}
          endAdornment={
            <Button
              aria-label="Show password"
              aria-pressed={showPassword.value}
              variant="text"
              className={inputStyles.iconButton}
              onClick={showPassword.toggle}
            >
              {showPassword.value ? (
                <HiOutlineEyeSlash aria-hidden />
              ) : (
                <HiOutlineEye aria-hidden />
              )}
            </Button>
          }
        />
        <div className={styles.between}>
          <Checkbox name="remember">Keep me signed in</Checkbox>
          <Button as="a" variant="text" href="#reset-password">
            Forgot password?
          </Button>
        </div>
        <Button type="submit">Sign in</Button>
      </Stack>
    </Card>
  );
}

/**
 * A long form with every kind of field: an application for a developer job.
 * Turn on "Disabled" or "With errors" to see all fields in that state at
 * once. Each group has a `FieldSet` and a `Legend`, so screen readers say
 * the question before the options.
 */
export function Survey() {
  const nameState = useInputState('');
  const roleState = useRadioGroupState();
  const techState = useCheckboxGroupState();
  const ratingState = useRatingState();
  const counterState = useCounterState(3);
  const subscribeState = useSwitchState();
  const counterId = useId();
  const roleLegendId = useId();

  const disabledState = useSwitchState(false);
  const errorState = useSwitchState(false);
  const showErrors = errorState.checked;
  const disabled = disabledState.checked;

  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    const data = new FormData(e.currentTarget);
    // Each checked box adds its own "tech" entry, so read them all.
    // Object.fromEntries alone keeps only the last one.
    const application = {
      ...Object.fromEntries(data),
      tech: data.getAll('tech'),
    };
    // eslint-disable-next-line no-console
    console.log(application);
  };

  return (
    <Stack spacing="l" className={styles.survey}>
      <Stack horizontal wrap spacing="m" className={styles.preview}>
        <Switch {...disabledState}>Disabled</Switch>
        <Switch {...errorState}>With errors</Switch>
      </Stack>
      <Stack as="form" onSubmit={handleSubmit} spacing="xl">
        <Input
          {...nameState}
          name="name"
          label="What is your name?"
          autoComplete="name"
          disabled={disabled}
          error={showErrors ? 'Tell us your name.' : undefined}
        />
        <FieldSet>
          <Legend id={roleLegendId}>What do you prefer?</Legend>
          <RadioGroup
            name="role"
            aria-labelledby={roleLegendId}
            {...roleState}
            disabled={disabled}
            error={showErrors}
          >
            <Radio value="backend">
              Backend
              <div className="dmk-text-muted dmk-text-subhead">
                Our APIs are written in Node.js and Python with Django.
              </div>
            </Radio>
            <Radio value="frontend">
              Frontend
              <div className="dmk-text-muted dmk-text-subhead">
                All our apps are written in React.
              </div>
            </Radio>
            <Radio value="fullstack">
              Full-stack
              <div className="dmk-text-muted dmk-text-subhead">
                A little bit of everything.
              </div>
            </Radio>
          </RadioGroup>
          {showErrors && <TextErrorMessage>Pick one.</TextErrorMessage>}
        </FieldSet>
        <FieldSet>
          <Legend>Do you know any of these?</Legend>
          <CheckboxGroup
            name="tech"
            {...techState}
            disabled={disabled}
            error={showErrors}
          >
            <Checkbox value="python">Python</Checkbox>
            <Checkbox value="rust">Rust</Checkbox>
            <Checkbox value="typescript">TypeScript</Checkbox>
          </CheckboxGroup>
          {showErrors && (
            <TextErrorMessage>Pick at least one.</TextErrorMessage>
          )}
        </FieldSet>

        <div>
          <Label htmlFor={counterId}>Years of experience</Label>
          <Counter
            id={counterId}
            name="years"
            {...counterState}
            min={0}
            max={50}
            disabled={disabled}
            error={showErrors}
          />
          {showErrors && (
            <TextErrorMessage>Enter a number from 0 to 50.</TextErrorMessage>
          )}
        </div>

        <Input
          as="textarea"
          name="about"
          label="Tell us about yourself"
          hint="A few lines about what you like to work on."
          rows={5}
          error={showErrors ? 'Write at least one sentence.' : undefined}
          disabled={disabled}
        />

        <Select
          name="source"
          label="Where did you hear about us?"
          defaultValue=""
          disabled={disabled}
          error={showErrors ? 'Pick one.' : undefined}
        >
          <option value="" disabled>
            Pick one
          </option>
          <option value="friend">From a friend</option>
          <option value="meetup">At a meetup</option>
          <option value="linkedin">On LinkedIn</option>
          <option value="blog">On our blog</option>
        </Select>

        <FieldSet>
          <Legend>Rate this experience</Legend>
          <Rating
            name="rating"
            labels={['Bad', 'Poor', 'OK', 'Good', 'Great']}
            showLabel
            {...ratingState}
            disabled={disabled}
          />
        </FieldSet>

        <Switch
          name="newsletter"
          {...subscribeState}
          disabled={disabled}
          error={showErrors}
        >
          Send me news about open jobs
        </Switch>

        <Button type="submit" disabled={disabled} className={styles.submit}>
          Send application
        </Button>
      </Stack>
    </Stack>
  );
}

/**
 * The same form in a Modal. The form is taller than the screen, so the
 * modal scrolls inside and the page behind it stays still.
 */
export function SurveyModal() {
  const [toggle, modalProps] = useModalState();
  return (
    <>
      <Modal {...modalProps} title="Apply for a developer job">
        <Spacer height="m" />
        <Survey />
      </Modal>
      <Button onClick={toggle}>Apply now</Button>
    </>
  );
}
