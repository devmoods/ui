'use client';

import {
  Button,
  ImageLightbox,
  Modal,
  Popover,
  Stack,
  useConfirm,
  useToast,
} from '@devmoods/ui';
import { useRef, useState } from 'react';

const PHOTOS = [
  { src: '/test.png?photo=1', alt: 'Photo 1' },
  { src: '/test.png?photo=2', alt: 'Photo 2' },
];

// Toasts shown while a popup is open, which makes the rest of the page
// inert. jsdom has no top layer and no inert, so this needs a browser.
export default function Page() {
  const toast = useToast();
  const confirm = useConfirm();
  const [undone, setUndone] = useState('none');
  const [answer, setAnswer] = useState('none');
  const [modalOpen, setModalOpen] = useState(false);
  const [photosOpen, setPhotosOpen] = useState(false);
  const [photoIndex, setPhotoIndex] = useState(0);
  const dialogRef = useRef<HTMLDialogElement>(null);

  const saved = (where: string) =>
    toast({
      title: `Saved in ${where}`,
      description: 'Your changes are saved.',
      duration: Infinity,
      action: { label: 'Undo', onClick: () => setUndone(where) },
    });

  return (
    <Stack spacing="m" padding="m">
      <output aria-label="Undone">{undone}</output>
      <output aria-label="Answer">{answer}</output>

      <Button onClick={() => setModalOpen(true)}>Open modal</Button>
      <Modal
        title="Edit"
        isOpen={modalOpen}
        onDismiss={() => setModalOpen(false)}
      >
        <Button onClick={() => saved('modal')}>Save in modal</Button>
      </Modal>

      <Button onClick={() => dialogRef.current?.showModal()}>
        Open dialog
      </Button>
      <dialog ref={dialogRef} aria-label="Native dialog">
        <Button onClick={() => saved('dialog')}>Save in dialog</Button>
        <Button
          onClick={async () => {
            dialogRef.current?.close();
            const yes = await confirm({ title: 'Delete the draft?' });
            setAnswer(yes ? 'yes' : 'no');
          }}
        >
          Close and delete
        </Button>
      </dialog>

      <Button
        onClick={() => {
          setPhotosOpen(true);
          setTimeout(() => saved('photos'), 300);
        }}
      >
        Show photos
      </Button>
      <ImageLightbox
        images={PHOTOS}
        currentImage={photoIndex}
        onImageChange={setPhotoIndex}
        open={photosOpen}
        onClose={() => setPhotosOpen(false)}
      />

      <Button
        onClick={() => {
          saved('first');
          setTimeout(
            () =>
              toast({
                title: 'Second toast',
                description: 'It came later.',
                duration: Infinity,
              }),
            1000,
          );
        }}
      >
        Save twice
      </Button>

      <Button
        onClick={() =>
          toast({
            title: 'Shared',
            description: (
              <Popover
                content={
                  <Button onClick={() => setUndone('copied')}>Copy link</Button>
                }
              >
                Details
              </Popover>
            ),
            duration: Infinity,
          })
        }
      >
        Share
      </Button>

      <button type="button" popoverTarget="native-popover">
        Open popover
      </button>
      <div id="native-popover" popover="auto" aria-label="Native popover">
        <Button
          onClick={async () => {
            const yes = await confirm({ title: 'Delete the file?' });
            setAnswer(yes ? 'yes' : 'no');
          }}
        >
          Delete in popover
        </Button>
      </div>
    </Stack>
  );
}
