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
  const onChange = vi.fn();
  render(<FileInput onChange={onChange}>Drop here</FileInput>);
  const input = screen.getByLabelText('Drop here') as HTMLInputElement;

  await userEvent.upload(input, pdf);
  fireEvent.click(input);

  expect(input.value).toBe('');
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
