import React from 'react';
import { Modal } from './Modal';
import { action } from '@storybook/addon-actions';
import { Button } from './Button';
import { Alert } from './Alert';

export default {
  title: 'Modal',
  component: Modal
};

export function Basic() {
  return (
    <>
      <Modal title="Modal Title" onDismiss={action('onDismiss')}>
        This is a modal window powered by <a href="#">@reach/dialog</a>. You can
        have a bunch of content here.
        <ul>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item A</li>
          <li>Item B</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>
          <li>Item C</li>

          <Alert intent="info" title="No need to worry">
            This is for your conveinence.
          </Alert>
        </ul>
        <Button>Send</Button>
      </Modal>
    </>
  );
}
