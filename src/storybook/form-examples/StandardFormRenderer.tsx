import {
  Field,
  type FormRendererProps,
  type ObjectSchema,
} from '@devmoods/forms';
import { SubmissionErrors } from '@devmoods/forms/widgets';
import { type FormEventHandler } from 'react';

import { Button, Stack } from '@devmoods/ui';


export function StandardFormRenderer<T extends ObjectSchema>({
  onSubmit,
  steps,
  submissionErrors,
  submissionState,
  clearSubmission,
}: FormRendererProps<T>) {
  const handleSubmit: FormEventHandler<HTMLFormElement> = (e) => {
    e.preventDefault();
    onSubmit(e);
  };

  return (
    <form onSubmit={handleSubmit} noValidate>
      <Stack spacing="l">
        {submissionState === 'failed' && (
          <SubmissionErrors
            errors={submissionErrors}
            onClose={clearSubmission}
          />
        )}

        {steps.flatMap((step) => {
          return Object.keys(step.fields).map((field) => {
            return <Field key={field} {...step.fields[field]} />;
          });
        })}
      </Stack>

      <Button
        className="dmk-margin-top-xl"
        type="submit"
        disabled={submissionState === 'submitting'}
      >
        {submissionState === 'submitting' ? 'Submitting...' : 'Submit'}
      </Button>
    </form>
  );
}
