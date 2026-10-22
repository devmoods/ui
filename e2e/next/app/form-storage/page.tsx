'use client';

import {
  Field,
  Form,
  FormConfigProvider,
  useFormStorage,
  type FormRendererProps,
  type ObjectSchema,
} from '@devmoods/ui/forms';
import { widgets } from '@devmoods/ui/forms/widgets';

const schema: ObjectSchema = {
  type: 'object',
  properties: { name: { type: 'string', title: 'Name' } },
};

function Renderer({ steps }: FormRendererProps<ObjectSchema>) {
  return (
    <form>
      {steps.flatMap((step) =>
        Object.keys(step.fields).map((field) => (
          <Field key={field} {...step.fields[field]} />
        )),
      )}
    </form>
  );
}

// The tests save a value in sessionStorage before the page loads (#21).
export default function Page() {
  const storage = useFormStorage<ObjectSchema>('ssr-form');
  return (
    <FormConfigProvider widgets={widgets}>
      <Form
        name="stored"
        schema={schema}
        {...storage}
        onSubmit={async () => true}
        component={Renderer}
      />
    </FormConfigProvider>
  );
}
