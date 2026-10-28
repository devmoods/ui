import { useState } from 'react';

import { Wizard } from './Wizard';

import { Alert, Button, Input, Stack } from '../index.js';

export const category = 'forms';

export function Submission() {
  const [submittedReference, setSubmittedReference] = useState<string | null>(
    null,
  );

  return (
    <Stack spacing="m" style={{ maxWidth: 360 }}>
      <Wizard
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmittedReference(String(data.get('reference')));
        }}
        // Wizard has no styles of its own. Draw the buttons with the library.
        // The last step has no next step, so its button submits.
        renderNavigation={({
          hideNextNavigation,
          hidePrevNavigation,
          onPrev,
          texts,
        }) => (
          <Stack horizontal spacing="s" className="dmk-margin-top-m">
            <Button type="submit">
              {hideNextNavigation ? 'Submit' : texts['wizard.next']}
            </Button>
            {!hidePrevNavigation && (
              <Button variant="text" onClick={onPrev}>
                {texts['wizard.prev']}
              </Button>
            )}
          </Stack>
        )}
      >
        <Wizard.Step>
          <p>Continue to enter a reference and submit.</p>
        </Wizard.Step>
        <Wizard.Step>
          <Input label="Reference" name="reference" />
        </Wizard.Step>
      </Wizard>
      {submittedReference !== null && (
        <Alert intent="success" title="Submitted">
          Reference: {submittedReference}
        </Alert>
      )}
    </Stack>
  );
}
