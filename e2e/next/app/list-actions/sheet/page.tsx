'use client';
import {
  Button,
  ListGroup,
  ListGroupItem,
  Modal,
  useModal,
} from '@devmoods/ui';

const PEOPLE = Array.from({ length: 24 }, (_, index) => `Person ${index + 1}`);

/** The rows and the sheet around them both follow a finger. */
export default function Page() {
  const modal = useModal();

  return (
    <div style={{ padding: 16 }}>
      <Button onClick={modal.open}>Show people</Button>
      <Modal
        title="People"
        sheet
        sizes={['medium', 'large']}
        isOpen={modal.isOpen}
        onDismiss={modal.dismiss}
      >
        <ListGroup flush aria-label="People">
          {PEOPLE.map((name) => (
            <ListGroupItem
              key={name}
              title={name}
              actions={[
                { id: 'mute', label: 'Mute', onSelect: () => {} },
                {
                  id: 'remove',
                  label: 'Remove',
                  intent: 'danger',
                  onSelect: () => {},
                },
              ]}
            />
          ))}
        </ListGroup>
      </Modal>
    </div>
  );
}
