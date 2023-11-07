import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';

import { Dialog } from './Dialog';

describe('<Dialog />', () => {
  test('default', async () => {
    render(<Dialog isOpen>Are you sure?</Dialog>);

    const element = screen.getByRole('dialog');
    expect(element).toMatchInlineSnapshot(`
      <div
        aria-modal="true"
        class="_overlay_01f0ae"
        data-headlessui-state="open"
        id="headlessui-dialog-:r0:"
        role="dialog"
      >
        <div
          class="_dialog_01f0ae _withTitle_01f0ae tx-fade-in"
          data-headlessui-state="open"
          id="headlessui-dialog-panel-:r1:"
          style="--transition-opacity: 1;"
        >
          <div
            class="_header_01f0ae _withTitle_01f0ae"
          />
          <div
            class="_content_01f0ae _withTitle_01f0ae"
          >
            Are you sure?
            <div
              class="_hstack_0151c2 _stack--spacing-s_0151c2"
              style="justify-content: flex-start; align-items: stretch;"
            >
              <button
                class="_root_51c5d9 _contained_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
                type="button"
              >
                Confirm
              </button>
              <button
                class="_root_51c5d9 _text_51c5d9 _intent-none_51c5d9 _size-m_51c5d9"
                type="button"
              >
                Cancel
              </button>
            </div>
          </div>
        </div>
      </div>
    `);
  });

  test('focus cancel by default', async () => {
    const onCancel = vi.fn();
    render(
      <Dialog isOpen onCancel={onCancel}>
        Are you sure?
      </Dialog>,
    );

    await userEvent.keyboard('{enter}');
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  test('tab to focus confirm', async () => {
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
