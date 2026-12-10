import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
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
  const rendered = render(
    <FileInput onChange={onChange} {...props}>
      Drop here
    </FileInput>,
  );
  const input = screen.getByLabelText('Drop here') as HTMLInputElement;
  return { user, onChange, input, ...rendered, ...browserFiles(input) };
}

const cancel = (input: HTMLInputElement) =>
  fireEvent(input, new Event('cancel', { bubbles: true }));

test('<FileInput /> picks files, allows re-picking the same file, and ignores empty change while calling onClick', async () => {
  const user = userEvent.setup();
  const onChange = vi.fn();
  const onClick = vi.fn();
  render(
    <FileInput onChange={onChange} onClick={onClick}>
      Drop here
    </FileInput>,
  );
  const input = screen.getByLabelText('Drop here') as HTMLInputElement;

  await user.upload(input, pdf);
  expect(onChange.mock.calls[0][0][0]).toBe(pdf);

  await user.upload(input, pdf);
  expect(onChange).toHaveBeenCalledTimes(2);

  // Some browsers send a change with no files when the dialog is cancelled.
  // userEvent sends no change when the files stay the same, so use fireEvent.
  fireEvent.change(input, { target: { files: [] } });
  await user.click(input);
  expect(onChange).toHaveBeenCalledTimes(2);
  expect(onClick).toHaveBeenCalledTimes(3);
});

test('<FileInput /> accepts dropped files matching accept and multiple rules', () => {
  const cases: Array<[string, Partial<FileInputProps>, File[]]> = [
    ['default', {}, [pdf]],
    [
      'multiple with extension and wildcard',
      { accept: '.pdf, image/*', multiple: true },
      [pdf, png],
    ],
    ['exact MIME type', { accept: 'application/pdf' }, [pdf]],
    ['wildcard */*', { accept: '*/*' }, [pdf]],
  ];

  for (const [label, props, files] of cases) {
    const onChange = vi.fn();
    const { unmount } = render(
      <FileInput onChange={onChange} {...props}>
        Drop here
      </FileInput>,
    );
    const dataTransfer = { items: files, files, dropEffect: 'copy' };
    fireEvent.dragOver(dropArea(), { dataTransfer });
    expect(dataTransfer.dropEffect, label).toBe('copy');

    drop(dropArea(), files);
    expectLastFiles(onChange, files);
    expect(dropArea(), label).toHaveAttribute('data-dragging', 'false');
    unmount();
  }
});

test('<FileInput /> ignores dropped files that fail accept, multiple, or disabled rules', () => {
  const cases: Array<[string, Partial<FileInputProps>, File[]]> = [
    ['the input is disabled', { disabled: true }, [pdf]],
    ['a file does not match accept', { accept: '.pdf' }, [png]],
    ['a type does not match accept', { accept: 'image/*' }, [pdf]],
    ['several files without multiple', {}, [pdf, png]],
  ];

  for (const [label, props, files] of cases) {
    const onChange = vi.fn();
    const { unmount } = render(
      <FileInput onChange={onChange} {...props}>
        Drop here
      </FileInput>,
    );

    drop(dropArea(), files);
    expect(onChange, label).not.toHaveBeenCalled();
    unmount();
  }
});

test('<FileInput /> tracks dragging state across child elements, empty drops, and missing dataTransfer', () => {
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);
  const area = dropArea();
  const data = { dataTransfer: { items: [pdf], files: [pdf] } };

  // Drags and drops without data are ignored.
  fireEvent.dragEnter(area, { dataTransfer: {} });
  expect(area).toHaveAttribute('data-dragging', 'false');
  fireEvent.drop(area, { dataTransfer: {} });
  expect(onChange).not.toHaveBeenCalled();

  // Does not get stuck dragging after a drop with no files (e.g. text).
  fireEvent.dragEnter(area, { dataTransfer: { items: ['text'], files: [] } });
  fireEvent.drop(area, { dataTransfer: { files: [] } });

  // Stays in dragging state while moving onto a child (enter child, leave parent).
  fireEvent.dragEnter(area, data);
  fireEvent.dragOver(area, data);
  fireEvent.dragEnter(area, data);
  fireEvent.dragLeave(area);
  expect(area).toHaveAttribute('data-dragging', 'true');

  fireEvent.dragLeave(area);
  expect(area).toHaveAttribute('data-dragging', 'false');
});

test('<FileInput /> blocks drag and drop when disabled or inside a disabled fieldset', () => {
  const { rerender, unmount } = render(<FileInput>Drop here</FileInput>);
  expect(dropArea()).toHaveAttribute('data-disabled', 'false');

  rerender(<FileInput disabled>Drop here</FileInput>);
  expect(dropArea()).toHaveAttribute('data-disabled', 'true');
  fireEvent.dragEnter(dropArea(), {
    dataTransfer: { items: [pdf], files: [pdf] },
  });
  expect(dropArea()).toHaveAttribute('data-dragging', 'false');
  unmount();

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

test('<FileInput /> preserves chosen files on cancel, empty cancel change, and prevented onClick without emptying onChange FileList', async () => {
  const first = setup();
  first.pick([pdf]);
  await first.user.click(first.input);
  expect(first.input.files).toHaveLength(0);
  // The FileList already handed to onChange stays intact.
  const given = first.onChange.mock.calls[0][0];
  expect(given).toHaveLength(1);
  expect(given[0]).toBe(pdf);

  cancel(first.input);
  expect(first.input.files).toHaveLength(1);
  expect(first.input.files![0]).toBe(pdf);
  expect(first.onChange).toHaveBeenCalledTimes(1);
  first.unmount();

  // Cancel sending an empty change restores the chosen file.
  const second = setup();
  second.pick([pdf]);
  await second.user.click(second.input);
  second.pick([]);
  expect(second.input.files![0]).toBe(pdf);
  expect(second.onChange).toHaveBeenCalledTimes(1);
  second.unmount();

  // An empty input stays empty when cancelled.
  const third = setup();
  await third.user.click(third.input);
  cancel(third.input);
  expect(third.input.files).toHaveLength(0);
  expect(third.onChange).not.toHaveBeenCalled();
  third.unmount();

  // Keeping files when onClick prevents the dialog.
  const fourth = setup({ onClick: (e) => e.preventDefault() });
  fourth.pick([pdf]);
  await fourth.user.click(fourth.input);
  expect(fourth.input.files![0]).toBe(pdf);
});

test('<FileInput /> replaces saved files on a new pick or drop and keeps dropped files on cancel', async () => {
  const first = setup();
  first.pick([pdf]);
  await first.user.click(first.input);
  first.pick([png]);
  cancel(first.input);
  expect(first.input.files![0]).toBe(png);
  expect(first.onChange).toHaveBeenCalledTimes(2);
  first.unmount();

  const second = setup();
  second.pick([pdf]);
  await second.user.click(second.input);
  // The dialog closed without any event, then the user dropped a file.
  drop(dropArea(), [png]);
  second.pick([]);
  expect(second.input.files).toHaveLength(0);
  expectLastFiles(second.onChange, [png]);
  second.unmount();

  const third = setup();
  third.pick([pdf]);
  drop(dropArea(), [png]);
  expect(third.input.files).toHaveLength(1);
  expect(third.input.files![0]).toBe(png);
  await third.user.click(third.input);
  cancel(third.input);
  expect(third.input.files).toHaveLength(1);
  expect(third.input.files![0]).toBe(png);
});

test('<FileInput /> still clears the input when DataTransfer is missing or throws', async () => {
  const cases: Array<[string, unknown]> = [
    ['there is no DataTransfer', undefined],
    [
      'DataTransfer throws on new',
      class {
        constructor() {
          throw new TypeError('Illegal constructor');
        }
      },
    ],
  ];

  for (const [label, dataTransfer] of cases) {
    const { user, onChange, input, pick, unmount } = setup();
    vi.stubGlobal('DataTransfer', dataTransfer);

    pick([pdf]);
    await user.click(input);
    cancel(input);

    expect(input.files, label).toHaveLength(0);
    pick([pdf]);
    expect(onChange, label).toHaveBeenCalledTimes(2);
    unmount();
  }
});
