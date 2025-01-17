import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Dialog } from './Dialog';

describe('<Dialog />', () => {
  test('default', async () => {
    render(<Dialog isOpen>Are you sure?</Dialog>);

    const element = screen.getByRole('dialog');
    expect(element).toMatchInlineSnapshot(`
      <div
        class="_dialog_01f0ae _withTitle_01f0ae tx-fade-in"
        data-dialog=""
        data-open="true"
        id=":r0:"
        role="dialog"
        style="--transition-opacity: 1; --dialog-viewport-height: 768px;"
        tabindex="-1"
      >
        <header
          class="_header_01f0ae _withTitle_01f0ae"
        >
          <button
            class="_closeButton_01f0ae"
            data-dialog-dismiss=""
            style="display: none;"
            type="button"
          >
            <svg
              fill="currentColor"
              height="1em"
              stroke="currentColor"
              stroke-width="0"
              viewBox="0 0 512 512"
              width="1em"
              xmlns="http://www.w3.org/2000/svg"
            >
              <path
                d="M278.6 256l68.2-68.2c6.2-6.2 6.2-16.4 0-22.6-6.2-6.2-16.4-6.2-22.6 0L256 233.4l-68.2-68.2c-6.2-6.2-16.4-6.2-22.6 0-3.1 3.1-4.7 7.2-4.7 11.3 0 4.1 1.6 8.2 4.7 11.3l68.2 68.2-68.2 68.2c-3.1 3.1-4.7 7.2-4.7 11.3 0 4.1 1.6 8.2 4.7 11.3 6.2 6.2 16.4 6.2 22.6 0l68.2-68.2 68.2 68.2c6.2 6.2 16.4 6.2 22.6 0 6.2-6.2 6.2-16.4 0-22.6L278.6 256z"
              />
            </svg>
          </button>
        </header>
        <section
          class="_content_01f0ae _withTitle_01f0ae"
        >
          Are you sure?
          <div
            class="_hstack_0151c2 _stack--spacing-s_0151c2"
            style="justify-content: flex-end; align-items: stretch; flex-direction: row-reverse;"
          >
            <button
              class="_root_51c5d9 _text_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
              data-state="initial"
              type="button"
            >
              Cancel
            </button>
            <button
              class="_root_51c5d9 _contained_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
              data-state="initial"
              type="button"
            >
              Confirm
            </button>
          </div>
        </section>
      </div>
    `);
  });

  test.skip('focus cancel by default', async () => {
    const onCancel = vi.fn();
    render(
      <Dialog isOpen onCancel={onCancel}>
        Are you sure?
      </Dialog>,
    );

    await userEvent.keyboard('{enter}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test.skip('tab to focus confirm', async () => {
    const onConfirm = vi.fn();
    render(
      <Dialog isOpen onConfirm={onConfirm}>
        Are you sure?
      </Dialog>,
    );

    await userEvent.keyboard('{tab}');
    await userEvent.keyboard('{enter}');
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });
});
