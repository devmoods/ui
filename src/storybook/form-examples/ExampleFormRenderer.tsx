import { useFormRenderer, type ObjectSchema } from '@devmoods/forms';

import { Alert } from '@devmoods/ui';

import { FormDebugger } from './FormDebugger';
import { JSONPreview } from './JSONPreview';
import { StandardFormRenderer } from './StandardFormRenderer';
import { WizardFormRenderer } from './WizardFormRenderer';

export interface ExampleSchemaSpec {
  schema: ObjectSchema | ObjectSchema[];
  widgets?: Record<string, any>;
  wizardByDefault?: boolean;
  texts?: Record<string, any>;
}

export interface ExampleFormRendererProps {
  wizard: boolean;
  chosen: ExampleSchemaSpec;
}

export function ExampleFormRenderer({
  wizard,
  chosen,
}: ExampleFormRendererProps) {
  const formRendererProps = useFormRenderer();
  return (
    <div className="app-form-container">
      <div className="example-form">
        {formRendererProps.submissionState === 'submitted' && (
          <Alert
            title="Thank you"
            intent="success"
            onClose={formRendererProps.clearSubmission}
          >
            Form submitted!
          </Alert>
        )}

        <div className="dmk-margin-top-s">
          {wizard ? (
            <WizardFormRenderer {...formRendererProps} />
          ) : (
            <StandardFormRenderer {...formRendererProps} />
          )}
        </div>
      </div>
      <div>
        <FormDebugger
          data={{
            values: formRendererProps.values,
            errors: formRendererProps.errors,
            schema: chosen.schema,
            submissionState: formRendererProps.submissionState,
          }}
          renderTab={(data) => <JSONPreview data={data} />}
        />
      </div>
    </div>
  );
}
