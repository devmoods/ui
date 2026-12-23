'use client';
import { FileInput, Stack } from '@devmoods/ui';
import { useState } from 'react';

export default function Page() {
  const [photos, setPhotos] = useState<string[]>([]);
  const [sent, setSent] = useState('');

  return (
    <Stack
      as="form"
      padding="m"
      spacing="m"
      onSubmit={(e) => {
        e.preventDefault();
        const files = new FormData(e.currentTarget).getAll('photos') as File[];
        setSent(files.map((file) => file.name).join(', '));
      }}
    >
      <FileInput
        label="Photos"
        name="photos"
        accept="image/*"
        multiple
        maxSize={1024}
        maxFiles={2}
        onChange={(files) =>
          setPhotos(Array.from(files).map((file) => file.name))
        }
      >
        Add photos
      </FileInput>
      <p data-testid="chosen">{photos.join(', ')}</p>
      <p data-testid="sent">{sent}</p>
      <button type="submit">Send</button>
      <button type="reset">Reset</button>

      <div style={{ display: 'flex', width: 320 }} data-testid="row">
        <FileInput style={{ flex: 1 }}>Other</FileInput>
        <button type="button">Next to it</button>
      </div>

      <p data-testid="paragraph">
        Attach <FileInput accept="image/*">In a paragraph</FileInput>
      </p>

      <div style={{ display: 'flex', flexDirection: 'column', height: 300 }}>
        <FileInput accept="image/*" style={{ flex: 1 }}>
          Tall area
        </FileInput>
      </div>
    </Stack>
  );
}
