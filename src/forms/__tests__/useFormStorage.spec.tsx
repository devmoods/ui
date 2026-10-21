import { act, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { hydrateRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';

import { TestFormRenderer } from './test-utils';

import { FormConfigProvider } from '../context';
import { Form } from '../Form';
import { defineSchema } from '../types';
import { useFormStorage } from '../useFormStorage';
import { widgets } from '../widgets-dom';

afterEach(() => {
  vi.restoreAllMocks();
  window.sessionStorage.clear();
});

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
  vi.spyOn(Storage.prototype, 'getItem').mockReturnValue(
    JSON.stringify({ a: 1 }),
  );
  vi.spyOn(Storage.prototype, 'setItem');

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

const nameSchema = defineSchema({
  properties: { name: { type: 'string', title: 'Name' } },
});

function NameForm({ storageKey = 'name-form' }: { storageKey?: string }) {
  const storageProps = useFormStorage<typeof nameSchema>(storageKey);
  return (
    <FormConfigProvider widgets={widgets}>
      <Form
        {...storageProps}
        name="stored"
        schema={nameSchema}
        component={TestFormRenderer}
      />
    </FormConfigProvider>
  );
}

test('useFormStorage fills the form with saved values', () => {
  window.sessionStorage.setItem('name-form', JSON.stringify({ name: 'Ada' }));

  render(<NameForm />);

  expect(screen.getByLabelText('Name')).toHaveValue('Ada');
});

test('useFormStorage reads the saved values for a new key', () => {
  window.sessionStorage.setItem('form-a', JSON.stringify({ name: 'Ada' }));
  window.sessionStorage.setItem('form-b', JSON.stringify({ name: 'Bob' }));

  const result = render(<NameForm storageKey="form-a" />);
  expect(screen.getByLabelText('Name')).toHaveValue('Ada');

  result.rerender(<NameForm storageKey="form-b" />);
  expect(screen.getByLabelText('Name')).toHaveValue('Bob');
});

test('useFormStorage saves what the user types', async () => {
  vi.useFakeTimers({ shouldAdvanceTime: true });
  const user = userEvent.setup({ advanceTimers: vi.advanceTimersByTime });

  render(<NameForm />);
  await user.type(screen.getByLabelText('Name'), 'Ada');
  await act(() => vi.advanceTimersByTime(400));

  expect(JSON.parse(window.sessionStorage.getItem('name-form')!)).toEqual({
    name: 'Ada',
  });
  vi.useRealTimers();
});

test('useFormStorage hydrates server markup without errors', async () => {
  function NameText() {
    const storageProps = useFormStorage<typeof nameSchema>('name-form');
    return (
      <Form
        {...storageProps}
        schema={nameSchema}
        render={({ values }) => <p>Name: {values.name || 'none'}</p>}
      />
    );
  }

  // The server has no saved values.
  const html = renderToString(<NameText />);
  expect(html).toContain('none');

  window.sessionStorage.setItem('name-form', JSON.stringify({ name: 'Ada' }));
  const container = document.createElement('div');
  container.innerHTML = html;
  document.body.appendChild(container);

  const onRecoverableError = vi.fn();
  const root = await act(async () =>
    hydrateRoot(container, <NameText />, { onRecoverableError }),
  );

  expect(onRecoverableError).not.toHaveBeenCalled();
  expect(container).toHaveTextContent('Name: Ada');

  act(() => root.unmount());
  container.remove();
});
