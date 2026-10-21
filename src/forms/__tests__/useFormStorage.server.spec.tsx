// @vitest-environment node
import { renderToString } from 'react-dom/server';

import { TestFormRenderer } from './test-utils';

import { FormConfigProvider } from '../context';
import { Form } from '../Form';
import { defineSchema } from '../types';
import { useFormStorage } from '../useFormStorage';
import { widgets } from '../widgets-dom';

test('useFormStorage renders on the server', () => {
  expect(typeof window).toBe('undefined');

  const schema = defineSchema({
    properties: { name: { type: 'string', title: 'Name', default: 'Ada' } },
  });

  function App() {
    const storageProps = useFormStorage<typeof schema>('server-form');
    return (
      <FormConfigProvider widgets={widgets}>
        <Form
          {...storageProps}
          name="stored"
          schema={schema}
          component={TestFormRenderer}
        />
      </FormConfigProvider>
    );
  }

  const html = renderToString(<App />);

  expect(html).toContain('value="Ada"');
});
