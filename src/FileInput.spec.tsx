import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef, useState } from 'react';
import { type Mock } from 'vitest';

import { FileInput, type FileInputProps } from './FileInput';
import { ExpenseReceipt } from './FileInput.stories';
import { LocaleProvider } from './LocaleProvider';
import { enTexts } from './texts';

const pdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
const png = new File(['png'], 'photo.png', { type: 'image/png' });

// A file that says it has this size, without the bytes.
function fileOfSize(name: string, size: number, type = 'image/png') {
  const file = new File(['x'], name, { type });
  Object.defineProperty(file, 'size', { value: size });
  return file;
}

const MB = 1024 * 1024;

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

test('<FileInput /> keeps the files that fit in a drop, and tells about the others', () => {
  const onReject = vi.fn();
  const { onChange, input } = setup({
    multiple: true,
    accept: 'image/*',
    maxSize: 20 * MB,
    maxFiles: 2,
    onReject,
  });
  const big = fileOfSize('big.png', 20 * MB + 1);
  const atLimit = fileOfSize('limit.png', 20 * MB);
  const extra = fileOfSize('extra.png', 1);

  drop(dropArea(), [pdf, big, png, atLimit, extra]);

  expectLastFiles(onChange, [png, atLimit]);

  expect(Array.from(input.files!)).toHaveLength(2);
  // The input may empty its list later, so the app has another one.
  expect(input.files).not.toBe(onChange.mock.lastCall![0]);

  const rejections = onReject.mock.lastCall![0];

  expect(onReject).toHaveBeenCalledTimes(1);
  expect(rejections.map((r: { reason: string }) => r.reason)).toEqual([
    'type',
    'size',
    'count',
  ]);
  expect(rejections[0].file).toBe(pdf);
  expect(rejections[1].file).toBe(big);
  expect(rejections[2].file).toBe(extra);

  const alert = screen.getByRole('alert');

  expect(alert).toHaveTextContent('report.pdf is the wrong type of file');
  expect(alert).toHaveTextContent('big.png is larger than 20 MB');
  expect(alert).toHaveTextContent(
    'extra.png was not added. There was only room for 2.',
  );
  expect(input).toHaveAccessibleDescription(/big\.png is larger than 20 MB/);
  // The files it holds are fine.
  expect(input).toHaveAttribute('aria-invalid', 'false');
});

test('<FileInput /> takes the first of several dropped files without multiple', () => {
  const { onChange } = setup({ maxFiles: 5 });

  drop(dropArea(), [pdf, png]);

  expectLastFiles(onChange, [pdf]);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'photo.png was not added. There was only room for 1.',
  );
});

test('<FileInput /> checks the size and count of picked files, but not accept', () => {
  const { onChange, input, pick } = setup({
    multiple: true,
    accept: '.jpg',
    maxSize: 1024,
    maxFiles: 1,
  });
  const jpeg = fileOfSize('photo.jpeg', 1024, 'image/jpeg');

  pick([fileOfSize('big.jpg', 1025), jpeg, png]);

  expectLastFiles(onChange, [jpeg]);

  expect(input.files).toHaveLength(1);
  expect(input.files![0]).toBe(jpeg);

  const alert = screen.getByRole('alert');

  expect(alert).toHaveTextContent('big.jpg is larger than 1 kB');
  expect(alert).toHaveTextContent('photo.png was not added.');
  expect(alert).not.toHaveTextContent('wrong type');
});

test('<FileInput webkitdirectory /> takes all the files of a picked folder', () => {
  const { onChange, pick } = setup({ webkitdirectory: '' } as object);

  pick([pdf, png]);

  expectLastFiles(onChange, [pdf, png]);

  expect(screen.queryByRole('alert')).toBeNull();
});

test('<FileInput /> keeps the files from before when none of the picked fit', async () => {
  const onReject = vi.fn();
  const { user, onChange, input, pick } = setup({ maxSize: 100, onReject });

  pick([pdf]);
  await user.click(input);
  pick([fileOfSize('big.png', 101)]);

  expect(input.files).toHaveLength(1);
  expect(input.files![0]).toBe(pdf);
  expect(onChange).toHaveBeenCalledTimes(1);
  expect(onReject).toHaveBeenCalledTimes(1);
  expect(screen.getByRole('alert')).toHaveTextContent(
    'big.png is larger than 100 byte',
  );
});

test('<FileInput /> has no files when the first pick does not fit', () => {
  const { onChange, input, pick } = setup({ maxSize: 100 });

  pick([fileOfSize('big.png', 101)]);

  expect(input.files).toHaveLength(0);
  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> gives the files that fit, also when it can not create a FileList', () => {
  const { onChange, input, pick } = setup({ multiple: true, maxSize: 100 });
  vi.stubGlobal('DataTransfer', undefined);

  pick([fileOfSize('big.png', 101), pdf]);

  expectLastFiles(onChange, [pdf]);

  const given = onChange.mock.lastCall![0] as FileList;

  expect(given.item(0)).toBe(pdf);
  expect(given.item(1)).toBeNull();
  // A form must not send the file that was refused.
  expect(input.files).toHaveLength(0);
});

test('<FileInput /> tells again about the same file, and stops after a good one', () => {
  const { pick } = setup({ maxSize: 100 });
  const big = fileOfSize('big.png', 101);

  pick([big]);
  const first = screen.getByRole('alert');
  pick([big]);

  // A new element, or a screen reader does not read the same text again.
  expect(screen.getByRole('alert')).not.toBe(first);

  pick([pdf]);

  expect(screen.queryByRole('alert')).toBeNull();
});

test('<FileInput /> says the limit there was, also when the app lowers it', () => {
  function Photos() {
    const [count, setCount] = useState(0);
    return (
      <FileInput
        multiple
        maxFiles={2 - count}
        onChange={(files) => setCount((old) => old + files.length)}
      >
        Drop here
      </FileInput>
    );
  }
  render(<Photos />);

  drop(dropArea(), [pdf, png, fileOfSize('extra.png', 1)]);

  expect(screen.getByRole('alert')).toHaveTextContent('only room for 2');

  drop(dropArea(), [png]);

  expect(screen.getByRole('alert')).toHaveTextContent('only room for 0');
});

test('<FileInput /> treats room below zero as none', () => {
  const { onChange } = setup({ multiple: true, maxFiles: -1 });

  drop(dropArea(), [pdf]);

  expect(onChange).not.toHaveBeenCalled();
  expect(screen.getByRole('alert')).toHaveTextContent('only room for 0');
});

test('<FileInput /> names the first files when many are refused', () => {
  setup({ multiple: true, maxSize: 1.5 * MB });

  drop(
    dropArea(),
    ['a', 'b', 'c', 'd'].map((name) => fileOfSize(`${name}.png`, 2 * MB)),
  );

  expect(screen.getByRole('alert')).toHaveTextContent(
    '4 files are larger than 1.5 MB: a.png, b.png, c.png …',
  );
});

test('<FileInput /> tells about refused files in the language of the app', () => {
  render(
    <LocaleProvider locale="nb">
      <FileInput maxSize={1.5 * MB}>Drop here</FileInput>
    </LocaleProvider>,
  );

  drop(dropArea(), [fileOfSize('film.mov', 2 * MB)]);

  expect(screen.getByRole('alert')).toHaveTextContent(
    'film.mov er større enn 1,5 MB',
  );
});

test('<FileInput /> shows a file name with braces as it is', () => {
  render(
    <LocaleProvider locale="en" texts={enTexts}>
      <FileInput maxSize={MB}>Drop here</FileInput>
    </LocaleProvider>,
  );

  drop(dropArea(), [fileOfSize('{size}<b>.png', 2 * MB)]);

  expect(screen.getByRole('alert')).toHaveTextContent(
    '{size}<b>.png is larger than 1 MB',
  );
});

test('<FileInput /> removes the message when the form is reset', async () => {
  const user = userEvent.setup();
  render(
    <form>
      <FileInput accept="image/*">Drop here</FileInput>
      <button type="reset">Reset</button>
    </form>,
  );

  drop(dropArea(), [pdf]);

  expect(screen.getByRole('alert')).toBeInTheDocument();

  await user.click(screen.getByText('Reset'));

  await waitFor(() => expect(screen.queryByRole('alert')).toBeNull());
});

test('<FileInput /> shows the refused files next to an error from the app', () => {
  render(
    <FileInput
      label="Receipt"
      accept=".pdf"
      error="Add a receipt"
      aria-describedby="more"
    >
      Drop here
    </FileInput>,
  );
  const input = screen.getByLabelText(/Receipt/);

  drop(dropArea(), [png]);

  expect(input).toHaveAttribute(
    'aria-describedby',
    expect.stringMatching(/^more /),
  );
  expect(input).toHaveAccessibleDescription(
    'Add a receipt photo.png is the wrong type of file',
  );
  expect(input).toHaveAttribute('aria-invalid', 'true');
});

test('<FileInput label /> is named by the label and the drop area', () => {
  render(<FileInput label="Photos">Drop here</FileInput>);

  expect(
    screen.getByLabelText('Photos', { selector: 'input' }),
  ).toHaveAccessibleName('Photos Drop here');
});

test('<FileInput /> does not keep an old file in the input after a drop it can not copy', () => {
  const { onChange, input, pick } = setup({ multiple: true, maxSize: 100 });
  vi.stubGlobal('DataTransfer', undefined);

  pick([pdf]);
  drop(dropArea(), [png, fileOfSize('big.png', 101)]);

  expectLastFiles(onChange, [png]);

  expect(input.files).toHaveLength(0);
});

test.each([
  { cancelled: false, left: 0 },
  { cancelled: true, left: 1 },
])(
  '<FileInput /> has $left files after a reset (cancelled: $cancelled) and a refused pick',
  async ({ cancelled, left }) => {
    vi.stubGlobal('DataTransfer', FakeDataTransfer);
    const user = userEvent.setup();
    render(
      <form
        data-testid="form"
        onReset={(e) => {
          if (cancelled) {
            e.preventDefault();
          }
        }}
      >
        <FileInput maxSize={100}>Drop here</FileInput>
      </form>,
    );
    const input = screen.getByLabelText('Drop here') as HTMLInputElement;
    const { pick } = browserFiles(input);

    pick([pdf]);
    // The dialog closes without any event.
    await user.click(input);
    act(() => screen.getByTestId<HTMLFormElement>('form').reset());
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    pick([fileOfSize('big.png', 101)]);

    expect(input.files).toHaveLength(left);
  },
);

test('<FileInput /> counts whole files when the limit is a fraction', () => {
  const { onChange } = setup({ multiple: true, maxFiles: 1.5 });

  drop(dropArea(), [pdf, png]);

  expectLastFiles(onChange, [pdf]);

  expect(screen.getByRole('alert')).toHaveTextContent('only room for 1.');
});

test.each<[string, NonNullable<FileInputProps['onReject']>]>([
  ['the list', (rejections) => rejections.pop()],
  [
    'an item in the list',
    (rejections) => {
      rejections[0].reason = 'count';
    },
  ],
])(
  '<FileInput /> keeps its message when the app changes %s from onReject',
  (_what, onReject) => {
    setup({ maxSize: 100, onReject });

    drop(dropArea(), [fileOfSize('big.png', 101)]);

    expect(screen.getByRole('alert')).toHaveTextContent('big.png is larger');
  },
);

test('<FileInput /> counts a limit of NaN as none, but takes one file without multiple', () => {
  const { onChange, input } = setup({ maxFiles: NaN });

  drop(dropArea(), [pdf, png]);

  expectLastFiles(onChange, [pdf]);

  expect(input.files).toHaveLength(1);
  expect(screen.getByRole('alert')).toHaveTextContent('only room for 1.');
});

test('<FileInput multiple /> takes all files with a limit of NaN', () => {
  const { onChange } = setup({ multiple: true, maxFiles: NaN });

  drop(dropArea(), [pdf, png]);

  expectLastFiles(onChange, [pdf, png]);

  expect(screen.queryByRole('alert')).toBeNull();
});

test('the receipt story says why a file was left out, and empties the input on remove', async () => {
  vi.stubGlobal('DataTransfer', FakeDataTransfer);
  const user = userEvent.setup();
  render(<ExpenseReceipt />);
  const input = screen.getByLabelText(/Add receipt/) as HTMLInputElement;
  browserFiles(input);

  drop(screen.getByText('Add receipt').closest('label')!, [
    fileOfSize('big.png', 21 * MB),
    pdf,
  ]);

  expect(screen.getByText('report.pdf')).toBeInTheDocument();
  expect(screen.getByRole('alert')).toHaveTextContent(
    'big.png is larger than 20 MB',
  );
  expect(input.files).toHaveLength(1);

  await user.click(screen.getByRole('button', { name: 'Remove report.pdf' }));

  expect(screen.queryByText('report.pdf')).toBeNull();
  expect(input.files).toHaveLength(0);

  await user.click(input);
  cancel(input);

  expect(input.files).toHaveLength(0);
});

test('<FileInput /> uses only phrasing elements inside its span root', () => {
  const { container } = render(
    <FileInput label="Receipt" hint="PDF or PNG" error="Add a file">
      Drop here
    </FileInput>,
  );

  expect(container.querySelector('span div, span p')).toBeNull();
});

test('<FileInput /> clamps stray dragleave and forwards caller drag handlers', () => {
  const onDragEnter = vi.fn();
  const onDragLeave = vi.fn();
  const onDragOver = vi.fn();
  const onDrop = vi.fn();
  render(
    <FileInput
      onDragEnter={onDragEnter}
      onDragLeave={onDragLeave}
      onDragOver={onDragOver}
      onDrop={onDrop}
    >
      <span>Drop here</span>
    </FileInput>,
  );
  const area = dropArea();
  const child = screen.getByText('Drop here');

  // A stray dragleave before any dragenter must not make the counter negative.
  fireEvent.dragLeave(area);
  fireEvent.dragEnter(area, { dataTransfer: { items: [pdf], files: [pdf] } });
  fireEvent.dragEnter(child, { dataTransfer: { items: [pdf], files: [pdf] } });
  fireEvent.dragLeave(child);

  expect(area).toHaveAttribute('data-dragging', 'true');

  fireEvent.dragOver(area, { dataTransfer: { items: [pdf], files: [pdf] } });
  fireEvent.drop(area, { dataTransfer: { files: [pdf] } });

  expect(area).toHaveAttribute('data-dragging', 'false');
  expect(onDragEnter).toHaveBeenCalledTimes(2);
  expect(onDragLeave).toHaveBeenCalledTimes(2);
  expect(onDragOver).toHaveBeenCalledTimes(1);
  expect(onDrop).toHaveBeenCalledTimes(1);
});

test('<FileInput /> skips caller onDrop when disabled and respects defaultPrevented in onDrop', () => {
  const onDrop = vi.fn();
  const onChange = vi.fn();
  const { rerender } = render(
    <FileInput disabled onDrop={onDrop} onChange={onChange}>
      Drop here
    </FileInput>,
  );

  drop(dropArea(), [pdf]);

  expect(onDrop).not.toHaveBeenCalled();
  expect(onChange).not.toHaveBeenCalled();

  const cancelDrop = vi.fn((e: React.DragEvent<HTMLInputElement>) => {
    e.preventDefault();
  });
  rerender(
    <FileInput onDrop={cancelDrop} onChange={onChange}>
      Drop here
    </FileInput>,
  );

  drop(dropArea(), [pdf]);

  expect(cancelDrop).toHaveBeenCalledTimes(1);
  expect(onChange).not.toHaveBeenCalled();
});

test('<FileInput /> still prevents default and clears dragging if caller drag handlers throw', () => {
  const onDragOver = vi.fn(() => {
    throw new Error('dragOver failed');
  });
  const onDrop = vi.fn(() => {
    throw new Error('drop failed');
  });
  render(
    <FileInput onDragOver={onDragOver} onDrop={onDrop}>
      Drop here
    </FileInput>,
  );
  const area = dropArea();
  fireEvent.dragEnter(area, { dataTransfer: { items: [pdf], files: [pdf] } });

  expect(area).toHaveAttribute('data-dragging', 'true');

  const dragOverEvent = new Event('dragover', {
    bubbles: true,
    cancelable: true,
  });
  const suppressError = (event: ErrorEvent) => event.preventDefault();
  window.addEventListener('error', suppressError);
  try {
    act(() => {
      try {
        area.dispatchEvent(dragOverEvent);
      } catch {
        // Expected from throwing onDragOver.
      }
    });

    expect(dragOverEvent.defaultPrevented).toBe(true);

    const dropEvent = new Event('drop', { bubbles: true, cancelable: true });
    Object.defineProperty(dropEvent, 'dataTransfer', {
      value: { files: [pdf] },
    });
    act(() => {
      try {
        area.dispatchEvent(dropEvent);
      } catch {
        // Expected from throwing onDrop.
      }
    });

    expect(dropEvent.defaultPrevented).toBe(true);
    expect(area).toHaveAttribute('data-dragging', 'false');
  } finally {
    window.removeEventListener('error', suppressError);
  }
});
