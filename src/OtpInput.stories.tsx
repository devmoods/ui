import { useRef, useState, type SubmitEvent } from 'react';

import { Alert } from './Alert';
import { Button } from './Button';
import { Card } from './Card';
import { useInputState } from './Input';
import { Stack } from './Layout';
import { OtpInput } from './OtpInput';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { Text } from './Text';

export const category = 'forms';

export function Playground() {
  const [length, setLength] = useState<'4' | '6' | '8'>('6');
  const [characters, setCharacters] = useState<'digits' | 'alphanumeric'>(
    'digits',
  );
  const [hint, setHint] = useState(true);
  const [error, setError] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [completed, setCompleted] = useState('');

  const code = jsx('OtpInput', [
    'label="Code"',
    length !== '6' && `length={${length}}`,
    characters !== 'digits' && 'characters="alphanumeric"',
    hint && 'hint="We sent it to kari@example.com"',
    error && 'error="The code is wrong or too old"',
    disabled && 'disabled',
    'onComplete={(code) => logIn(code)}',
  ]);

  return (
    <>
      <Intro>
        OtpInput is a field for a one-time code, with one box per character. It
        is a single real input, so the phone can fill in the code from an SMS or
        email, and pasting <code>123 456</code> fills all boxes. Leading zeros
        are kept. <code>onComplete</code> runs when the last character is in.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="Length">
              <Toggles
                name="length"
                value={length}
                onChange={setLength}
                options={[
                  ['4', '4'],
                  ['6', '6'],
                  ['8', '8'],
                ]}
              />
            </Control>
            <Control label="Characters">
              <Toggles
                name="characters"
                value={characters}
                onChange={setCharacters}
                options={[
                  ['digits', 'Digits'],
                  ['alphanumeric', 'Letters and digits'],
                ]}
              />
            </Control>
            <Switch
              checked={hint}
              onChange={(e) => setHint(e.currentTarget.checked)}
            >
              Hint
            </Switch>
            <Switch
              checked={error}
              onChange={(e) => setError(e.currentTarget.checked)}
            >
              Error
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <Stack>
          <OtpInput
            label="Code"
            length={Number(length)}
            characters={characters}
            hint={hint ? 'We sent it to kari@example.com' : undefined}
            error={error ? 'The code is wrong or too old' : undefined}
            disabled={disabled}
            onComplete={setCompleted}
          />
          <Text muted>
            {completed ? `onComplete: ${completed}` : 'Type or paste a code.'}
          </Text>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * Log in with a code from email. The form is sent by itself when the last
 * digit is in, with `requestSubmit` so the browser checks `required` and
 * `pattern` first. The button is still there for those who want it.
 * The right code here is 123456.
 */
export function LogInWithCode() {
  const formRef = useRef<HTMLFormElement>(null);
  const otp = useInputState('');
  const [status, setStatus] = useState<'idle' | 'checking' | 'wrong' | 'ok'>(
    'idle',
  );

  const submit = async (event: SubmitEvent<HTMLFormElement>) => {
    event.preventDefault();
    setStatus('checking');
    await new Promise((resolve) => setTimeout(resolve, 600));
    setStatus(otp.value === '123456' ? 'ok' : 'wrong');
  };

  return (
    <Card style={{ maxWidth: 400 }}>
      <Stack as="form" ref={formRef} onSubmit={submit}>
        {status === 'ok' && <Alert intent="success" title="You are in" />}
        <OtpInput
          label="The code we sent to kari@example.com"
          // An edit while the code is checked would get the answer for the
          // code before it.
          readOnly={status === 'checking'}
          name="otp"
          required
          {...otp}
          onChange={(e) => {
            otp.onChange(e);
            setStatus('idle');
          }}
          error={
            status === 'wrong' ? 'The code is wrong or too old' : undefined
          }
          onComplete={() => formRef.current?.requestSubmit()}
        />
        <Button type="submit" isPending={status === 'checking'}>
          Log in
        </Button>
      </Stack>
    </Card>
  );
}
