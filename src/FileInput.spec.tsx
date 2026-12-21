import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';
import { type Mock } from 'vitest';

import { FileInput, type FileInputProps } from './FileInput';

const pdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
const png = new File(['png'], 'photo.png', { type: 'image/png' });

function drop(element: Element, files: File[]) {
  fireEvent.dragEnter(element, { dataTransfer: { items: files, files } });
  fireEvent.drop(element, { dataTransfer: { files } });
}

// Checks each file by identity. toEqual and toHaveBeenCalledWith see all
// jsdom File objects as equal.
function expectLastFiles(onChange: Mock, files: File[]) {
  const given = Array.from(onChange.mock.lastCall![0] as ArrayLike<File>);

  expect(given).toHaveLength(files.length);

  given.forEach((file, i) => expect(file).toBe(files[i]));
}

const dropArea = () => screen.getByText('Drop here').closest('label')!;

test('<FileInput /> calls onChange with picked files', async () => {
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);

  await userEvent.upload(screen.getByLabelText('Drop here'), pdf);

  expect(onChange.mock.calls[0][0][0]).toBe(pdf);
});

test('<FileInput /> can pick the same file twice', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);
  const input = screen.getByLabelText('Drop here') as HTMLInputElement;

  await user.upload(input, pdf);
  await user.upload(input, pdf);

  expect(onChange).toHaveBeenCalledTimes(2);
});

test('<FileInput /> accepts dropped files', () => {
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);

  drop(dropArea(), [pdf]);

  expectLastFiles(onChange, [pdf]);

  expect(dropArea()).toHaveAttribute('data-dragging', 'false');
});

test.each([
  ['the input is disabled', { disabled: true }, [pdf]],
  ['a file does not match accept', { accept: '.pdf' }, [png]],
  ['a type does not match accept', { accept: 'image/*' }, [pdf]],
  ['several files without multiple', {}, [pdf, png]],
])('<FileInput /> ignores a drop when %s', (_, props, files) => {
  const onChange = vi.fn();
  render(
    <FileInput onChange={onChange} {...props}>
      Drop here
    </FileInput>,
  );

  drop(dropArea(), files);

  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> accepts matching files and several with multiple', () => {
  const onChange = vi.fn();
  render(
    <FileInput onChange={onChange} accept=".pdf, image/*" multiple>
      Drop here
    </FileInput>,
  );

  drop(dropArea(), [pdf, png]);

  expectLastFiles(onChange, [pdf, png]);
});

test('<FileInput /> does not get stuck dragging after a drop with no files', () => {
  render(<FileInput>Drop here</FileInput>);
  const area = dropArea();

  // For example text, not files.
  fireEvent.dragEnter(area, { dataTransfer: { items: ['text'], files: [] } });
  fireEvent.drop(area, { dataTransfer: { files: [] } });

  fireEvent.dragEnter(area, { dataTransfer: { items: [pdf], files: [pdf] } });

  expect(area).toHaveAttribute('data-dragging', 'true');

  fireEvent.dragLeave(area);

  expect(area).toHaveAttribute('data-dragging', 'false');
});

test('<FileInput /> accepts an exact file type', () => {
  const onChange = vi.fn();
  render(
    <FileInput onChange={onChange} accept="application/pdf">
      Drop here
    </FileInput>,
  );

  drop(dropArea(), [pdf]);

  expectLastFiles(onChange, [pdf]);
});

test('<FileInput /> stays in dragging state while over a child', () => {
  render(<FileInput>Drop here</FileInput>);
  const area = dropArea();
  const data = { dataTransfer: { items: [pdf], files: [pdf] } };

  fireEvent.dragEnter(area, data);
  fireEvent.dragOver(area, data);
  // Moving onto a child fires enter on the child, then leave on the parent.
  fireEvent.dragEnter(area, data);
  fireEvent.dragLeave(area);

  expect(area).toHaveAttribute('data-dragging', 'true');

  fireEvent.dragLeave(area);

  expect(area).toHaveAttribute('data-dragging', 'false');
});

test('<FileInput /> ignores drags and drops without data', () => {
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);
  const area = dropArea();

  fireEvent.dragEnter(area, { dataTransfer: {} });

  expect(area).toHaveAttribute('data-dragging', 'false');

  fireEvent.drop(area, { dataTransfer: {} });

  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> ignores a change with no files and calls onClick', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onClick = vi.fn();
  render(
    <FileInput onChange={onChange} onClick={onClick}>
      Drop here
    </FileInput>,
  );
  const input = screen.getByLabelText('Drop here');

  // Some browsers send a change with no files when the dialog is cancelled.
  // userEvent sends no change when the files stay the same, so use fireEvent.
  fireEvent.change(input, { target: { files: [] } });
  await user.click(input);

  expect(onChange).not.toHaveBeenCalled();
  expect(onClick).toHaveBeenCalledTimes(1);
});

test('<FileInput disabled /> marks the drop area as disabled', () => {
  const { rerender } = render(<FileInput>Drop here</FileInput>);

  expect(dropArea()).toHaveAttribute('data-disabled', 'false');

  rerender(<FileInput disabled>Drop here</FileInput>);

  expect(dropArea()).toHaveAttribute('data-disabled', 'true');

  fireEvent.dragEnter(dropArea(), {
    dataTransfer: { items: [pdf], files: [pdf] },
  });

  expect(dropArea()).toHaveAttribute('data-dragging', 'false');
});

test('<FileInput /> in a disabled fieldset takes no dropped files', () => {
  const onChange = vi.fn();
  render(
    <fieldset disabled>
      <FileInput onChange={onChange}>Drop here</FileInput>
    </fieldset>,
  );
  const dataTransfer = { items: [pdf], files: [pdf], dropEffect: 'copy' };

  fireEvent.dragEnter(dropArea(), { dataTransfer });

  expect(dropArea()).toHaveAttribute('data-dragging', 'false');

  fireEvent.dragOver(dropArea(), { dataTransfer });

  expect(dataTransfer.dropEffect).toBe('none');

  fireEvent.drop(dropArea(), { dataTransfer });

  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> lets a drop happen when it is enabled', () => {
  render(<FileInput>Drop here</FileInput>);
  const dataTransfer = { items: [pdf], files: [pdf], dropEffect: 'copy' };

  fireEvent.dragOver(dropArea(), { dataTransfer });

  expect(dataTransfer.dropEffect).toBe('copy');
});

test('<FileInput accept="*/*" /> accepts any file', () => {
  const onChange = vi.fn();
  render(
    <FileInput onChange={onChange} accept="*/*">
      Drop here
    </FileInput>,
  );

  drop(dropArea(), [pdf]);

  expectLastFiles(onChange, [pdf]);
});

// jsdom has no DataTransfer, which the browser uses to copy a FileList.
class FakeDataTransfer {
  files = [] as unknown as FileList;
  items = { add: (file: File) => (this.files as unknown as File[]).push(file) };
}

// Acts like a file input in Chrome: `files` can be set to a FileList, and
// setting `value` to '' empties that same FileList in place. jsdom can not
// create a FileList, and the one from userEvent.upload can not be assigned
// back.
function browserFiles(input: HTMLInputElement) {
  let files = [] as unknown as FileList;
  Object.defineProperties(input, {
    files: {
      configurable: true,
      get: () => files,
      set: (value: FileList) => {
        files = value;
      },
    },
    value: {
      configurable: true,
      get: () => (files.length ? `C:\\fakepath\\${files[0].name}` : ''),
      set: (value: string) => {
        if (value === '') {
          (files as unknown as File[]).length = 0;
        }
      },
    },
  });
  return {
    pick(picked: File[]) {
      files = [...picked] as unknown as FileList;
      fireEvent.change(input);
    },
  };
}

afterEach(() => {
  vi.unstubAllGlobals();
});

function setup(props: Partial<FileInputProps> = {}) {
  vi.stubGlobal('DataTransfer', FakeDataTransfer);
  const user = userEvent.setup();
  const onChange = vi.fn();
  render(
    <FileInput onChange={onChange} {...props}>
      Drop here
    </FileInput>,
  );
  const input = screen.getByLabelText('Drop here') as HTMLInputElement;
  return { user, onChange, input, ...browserFiles(input) };
}

const cancel = (input: HTMLInputElement) =>
  fireEvent(input, new Event('cancel', { bubbles: true }));

test('<FileInput /> keeps the chosen file when the dialog is cancelled', async () => {
  const { user, onChange, input, pick } = setup();

  pick([pdf]);
  await user.click(input);

  expect(input.files).toHaveLength(0);

  cancel(input);

  expect(input.files).toHaveLength(1);
  expect(input.files![0]).toBe(pdf);
  expect(onChange).toHaveBeenCalledTimes(1);
});

test('<FileInput /> does not empty the FileList given to onChange', async () => {
  const { user, onChange, input, pick } = setup();

  pick([pdf]);
  await user.click(input);

  const given = onChange.mock.calls[0][0];

  expect(given).toHaveLength(1);
  expect(given[0]).toBe(pdf);
});

test('<FileInput /> keeps the chosen file when cancel sends an empty change', async () => {
  const { user, onChange, input, pick } = setup();

  pick([pdf]);
  await user.click(input);
  pick([]);

  expect(input.files![0]).toBe(pdf);
  expect(onChange).toHaveBeenCalledTimes(1);
});

test('<FileInput /> does not put back old files after a new pick', async () => {
  const { user, onChange, input, pick } = setup();

  pick([pdf]);
  await user.click(input);
  pick([png]);
  cancel(input);

  expect(input.files![0]).toBe(png);
  expect(onChange).toHaveBeenCalledTimes(2);
});

test('<FileInput /> leaves an empty input empty when cancelled', async () => {
  const { user, onChange, input } = setup();

  await user.click(input);
  cancel(input);

  expect(input.files).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> keeps the files when onClick prevents the dialog', async () => {
  const { user, input, pick } = setup({
    onClick: (e) => e.preventDefault(),
  });

  pick([pdf]);
  await user.click(input);

  expect(input.files![0]).toBe(pdf);
});

test.each([
  ['there is no DataTransfer', undefined],
  [
    'DataTransfer throws on new',
    class {
      constructor() {
        throw new TypeError('Illegal constructor');
      }
    },
  ],
])('<FileInput /> still clears the input when %s', async (_, dataTransfer) => {
  const { user, onChange, input, pick } = setup();
  vi.stubGlobal('DataTransfer', dataTransfer);

  pick([pdf]);
  await user.click(input);
  cancel(input);

  expect(input.files).toHaveLength(0);

  pick([pdf]);

  expect(onChange).toHaveBeenCalledTimes(2);
});

test('<FileInput /> passes the input to ref', () => {
  const ref = createRef<HTMLInputElement>();
  render(<FileInput ref={ref}>Drop here</FileInput>);

  expect(ref.current).toBe(screen.getByLabelText('Drop here'));
});

test('<FileInput /> does not put back old files after a drop', async () => {
  const { user, onChange, input, pick } = setup();

  pick([pdf]);
  await user.click(input);
  // The dialog closed without any event, then the user dropped a file.
  drop(dropArea(), [png]);
  pick([]);

  expect(input.files).toHaveLength(0);

  expectLastFiles(onChange, [png]);
});

test('<FileInput /> puts dropped files in the input and keeps them on cancel', async () => {
  const { user, input, pick } = setup();

  pick([pdf]);
  drop(dropArea(), [png]);

  expect(input.files).toHaveLength(1);
  expect(input.files![0]).toBe(png);

  await user.click(input);
  cancel(input);

  expect(input.files).toHaveLength(1);
  expect(input.files![0]).toBe(png);
});
