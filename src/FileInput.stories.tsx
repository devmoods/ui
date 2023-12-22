import * as React from 'react';
import { IoIosImages } from 'react-icons/io/index.js';

import { FileInput } from './FileInput';
import { Image } from './Image';
import { Stack } from './Layout';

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
      <div className="dmk-margin-top-m">{value?.length ?? 0} files</div>

      <Stack>
        {Array.from(value || []).map((x, i) => (
          <Stack key={i} horizontal alignItems="center">
            <span>{x.name}</span>
            <div style={{ width: 100, marginLeft: 'auto' }}>
              <Image src={URL.createObjectURL(x)} />
            </div>
          </Stack>
        ))}
      </Stack>
    </form>
  );
}
