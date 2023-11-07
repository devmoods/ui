import { render, screen } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { createRef } from 'react';

import { Modal, useModalState, type ModalProps } from './Modal';

const defaultProps: ModalProps = {};

describe('<Modal />', () => {
  test('default', () => {
    render(<Modal {...defaultProps} />);
  });

  test('with content', () => {
    render(
      <Modal {...defaultProps}>
        <button>Cancel</button>
      </Modal>,
    );

    expect(screen.queryByRole('button')).toBeInTheDocument();
  });

  test('with title', () => {
    render(
      <Modal {...defaultProps} title="Modal Title">
        <button>Cancel</button>
      </Modal>,
    );

    expect(screen.queryByText('Modal Title')).toBeInTheDocument();
  });

  test('with useModalState', async () => {
    const ref = createRef<HTMLButtonElement>();

    const App = () => {
      const [toggle, modalProps] = useModalState();
      return (
        <>
          <button onClick={toggle}>Open Modal</button>
          <Modal {...modalProps} initialFocusRef={ref}>
            <button ref={ref} onClick={toggle}>
              Cancel
            </button>
          </Modal>
        </>
      );
    };

    render(<App />);

    const openButton = screen.getByText('Open Modal');

    await userEvent.click(openButton);

    const cancelButton = screen.getByText('Cancel');
    expect(cancelButton).toHaveFocus();

    await userEvent.click(cancelButton);

    expect(openButton).toHaveFocus();

    await userEvent.click(openButton);
    await userEvent.click(screen.getByLabelText('Close'));

    expect(openButton).toHaveFocus();
  });

  test('close on [esc]', async () => {
    const onDismiss = vi.fn();

    render(
      <Modal onDismiss={onDismiss}>
        <input />
      </Modal>,
    );

    await userEvent.keyboard('{Escape}');

    expect(onDismiss).toHaveBeenCalledTimes(1);
  });
});
