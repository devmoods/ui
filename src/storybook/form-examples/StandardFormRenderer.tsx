import { type SubmitEventHandler } from 'react';

import { Field, type FormRendererProps, type ObjectSchema } from '../../forms';
import { SubmissionErrors } from '../../forms/widgets-ui';
import { Button, Stack } from '../../index.js';

export function StandardFormRenderer<T extends ObjectSchema>({
  onSubmit,
  steps,
  submissionErrors,
  submissionState,
  clearSubmission,
}: FormRendererProps<T>) {
  const handleSubmit: SubmitEventHandler<HTMLFormElement> = (e) => {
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
