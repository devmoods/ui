import { useMemo } from 'react';
import { useNavigate, useParams } from 'react-router';

import {
  BaseWizard,
  Field,
  type FormRendererProps,
  type ObjectSchema,
  WizardHeader,
  type WizardProps,
  WizardStep,
  useWizardProgress,
} from '../../forms';
import { SubmissionErrors } from '../../forms/widgets-ui';
import {
  Button,
  CircularProgress,
  ProgressBar,
  Spacer,
  Stack,
} from '../../index.js';

const Heading = () => {
  const { total, current } = useWizardProgress();
  return useMemo(
    () => (
      <div style={{ paddingBottom: 32 }}>
        <h2
          style={{
            marginBottom: 24,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
          }}
          className="dmk-text-title1 dmk-text-500"
        >
          Wizard ({current}/{total})
          <CircularProgress value={(current / total) * 100} />
        </h2>
        <ProgressBar aria-label="Wizard progress" value={current / total} />
      </div>
    ),
    [current, total],
  );
};

function Wizard(props: WizardProps) {
  const navigate = useNavigate();

  const { step: currentStep = '1' } = useParams();
  const changeStep = (step: string) => navigate(`../${step}`);

  return (
    <BaseWizard {...props} currentStep={currentStep} changeStep={changeStep} />
  );
}

Wizard.Step = WizardStep;
Wizard.Header = WizardHeader;

export function WizardFormRenderer<T extends ObjectSchema>({
  onSubmit,
  steps,
  submissionState,
  submissionErrors,
  clearSubmission,
  revealAllErrors,
}: FormRendererProps<T>) {
  return (
    <Wizard
      onSubmit={onSubmit}
      onNext={({ canContinue }) => {
        revealAllErrors(!canContinue);
      }}
      renderNavigation={({
        hideNextNavigation,
        hidePrevNavigation,
        canContinue,
        submitCount,
        onPrev,
        texts,
      }) => {
        const showNavigation = !hidePrevNavigation || !hideNextNavigation;
        if (!showNavigation) {
          return null;
        }

        return (
          <Stack horizontal spacing="s">
            {!hideNextNavigation && (
              <Button
                type="submit"
                disabled={!canContinue && submitCount > 0}
                title={
                  canContinue ? '' : texts['wizard.fixErrorsBeforeContinue']
                }
              >
                {texts['wizard.next']}
              </Button>
            )}

            {!hidePrevNavigation && (
              <Button variant="text" onClick={onPrev}>
                {texts['wizard.prev']}
              </Button>
            )}
          </Stack>
        );
      }}
    >
      <Wizard.Header>
        <Heading />
      </Wizard.Header>

      {steps.map((step, index) => {
        const isLast = index === steps.length - 1;
        return (
          <Wizard.Step
            key={index}
            canContinue={step.isValid()}
            onPrev={({ preventDefault }) => {
              if (index === 0) {
                preventDefault();
                return;
              }

              if (isLast) {
                clearSubmission();
                return;
              }

              revealAllErrors(false);
            }}
          >
            {({ canContinue, setSubmitCount }) => (
              <>
                <Stack spacing="l">
                  {Object.keys(step.fields).map((field) => (
                    <Field key={field} {...step.fields[field]} />
                  ))}
                </Stack>

                <Spacer height="xl" />

                {isLast && (
                  <>
                    {submissionState === 'failed' && (
                      <SubmissionErrors
                        errors={submissionErrors}
                        onClose={clearSubmission}
                      />
                    )}

                    <div style={{ marginTop: 48, textAlign: 'center' }}>
                      <Button
                        type="submit"
                        onClick={(e: any) => {
                          if (!canContinue) {
                            e.preventDefault();
                            revealAllErrors(true);
                            setSubmitCount((count) => count + 1);
                            return false;
                          }
                        }}
                      >
                        Submit
                      </Button>
                    </div>
                  </>
                )}
              </>
            )}
          </Wizard.Step>
        );
      })}
    </Wizard>
  );
}
