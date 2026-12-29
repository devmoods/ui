import { act, fireEvent, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import {
  createRef,
  StrictMode,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';

import { LocaleProvider } from './LocaleProvider';
import {
  UploadList,
  type UploadItem,
  type UploadListProps,
} from './UploadList';

const photo = (name = 'a.png') => new File(['x'], name, { type: 'image/png' });

const items: UploadItem[] = [
  { id: 1, name: 'a.pdf' },
  { id: 2, name: 'b.pdf' },
  { id: 3, name: 'c.pdf' },
];

const news = (container: HTMLElement) =>
  container.querySelector('[aria-live="polite"]')!;

const remove = (name: string) =>
  screen.getByRole('button', { name: `Remove ${name}` });

function Files({
  initial = items,
  ...props
}: Partial<UploadListProps> & { initial?: UploadItem[] }) {
  const [files, setFiles] = useState(initial);

  return (
    <UploadList
      items={files}
      onRemove={({ id }) =>
        setFiles((old) => old.filter((item) => item.id !== id))
      }
      onRetry={({ id }) =>
        setFiles((old) =>
          old.map((item) =>
            item.id === id ? { ...item, status: 'uploading' } : item,
          ),
        )
      }
      {...props}
    />
  );
}

beforeEach(() => {
  let count = 0;
  URL.createObjectURL = vi.fn(() => `blob:${++count}`);
  URL.revokeObjectURL = vi.fn();
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe('what a file shows', () => {
  test.each(['list', 'grid'] as const)(
    'distinguishes numeric and text ids in a %s',
    (layout) => {
      const files = [
        { id: 1, name: 'local.jpg' },
        { id: '1', name: 'remote.jpg' },
        { id: 2, name: 'keep.jpg' },
      ];
      const { rerender } = render(
        <UploadList items={files} layout={layout} onRemove={vi.fn()} />,
      );

      rerender(
        <UploadList
          items={files.slice(2)}
          layout={layout}
          onRemove={vi.fn()}
        />,
      );

      expect(screen.getAllByRole('listitem')).toHaveLength(1);
      expect(remove('keep.jpg')).toBeInTheDocument();
    },
  );

  test('name and size, from the file or from the app', () => {
    render(
      <UploadList
        items={[
          { id: 1, name: 'a.txt', file: new File(['12345'], 'a.txt') },
          { id: 2, name: 'b.pdf', size: 1.5 * 1024 * 1024 },
          { id: 3, name: 'c.pdf' },
        ]}
      />,
    );

    const rows = screen.getAllByRole('listitem');

    expect(rows[0]).toHaveTextContent(/^a\.txt5 byte$/);
    expect(rows[1]).toHaveTextContent(/^b\.pdf1\.5 MB$/);
    expect(rows[2]).toHaveTextContent(/^c\.pdf$/);
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  test.each([
    [{ status: 'uploading' }, 'Uploading'],
    [{ status: 'uploading', progress: 0 }, 'Uploading, 0%'],
    [{ status: 'uploading', progress: 0.45 }, 'Uploading, 45%'],
    [{ status: 'uploading', progress: 7 }, 'Uploading, 100%'],
    [{ status: 'uploading', progress: -1 }, 'Uploading, 0%'],
    [{ status: 'uploading', progress: NaN }, 'Uploading'],
    [{ status: 'done', progress: 1 }, 'Uploaded'],
    [{ status: 'failed' }, 'Could not upload the file'],
    [{ status: 'failed', error: '' }, 'Could not upload the file'],
    [{ status: 'failed', error: 'No room left' }, 'No room left'],
    [{ status: 'uploading', error: 'No room left' }, 'Uploading'],
  ] as const)('%o as "%s" in both layouts', (state, text) => {
    const item = { id: 1, name: 'a.pdf', ...state };

    const { rerender } = render(<UploadList items={[item]} />);

    expect(screen.getByText(text)).toBeInTheDocument();

    rerender(<UploadList items={[item]} layout="grid" />);

    expect(screen.getByText(text)).toBeInTheDocument();
  });

  test('texts and numbers follow the locale', () => {
    render(
      <LocaleProvider locale="nb-NO">
        <Files
          initial={[
            {
              id: 1,
              name: 'a.pdf',
              size: 1.5 * 1024 * 1024,
              status: 'uploading',
              progress: 0.45,
            },
            { id: 2, name: 'b.pdf', status: 'failed' },
            {
              id: 3,
              name: 'c.pdf',
              size: 1.5 * 1024 * 1024,
              status: 'done',
            },
          ]}
        />
      </LocaleProvider>,
    );

    expect(screen.getByRole('group', { name: 'Filer' })).toBeInTheDocument();
    expect(screen.getByText(/^Laster opp, 45\s%$/)).toBeInTheDocument();
    expect(screen.getByText(/^1,5\sMB · Lastet opp$/)).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Prøv igjen, b.pdf' }),
    ).toHaveTextContent('Prøv igjen');
    expect(
      screen.getByRole('button', { name: 'Fjern a.pdf' }),
    ).toBeInTheDocument();
  });

  test('takes the props of a div', () => {
    const ref = createRef<HTMLDivElement>();
    const onFocus = vi.fn();
    const onBlur = vi.fn();

    render(
      <>
        <h2 id="title">Receipts</h2>
        <Files
          ref={ref}
          aria-labelledby="title"
          className="mine"
          style={{ margin: 4 }}
          onFocus={onFocus}
          onBlur={onBlur}
        />
      </>,
    );

    const group = screen.getByRole('group', { name: 'Receipts' });

    expect(ref.current).toBe(group);
    expect(group).toHaveClass('mine');
    expect(group).toHaveStyle({ margin: '4px' });

    act(() => remove('a.pdf').focus());
    act(() => remove('a.pdf').blur());

    expect(onFocus).toHaveBeenCalledTimes(1);
    expect(onBlur).toHaveBeenCalledTimes(1);
  });
});

describe('pictures', () => {
  test('makes a URL for a chosen image, and frees it', () => {
    const first = photo();
    const second = photo();
    const list = (file: File) => (
      <UploadList layout="grid" items={[{ id: 1, name: 'a.png', file }]} />
    );

    const { rerender, unmount } = render(list(first));

    expect(screen.getByRole('img', { name: 'a.png' })).toHaveAttribute(
      'src',
      'blob:1',
    );

    rerender(list(first));

    expect(URL.createObjectURL).toHaveBeenCalledTimes(1);

    rerender(list(second));

    expect(screen.getByRole('img')).toHaveAttribute('src', 'blob:2');
    expect(URL.revokeObjectURL).toHaveBeenCalledExactlyOnceWith('blob:1');

    unmount();

    expect(URL.revokeObjectURL).toHaveBeenLastCalledWith('blob:2');
  });

  test('shows a URL that is not freed in strict mode', () => {
    render(
      <StrictMode>
        <UploadList
          layout="grid"
          items={[{ id: 1, name: 'a.png', file: photo() }]}
        />
      </StrictMode>,
    );

    const src = screen.getByRole('img').getAttribute('src');

    expect(src).toMatch(/^blob:/);
    expect(URL.revokeObjectURL).not.toHaveBeenCalledWith(src);
  });

  test('uses src before the file, and makes no URL then', () => {
    render(
      <UploadList
        layout="grid"
        items={[{ id: 1, name: 'a.png', src: '/a.png', file: photo() }]}
      />,
    );

    expect(screen.getByRole('img')).toHaveAttribute('src', '/a.png');
    expect(URL.createObjectURL).not.toHaveBeenCalled();
  });

  test('is only decoration in a list, where the name is next to it', () => {
    const { container } = render(
      <UploadList items={[{ id: 1, name: 'a.png', src: '/a.png' }]} />,
    );

    expect(container.querySelector('img')).toHaveAttribute('alt', '');
    expect(screen.getAllByText('a.png')).toHaveLength(1);
  });

  test('shows the name when the image fails, and tries a new URL', () => {
    const list = (src: string) => (
      <UploadList layout="grid" items={[{ id: 1, name: 'a.heic', src }]} />
    );

    const { rerender } = render(list('/a.heic'));
    fireEvent.error(screen.getByRole('img'));

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('a.heic')).toBeInTheDocument();

    rerender(list('/a.jpg'));

    expect(screen.getByRole('img')).toHaveAttribute('src', '/a.jpg');
  });

  test('shows the name when the image failed before React was ready', () => {
    vi.spyOn(HTMLImageElement.prototype, 'complete', 'get').mockReturnValue(
      true,
    );

    render(
      <UploadList
        layout="grid"
        items={[{ id: 1, name: 'a.png', src: '/a.png' }]}
      />,
    );

    expect(screen.queryByRole('img')).not.toBeInTheDocument();
    expect(screen.getByText('a.png')).toBeInTheDocument();
  });
});

describe('buttons', () => {
  test('give the item of the app', async () => {
    const user = userEvent.setup();
    const onRemove = vi.fn();
    const onRetry = vi.fn();
    const item = { id: 1, name: 'a.pdf', status: 'failed', key: 7 } as const;

    render(<UploadList items={[item]} onRemove={onRemove} onRetry={onRetry} />);
    await user.click(remove('a.pdf'));
    await user.click(screen.getByRole('button', { name: 'Try again, a.pdf' }));

    expect(onRemove).toHaveBeenCalledExactlyOnceWith(item);
    expect(onRetry).toHaveBeenCalledExactlyOnceWith(item);
  });

  test('do not send the form around the list', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();
    render(
      <form onSubmit={onSubmit}>
        <Files initial={[{ id: 1, name: 'a.pdf', status: 'failed' }]} />
      </form>,
    );

    await user.click(screen.getByRole('button', { name: 'Try again, a.pdf' }));
    await user.click(remove('a.pdf'));

    expect(onSubmit).not.toHaveBeenCalled();
  });

  test('"Try again" is only for files that failed', () => {
    render(
      <Files
        initial={[
          { id: 1, name: 'a.pdf', status: 'uploading' },
          { id: 2, name: 'b.pdf', status: 'done' },
          { id: 3, name: 'c.pdf' },
        ]}
      />,
    );

    expect(
      screen.queryByRole('button', { name: /Try again/ }),
    ).not.toBeInTheDocument();
  });
});

describe.each(['list', 'grid'] as const)('focus in a %s', (layout) => {
  test('goes to the file that took the place, and last to the list', async () => {
    const user = userEvent.setup();
    render(
      <>
        <Files layout={layout} />
        <button type="button">After</button>
      </>,
    );

    await user.click(remove('b.pdf'));

    expect(remove('c.pdf')).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(remove('a.pdf')).toHaveFocus();

    await user.keyboard('{Enter}');

    expect(screen.getByRole('group', { name: 'Files' })).toHaveFocus();
    expect(screen.queryByRole('list')).not.toBeInTheDocument();

    await user.tab();

    expect(screen.getByRole('button', { name: 'After' })).toHaveFocus();
  });

  test('stays on the file after "Try again"', async () => {
    const user = userEvent.setup();
    render(
      <Files
        layout={layout}
        initial={[items[0], { ...items[1], status: 'failed' }, items[2]]}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Try again, b.pdf' }));

    expect(remove('b.pdf')).toHaveFocus();
  });
});

describe('focus', () => {
  test('keeps focus on the file field chosen by the parent layout effect', async () => {
    const user = userEvent.setup();

    function Form() {
      const [files, setFiles] = useState([items[0]]);
      const input = useRef<HTMLInputElement>(null);

      useLayoutEffect(() => {
        if (!files.length) {
          input.current?.focus();
        }
      }, [files]);

      return (
        <>
          <input ref={input} aria-label="File" type="file" />
          <UploadList items={files} onRemove={() => setFiles([])} />
        </>
      );
    }

    render(<Form />);
    const group = screen.getByRole('group', { name: 'Files' });

    await user.click(remove('a.pdf'));

    expect(screen.getByLabelText('File')).toHaveFocus();
    expect(group).not.toHaveAttribute('tabindex');
  });

  test('clears the temporary tab index if the group cannot take focus', async () => {
    const user = userEvent.setup();
    render(<Files initial={[items[0]]} />);
    const group = screen.getByRole('group', { name: 'Files' });
    vi.spyOn(group, 'focus').mockImplementation(() => {});

    await user.click(remove('a.pdf'));

    expect(group).not.toHaveAttribute('tabindex');
  });

  test('drops the temporary tab stop when the app redirects focus immediately', () => {
    const list = (files: UploadItem[]) => (
      <>
        <input aria-label="File" type="file" />
        <UploadList
          items={files}
          onRemove={vi.fn()}
          onFocus={(event) => {
            if (event.currentTarget === event.target) {
              screen.getByLabelText('File').focus();
            }
          }}
        />
      </>
    );
    const { rerender } = render(list(items));

    act(() => remove('a.pdf').focus());
    rerender(list([]));

    expect(screen.getByLabelText('File')).toHaveFocus();

    rerender(list(items));

    expect(screen.getByLabelText('File')).toHaveFocus();
    expect(screen.getByRole('group', { name: 'Files' })).not.toHaveAttribute(
      'tabindex',
    );
  });

  test.each([0, -1])(
    'keeps a tabIndex of %s added while the group has focus',
    async (tabIndex) => {
      const user = userEvent.setup();
      const list = (files: UploadItem[], index?: number) => (
        <UploadList items={files} onRemove={vi.fn()} tabIndex={index} />
      );

      const { rerender } = render(list(items));
      const group = screen.getByRole('group', { name: 'Files' });

      act(() => remove('a.pdf').focus());
      rerender(list([]));

      expect(group).toHaveFocus();

      rerender(list(items, tabIndex));
      await user.tab();

      expect(group).not.toHaveFocus();
      expect(group).toHaveAttribute('tabindex', String(tabIndex));
    },
  );

  test('goes to the list after "Try again" without remove buttons', async () => {
    const user = userEvent.setup();
    render(
      <Files
        initial={[{ ...items[0], status: 'failed' }]}
        onRemove={undefined}
      />,
    );

    await user.click(screen.getByRole('button', { name: 'Try again, a.pdf' }));

    expect(screen.getByRole('group', { name: 'Files' })).toHaveFocus();
  });

  test('can only be on the list itself after the last file is removed', async () => {
    const user = userEvent.setup();
    render(<Files initial={[items[0]]} />);
    const group = screen.getByRole('group', { name: 'Files' });

    expect(group).not.toHaveAttribute('tabindex');

    await user.click(remove('a.pdf'));

    expect(group).toHaveFocus();

    act(() => group.blur());

    expect(group).not.toHaveAttribute('tabindex');
  });

  test('keeps the tabIndex of the app', async () => {
    const user = userEvent.setup();
    render(<Files initial={[items[0]]} tabIndex={0} />);

    await user.click(remove('a.pdf'));
    const group = screen.getByRole('group', { name: 'Files' });

    expect(group).toHaveFocus();

    act(() => group.blur());

    expect(group).toHaveAttribute('tabindex', '0');
  });

  test('uses the place the file has when it goes away', () => {
    const onRemove = vi.fn();
    const list = (names: string[]) => (
      <UploadList
        items={names.map((name) => ({ id: name, name }))}
        onRemove={onRemove}
      />
    );

    const { rerender } = render(list(['a', 'b', 'c', 'd']));
    act(() => remove('c').focus());
    rerender(list(['c', 'd', 'e', 'f']));

    expect(remove('c')).toHaveFocus();

    rerender(list(['d', 'e', 'f']));

    expect(remove('d')).toHaveFocus();
  });

  test('is not taken from another place on the page', () => {
    const list = (start: UploadItem[]) => (
      <>
        <UploadList items={start} onRemove={() => {}} />
        <input aria-label="Other" />
      </>
    );

    const { rerender } = render(list(items));
    act(() => remove('a.pdf').focus());
    act(() => screen.getByLabelText('Other').focus());
    rerender(list(items.slice(1)));

    expect(screen.getByLabelText('Other')).toHaveFocus();

    act(() => screen.getByLabelText('Other').blur());
    rerender(list(items.slice(2)));

    expect(document.body).toHaveFocus();
  });

  test('is kept when the file goes away while the window is not active', () => {
    const list = (start: UploadItem[]) => (
      <UploadList items={start} onRemove={() => {}} />
    );

    const { rerender } = render(list(items));
    act(() => remove('a.pdf').focus());
    // The element is still the active one when the window loses focus.
    fireEvent.blur(remove('a.pdf'));
    rerender(list(items.slice(1)));

    expect(remove('b.pdf')).toHaveFocus();
  });
});

describe('news for screen readers', () => {
  const uploading: UploadItem[] = items.map((item) => ({
    ...item,
    status: 'uploading',
  }));

  test('tells when files are done or fail, one line for each', () => {
    const { container, rerender } = render(<UploadList items={uploading} />);

    expect(news(container)).toBeEmptyDOMElement();

    rerender(
      <UploadList
        items={[{ ...uploading[0], status: 'done' }, ...uploading.slice(1)]}
      />,
    );
    const first = within(news(container) as HTMLElement).getByText(
      'a.pdf: Uploaded',
    );
    rerender(
      <UploadList
        items={[
          { ...uploading[0], status: 'done' },
          { ...uploading[1], status: 'failed', error: 'No room left' },
          { ...uploading[2], status: 'done' },
        ]}
      />,
    );

    // The old line is the same element, so it is not read again.
    expect(news(container).children[0]).toBe(first);
    expect(
      Array.from(news(container).children, (line) => line.textContent),
    ).toEqual(['a.pdf: Uploaded', 'b.pdf: No room left', 'c.pdf: Uploaded']);
  });

  test('tells again when a second try fails', async () => {
    const user = userEvent.setup();
    const failed: UploadItem = { ...items[0], status: 'failed' };
    const { container, rerender } = render(<UploadList items={[failed]} />);

    expect(news(container)).toBeEmptyDOMElement();

    rerender(<UploadList items={[{ ...failed, status: 'uploading' }]} />);
    rerender(<UploadList items={[failed]} />);
    await user.tab();

    expect(news(container)).toHaveTextContent(
      'a.pdf: Could not upload the file',
    );
  });

  test('says nothing about files that were on the server', () => {
    const { container, rerender } = render(<UploadList items={[]} />);

    rerender(
      <UploadList
        items={[{ ...items[0], status: 'done' }, items[1], uploading[2]]}
      />,
    );

    expect(news(container)).toBeEmptyDOMElement();
  });

  test('tells about a new file that has failed at once', () => {
    const { container, rerender } = render(<UploadList items={[]} />);

    rerender(<UploadList items={[{ ...items[0], status: 'failed' }]} />);

    expect(news(container)).toHaveTextContent('a.pdf: Could not upload');
  });

  test('goes away after a while', () => {
    vi.useFakeTimers();
    const { container, rerender } = render(<UploadList items={uploading} />);

    rerender(
      <UploadList items={uploading.map((x) => ({ ...x, status: 'done' }))} />,
    );

    expect(news(container)).not.toBeEmptyDOMElement();

    act(() => {
      vi.advanceTimersByTime(5000);
    });

    expect(news(container)).toBeEmptyDOMElement();
  });
});
