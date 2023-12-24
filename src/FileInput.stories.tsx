import * as React from 'react';
import { IoIosImages, IoIosRemove } from 'react-icons/io/index.js';

import { Button } from './Button';
import { FileInput } from './FileInput';
import { Image } from './Image';
import { Stack } from './Layout';
import { ListGroup, ListGroupItem } from './ListGroup';

export const category = 'forms';

export function Basic() {
  const [value, setValue] = React.useState<FileList | null>(null);
  return (
    <form>
      <FileInput
        onChange={(files) => {
          setValue(files);
        }}
        multiple
      >
        <Stack spacing="xs" alignItems="center">
          <IoIosImages size={48} />
          <span>
            <span style={{ cursor: 'pointer', fontWeight: 600 }}>
              Upload a file
            </span>{' '}
            or drag and drop
          </span>
        </Stack>
      </FileInput>
      <div className="dmk-margin-top-m dmk-text-callout dmk-text-600">
        {value?.length ?? 0} file(s) selected
      </div>

      {value?.length && (
        <ListGroup className="dmk-margin-top-s">
          {Array.from(value || []).map((x, i) => (
            <ListGroupItem key={i}>
              <Stack horizontal alignItems="center">
                <span>{x.name}</span>
                <div style={{ width: 50, marginLeft: 'auto' }}>
                  <Image src={URL.createObjectURL(x)} />
                </div>
                <Button size="s" intent="danger" variant="outlined">
                  <IoIosRemove />
                </Button>
              </Stack>
            </ListGroupItem>
          ))}
        </ListGroup>
      )}
    </form>
  );
}
