import styles from './FileInput.stories.module.scss';

import { useEffect, useState, type FormEvent } from 'react';
import {
  HiOutlineCloudArrowUp,
  HiOutlineDocumentText,
  HiOutlinePhoto,
  HiOutlineXMark,
} from 'react-icons/hi2';

import { Avatar } from './Avatar';
import { Button } from './Button';
import { Card } from './Card';
import { FileInput } from './FileInput';
import { TextErrorMessage } from './Form';
import { Input } from './Input';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';
import { Select } from './Select';
import {
  Intro,
  Playground as PlaygroundLayout,
  jsx,
} from './storybook/Playground';
import { Switch } from './Switch';

export const category = 'forms';

function formatSize(bytes: number) {
  if (bytes < 1024 * 1024) {
    return `${Math.max(1, Math.round(bytes / 1024))} kB`;
  }
  return `${(bytes / 1024 / 1024).toFixed(1).replace('.', ',')} MB`;
}

/** An object URL for a file, freed again when the file changes. */
function useObjectUrl(file: File | undefined) {
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file) {
      setUrl(undefined);
      return;
    }
    const objectUrl = URL.createObjectURL(file);
    setUrl(objectUrl);
    return () => URL.revokeObjectURL(objectUrl);
  }, [file]);
  return url;
}

export function Playground() {
  const [multiple, setMultiple] = useState(true);
  const [imagesOnly, setImagesOnly] = useState(false);
  const [disabled, setDisabled] = useState(false);
  const [files, setFiles] = useState<File[]>([]);

  const code = jsx(
    'FileInput',
    [
      multiple && 'multiple',
      imagesOnly && 'accept="image/*"',
      disabled && 'disabled',
      'onChange={(files) => setFiles(Array.from(files))}',
    ],
    '<strong>Choose files</strong> or drop them here',
  );

  return (
    <>
      <Intro>
        FileInput is a drop area for files. The user can tap it to open the file
        dialog, or drag files onto it. <code>onChange</code> gets the files. It
        follows <code>accept</code> and <code>multiple</code> for dropped files
        too.
      </Intro>
      <PlaygroundLayout
        code={code}
        controls={
          <>
            <Switch
              checked={multiple}
              onChange={(e) => setMultiple(e.currentTarget.checked)}
            >
              Multiple
            </Switch>
            <Switch
              checked={imagesOnly}
              onChange={(e) => setImagesOnly(e.currentTarget.checked)}
            >
              Images only
            </Switch>
            <Switch
              checked={disabled}
              onChange={(e) => setDisabled(e.currentTarget.checked)}
            >
              Disabled
            </Switch>
          </>
        }
      >
        <Stack spacing="m">
          <FileInput
            className={styles.focusable}
            multiple={multiple}
            accept={imagesOnly ? 'image/*' : undefined}
            disabled={disabled}
            onChange={(list) => setFiles(Array.from(list))}
          >
            <span className={styles.drop}>
              <HiOutlineCloudArrowUp className={styles.dropIcon} aria-hidden />
              <span>
                <span className={styles.dropTitle}>
                  Choose {multiple ? 'files' : 'a file'}
                </span>{' '}
                or drop {multiple ? 'them' : 'it'} here
              </span>
            </span>
          </FileInput>
          <span className={styles.small} aria-live="polite">
            {files.length === 0
              ? 'No files chosen'
              : files.map((file) => file.name).join(', ')}
          </span>
        </Stack>
      </PlaygroundLayout>
    </>
  );
}

/**
 * A profile photo with a preview. The preview uses an object URL, which is
 * freed again when the photo changes.
 */
export function ProfilePhoto() {
  const [photo, setPhoto] = useState<File>();
  const url = useObjectUrl(photo);

  return (
    <Card className={styles.narrow} title="Profile photo">
      <Stack spacing="m" marginTop="s">
        <div className={styles.profile}>
          <Avatar name="Sigrid Haugen" src={url} size={72} aria-hidden />
          <div>
            <div>Sigrid Haugen</div>
            <div className={styles.small}>
              {photo ? photo.name : 'No photo yet'}
            </div>
          </div>
        </div>
        <FileInput
          className={styles.focusable}
          accept="image/*"
          onChange={(files) => setPhoto(files[0])}
        >
          <span className={styles.drop}>
            <HiOutlinePhoto className={styles.dropIcon} aria-hidden />
            <span className={styles.dropTitle}>
              {photo ? 'Choose another photo' : 'Choose a photo'}
            </span>
            <span className={styles.small}>JPG, PNG or HEIC</span>
          </span>
        </FileInput>
      </Stack>
    </Card>
  );
}

/**
 * A receipt in an expense form. After a file is chosen, it shows as a row
 * with a remove button. The button's name says which file it removes.
 */
export function ExpenseReceipt() {
  const [receipt, setReceipt] = useState<File>();
  const [error, setError] = useState<string>();

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setError(receipt ? undefined : 'Add a receipt for the expense');
  };

  return (
    <Card className={styles.narrow} title="New expense">
      <form onSubmit={onSubmit}>
        <Stack spacing="m" marginTop="s">
          <Input
            label="What did you buy?"
            defaultValue="Train ticket to Bodø"
          />
          <Stack horizontal>
            <Input
              label="Amount"
              inputMode="decimal"
              startAdornment="kr"
              defaultValue="1 249"
            />
            <Select label="Category" defaultValue="travel">
              <option value="travel">Travel</option>
              <option value="food">Food</option>
              <option value="office">Office</option>
            </Select>
          </Stack>
          {receipt ? (
            <ListGroup>
              <ListGroupItem
                start={<HiOutlineDocumentText size={24} aria-hidden />}
                title={receipt.name}
                description={formatSize(receipt.size)}
                end={
                  <Button
                    variant="text"
                    className={styles.iconButton}
                    aria-label={`Remove ${receipt.name}`}
                    onClick={() => setReceipt(undefined)}
                  >
                    <HiOutlineXMark aria-hidden />
                  </Button>
                }
              />
            </ListGroup>
          ) : (
            <Stack spacing="xs">
              <FileInput
                className={styles.focusable}
                accept=".pdf,image/*"
                onChange={(files) => {
                  setReceipt(files[0]);
                  setError(undefined);
                }}
              >
                <span className={styles.drop}>
                  <HiOutlineDocumentText
                    className={styles.dropIcon}
                    aria-hidden
                  />
                  <span className={styles.dropTitle}>Add receipt</span>
                  <span className={styles.small}>PDF or photo</span>
                </span>
              </FileInput>
              {error && (
                <TextErrorMessage role="alert">{error}</TextErrorMessage>
              )}
            </Stack>
          )}
          <Button type="submit" size="m">
            Send for approval
          </Button>
        </Stack>
      </form>
    </Card>
  );
}

function Thumbnail({ file, onRemove }: { file: File; onRemove: () => void }) {
  const url = useObjectUrl(file);
  return (
    <li className={styles.thumb}>
      {url && <img src={url} alt={file.name} />}
      <Button
        className={`${styles.remove} ${styles.iconButton}`}
        aria-label={`Remove ${file.name}`}
        onClick={onRemove}
      >
        <HiOutlineXMark aria-hidden />
      </Button>
    </li>
  );
}

/**
 * Photos for an ad. `multiple` lets the user pick many at once. New photos
 * are added to the ones already chosen, up to 8.
 */
export function AdPhotos() {
  const max = 8;
  const [photos, setPhotos] = useState<File[]>([]);

  return (
    <Card
      className={styles.narrow}
      title="Photos"
      description="Ads with photos sell faster. The first photo is the cover."
    >
      <Stack spacing="m" marginTop="s">
        {photos.length > 0 && (
          <ul className={styles.thumbs}>
            {photos.map((file, index) => (
              <Thumbnail
                key={`${file.name}-${file.lastModified}-${index}`}
                file={file}
                onRemove={() =>
                  setPhotos((old) => old.filter((_, i) => i !== index))
                }
              />
            ))}
          </ul>
        )}
        <FileInput
          className={styles.focusable}
          accept="image/*"
          multiple
          disabled={photos.length >= max}
          onChange={(files) =>
            setPhotos((old) => [...old, ...Array.from(files)].slice(0, max))
          }
        >
          <span className={styles.drop}>
            <HiOutlinePhoto className={styles.dropIcon} aria-hidden />
            <span className={styles.dropTitle}>Add photos</span>
            <span className={styles.small}>
              {photos.length} of {max} added
            </span>
          </span>
        </FileInput>
      </Stack>
    </Card>
  );
}
