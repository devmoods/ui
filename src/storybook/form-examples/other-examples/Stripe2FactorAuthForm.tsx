import { useEffect, useReducer, useRef } from 'react';

import {
  Field,
  Form,
  type FormRendererProps,
  type ObjectSchema,
  type StringSchema,
} from '../../../forms';
import { Button, useCounter } from '../../../index.js';

const schema: ObjectSchema<{ code: StringSchema }> = {
  type: 'object',
  properties: {
    code: {
      type: 'string',
      minLength: 6,
      maxLength: 6,
      title: 'Please enter the 6 digit code sent to your device',
      $bitiforms: {
        autoFocus: true,
      },
    },
  },
  required: ['code'],
};

export function Stripe2FactorAuthForm() {
  const [isSubmitted, toggle] = useReducer((x) => !x, false);
  const counter = useCounter();

  return (
    <main style={{ maxWidth: 500 }}>
      <h1 className="dmk-text-large-title dmk-text-600 dmk-margin-bottom-m">
        2-step Verification
      </h1>

      <Form
        key={counter.value}
        name="auth"
        schema={schema}
        component={FormRenderer}
        onSubmit={async () => {
          toggle();
        }}
      />

      {isSubmitted && (
        <>
          Redirecting...{' '}
          <Button
            autoFocus
            variant="text"
            onClick={() => {
              toggle();
              counter.increase();
            }}
          >
            Try again
          </Button>
        </>
      )}
    </main>
  );
}

function FormRenderer<T extends ObjectSchema>({
  steps,
  values,
  onSubmit,
  submissionState,
}: FormRendererProps<T>) {
  const submitRef = useRef<HTMLButtonElement>(null);
  const code = String(values.code || '').trim();

  useEffect(() => {
    if (submissionState !== 'not-submitted') {
      return;
    }

    if (code.length === 6) {
      submitRef.current?.click();
    }
  });

  return (
    <form noValidate onSubmit={onSubmit}>
      <Field
        {...steps[0].fields.code}
        disabled={submissionState === 'submitted'}
      />

      <button
        type="submit"
        style={{ display: 'none' }}
        ref={submitRef}
        disabled={submissionState === 'submitting'}
      >
        Submit
      </button>
    </form>
  );
}
