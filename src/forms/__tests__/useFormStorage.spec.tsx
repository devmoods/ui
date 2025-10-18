import { render } from '@testing-library/react';

import { Form } from '../Form';
import { defineSchema } from '../types';
import { useFormStorage } from '../useFormStorage';

test('useFormStorage', async () => {
  const storage = {
    getItem: vi.fn(),
    setItem: vi.fn(),
    clear: vi.fn(),
  } as unknown as Storage;

  const storageKey = 'test';
  function App() {
    const schema = defineSchema({ allOf: [] });
    const storageProps = useFormStorage<typeof schema>(storageKey, storage, 0);

    return (
      <Form {...storageProps} name="test" schema={schema} render={() => null} />
    );
  }

  const result = render(<App />);
  result.rerender(<App />);

  await new Promise((resolve) => setTimeout(resolve, 400));

  expect(storage.getItem).toHaveBeenCalledWith(storageKey);
  expect(storage.setItem).toHaveBeenCalledWith(storageKey, '{}');
});

test('useFormStorage should noop when storage methods throw', async () => {
  const storage = {
    getItem: vi.fn().mockImplementation(() => {
      throw new Error('Not available');
    }),
    setItem: vi.fn().mockImplementation(() => {
      throw new Error('Not available');
    }),
    clear: vi.fn(),
  } as unknown as Storage;

  const storageKey = 'test';
  function App() {
    const schema = defineSchema({ allOf: [] });
    const storageProps = useFormStorage<typeof schema>(storageKey, storage);
    return (
      <Form {...storageProps} name="test" schema={schema} render={() => null} />
    );
  }

  render(<App />);

  await new Promise((resolve) => setTimeout(resolve, 400));

  expect(storage.getItem).toHaveBeenCalledWith(storageKey);
  expect(storage.setItem).toHaveBeenCalledWith(storageKey, '{}');
});

test('should use window.sessionStorage by default', async () => {
  Storage.prototype.getItem = vi.fn().mockReturnValue(JSON.stringify({ a: 1 }));
  Storage.prototype.setItem = vi.fn();

  const storageKey = 'test-key';
  function App() {
    const schema = defineSchema({
      properties: {
        a: { type: 'number', default: 3 },
      },
    });

    const storageProps = useFormStorage<typeof schema>(storageKey);

    return (
      <Form
        {...storageProps}
        name="test-form"
        schema={schema}
        render={() => null}
      />
    );
  }

  render(<App />);

  await new Promise((resolve) => setTimeout(resolve, 400));

  expect(global.sessionStorage.getItem).toHaveBeenCalledWith('test-key');
  expect(global.sessionStorage.setItem).toHaveBeenCalledWith(
    'test-key',
    JSON.stringify({ a: 1 }),
  );
});
