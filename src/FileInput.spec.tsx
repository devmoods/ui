import { fireEvent, render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { FileInput } from './FileInput';

const pdf = new File(['%PDF'], 'report.pdf', { type: 'application/pdf' });
const png = new File(['png'], 'photo.png', { type: 'image/png' });

function drop(element: Element, files: File[]) {
  fireEvent.dragEnter(element, { dataTransfer: { items: files, files } });
  fireEvent.drop(element, { dataTransfer: { files } });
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

  expect(onChange).toHaveBeenCalledWith([pdf]);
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

  expect(onChange).toHaveBeenCalledWith([pdf, png]);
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

  expect(onChange).toHaveBeenCalledWith([pdf]);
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
});
