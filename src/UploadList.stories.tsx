import { useEffect, useRef, useState } from 'react';

import { Card } from './Card';
import { FileInput } from './FileInput';
import { Stack } from './Layout';
import {
  Control,
  Intro,
  Playground as PlaygroundLayout,
  Toggles,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';
import { UploadList, type UploadItem } from './UploadList';

export const category = 'forms';

/** A drawn landscape, so the stories need no photos from the network. */
function landscape(sky: string, hill: string) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="240" height="240" viewBox="0 0 240 240"><rect width="240" height="240" fill="${sky}"/><circle cx="170" cy="70" r="26" fill="#fff6d6"/><path d="M0 170 80 90l60 60 40-30 60 60v60H0z" fill="${hill}"/></svg>`;
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}

const lake = landscape('#8ec5e8', '#2f5d50');
const sunset = landscape('#f0a27c', '#5b3a5e');
const winter = landscape('#c9d8e6', '#6b8299');

const examples: UploadItem[] = [
  { id: 1, name: 'lake.jpg', src: lake, size: 2_400_000 },
  {
    id: '1',
    name: 'sunset.jpg',
    src: sunset,
    size: 3_100_000,
    status: 'uploading',
    progress: 0.45,
  },
  {
    id: 'map',
    name: 'Map of the area.pdf',
    size: 480_000,
    status: 'uploading',
  },
  {
    id: 'winter',
    name: 'winter.jpg',
    src: winter,
    size: 1_900_000,
    status: 'failed',
    error: 'The connection was lost',
  },
  {
    id: 'contract',
    name: 'Rental contract, signed.pdf',
    size: 220_000,
    status: 'done',
  },
];

export function Playground() {
  const [layout, setLayout] = useState<'list' | 'grid'>('list');
  const [canRemove, setCanRemove] = useState(true);
  const [canRetry, setCanRetry] = useState(true);
  const [items, setItems] = useState(examples);

  const code = jsx('UploadList', [
    layout === 'grid' && 'layout="grid"',
    'items={items}',
    canRemove && 'onRemove={(item) => remove(item.id)}',
    canRetry && 'onRetry={(item) => upload(item)}',
  ]);

  return (
    <>
      <Intro>
        UploadList shows chosen files and how their upload goes. Your app sends
        the files and keeps the list. Give each file a <code>status</code>, and{' '}
        <code>progress</code> when you know it. A file with no status is not
        sent yet, or was there before.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Control label="layout">
              <Toggles
                name="layout"
                value={layout}
                onChange={setLayout}
                options={[
                  ['list', 'List'],
                  ['grid', 'Grid'],
                ]}
              />
            </Control>
            <Switch
              checked={canRemove}
              onChange={(e) => setCanRemove(e.currentTarget.checked)}
            >
              Can remove
            </Switch>
            <Switch
              checked={canRetry}
              onChange={(e) => setCanRetry(e.currentTarget.checked)}
            >
              Can try again
            </Switch>
          </>
        }
      >
        <UploadList
          layout={layout}
          items={items}
          onRemove={
            canRemove
              ? ({ id }) =>
                  setItems((old) => old.filter((item) => item.id !== id))
              : undefined
          }
          onRetry={
            canRetry
              ? ({ id }) =>
                  setItems((old) =>
                    old.map((item) =>
                      item.id === id ? { ...item, status: 'uploading' } : item,
                    ),
                  )
              : undefined
          }
        />
      </PlaygroundLayout>
    </>
  );
}

/**
 * Keeps the list, and plays an upload. The first try of every third file
 * fails.
 */
function usePretendUpload(saved: UploadItem[] = []) {
  const [items, setItems] = useState(saved);
  const lastId = useRef(0);
  const timers = useRef(new Map<UploadItem['id'], number>());

  useEffect(() => {
    const running = timers.current;
    return () => running.forEach((timer) => window.clearInterval(timer));
  }, []);

  const change = (id: UploadItem['id'], changes: Partial<UploadItem>) =>
    setItems((old) =>
      old.map((item) => (item.id === id ? { ...item, ...changes } : item)),
    );

  const stop = (id: UploadItem['id']) => {
    window.clearInterval(timers.current.get(id));
    timers.current.delete(id);
  };

  const upload = (id: UploadItem['id'], fails = false) => {
    let progress = 0;
    change(id, { status: 'uploading', progress });

    const timer = window.setInterval(() => {
      progress += 0.1;
      if (fails && progress > 0.5) {
        stop(id);
        change(id, { status: 'failed', error: 'The connection was lost' });
      } else if (progress >= 1) {
        stop(id);
        change(id, { status: 'done' });
      } else {
        change(id, { progress });
      }
    }, 300);
    timers.current.set(id, timer);
  };

  const add = (files: FileList) => {
    const added = Array.from(files, (file) => ({
      id: ++lastId.current,
      name: file.name,
      file,
    }));
    setItems((old) => [...old, ...added]);
    added.forEach(({ id }) => upload(id, id % 3 === 0));
  };

  const remove = ({ id }: UploadItem) => {
    stop(id);
    setItems((old) => old.filter((item) => item.id !== id));
  };

  return { items, add, remove, retry: ({ id }: UploadItem) => upload(id) };
}

/**
 * Documents for a case. Choose three files or more to see one fail. The list
 * is under the field, and is there with no files too, so focus has a place to
 * go when the last file is removed. If your app focuses the file field
 * instead, focus stays there. A `tabIndex` set while the list has focus
 * still applies when focus leaves.
 */
export function Documents() {
  const { items, add, remove, retry } = usePretendUpload();

  return (
    <Card style={{ maxWidth: 480 }} title="Documents for your case">
      <Stack spacing="m" marginTop="s">
        <FileInput
          label="Documents"
          hint="PDF or photos, up to 20 MB each"
          accept=".pdf,image/*"
          multiple
          maxSize={20 * 1024 * 1024}
          onChange={add}
        >
          Add documents
        </FileInput>
        <UploadList
          aria-label="Added documents"
          items={items}
          onRemove={remove}
          onRetry={retry}
        />
      </Stack>
    </Card>
  );
}

const savedPhotos: UploadItem[] = [
  { id: 'lake', name: 'lake.jpg', src: lake },
  { id: 'sunset', name: 'sunset.jpg', src: sunset },
];

/**
 * Edit an ad that has photos. The ones on the server have a `src` and no
 * `file`, and the new ones have a `file`. Both are in the same list.
 */
export function EditPhotos() {
  const { items, add, remove, retry } = usePretendUpload(savedPhotos);
  const max = 8;

  return (
    <Card style={{ maxWidth: 480 }} title="Photos of the cabin">
      <Stack spacing="m" marginTop="s">
        <FileInput
          label="Photos"
          hint={`${items.length} of ${max} added`}
          accept="image/*"
          multiple
          maxFiles={max - items.length}
          disabled={items.length >= max}
          onChange={add}
        >
          Add photos
        </FileInput>
        <UploadList
          aria-label="Added photos"
          layout="grid"
          items={items}
          onRemove={remove}
          onRetry={retry}
        />
      </Stack>
    </Card>
  );
}
