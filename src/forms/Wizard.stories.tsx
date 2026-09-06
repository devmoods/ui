import { useState } from 'react';

import { Wizard } from './Wizard';

export const category = 'forms';

export function Submission() {
  const [submittedReference, setSubmittedReference] = useState<string | null>(
    null,
  );

  return (
    <>
      <Wizard
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          setSubmittedReference(String(data.get('reference')));
        }}
      >
        <Wizard.Step>
          <p>Continue to enter a reference and submit.</p>
        </Wizard.Step>
        <Wizard.Step>
          <label>
            Reference
            <input name="reference" />
          </label>
          <button type="submit">Submit</button>
        </Wizard.Step>
      </Wizard>
      {submittedReference !== null && <p>Submitted: {submittedReference}</p>}
    </>
  );
}
