'use client';
import { FileInput, Stack, UploadList, type UploadItem } from '@devmoods/ui';
import { useLayoutEffect, useRef, useState } from 'react';

const saved: UploadItem[] = [
  { id: 'saved', name: 'saved.png', src: '/test.png' },
  { id: 'missing', name: 'missing.png', src: '/missing.png', status: 'failed' },
];

export default function Page() {
  const [files, setFiles] = useState<UploadItem[]>([]);
  const [photos, setPhotos] = useState(saved);
  const lastId = useRef(0);
  const input = useRef<HTMLInputElement>(null);
  const [returnFocus, setReturnFocus] = useState(false);

  useLayoutEffect(() => {
    if (returnFocus && !files.length) {
      input.current?.focus();
    }
  }, [files, returnFocus]);

  const add = (chosen: FileList) => {
    const added = Array.from(chosen, (file) => ({
      id: ++lastId.current,
      name: file.name,
      file,
    }));
    setFiles((old) => [...old, ...added]);
  };

  return (
    <Stack padding="m" spacing="m">
      <Stack spacing="m" data-testid="stack">
        <FileInput ref={input} label="Files" multiple onChange={add}>
          Add files
        </FileInput>
        <UploadList
          aria-label="Chosen files"
          items={files}
          onRemove={({ id }) =>
            setFiles((old) => old.filter((file) => file.id !== id))
          }
        />
        <button type="button">After the files</button>
      </Stack>

      <label>
        <input
          type="checkbox"
          checked={returnFocus}
          onChange={(event) => setReturnFocus(event.target.checked)}
        />
        Return focus to the file field
      </label>

      <div style={{ width: 240 }}>
        <UploadList
          aria-label="Photos"
          layout="grid"
          items={photos}
          onRemove={({ id }) =>
            setPhotos((old) => old.filter((photo) => photo.id !== id))
          }
          onRetry={({ id }) =>
            setPhotos((old) =>
              old.map((photo) =>
                photo.id === id ? { ...photo, status: 'uploading' } : photo,
              ),
            )
          }
        />
      </div>
    </Stack>
  );
}
