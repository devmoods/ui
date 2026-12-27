import styles from './NativeApp.stories.module.scss';
import styleSource from './storybook/nativeApp/NativeApp.module.scss?raw';

import { useState } from 'react';
import { HiOutlineDevicePhoneMobile } from 'react-icons/hi2';

import { Button } from './Button';
import { Stack } from './Layout';
import { SegmentedControl } from './SegmentedControl';
import { CopyableCode, toAppSource } from './storybook/CopyableCode';
import dataSource from './storybook/nativeApp/data.ts?raw';
import appSource from './storybook/nativeApp/NativeApp.tsx?raw';
import themesSource from './storybook/nativeApp/themes.ts?raw';
import { Intro } from './storybook/Playground';

export const category = 'layout';

const files = {
  'NativeApp.tsx': appSource,
  'themes.ts': themesSource,
  'data.ts': dataSource,
  'NativeApp.module.scss': styleSource,
};

type File = keyof typeof files;

/**
 * An app for the caretaker of a few buildings, made of the parts that make a
 * web app feel native on a phone. Open it on a phone to feel it.
 */
export function JobsApp() {
  const [file, setFile] = useState<File>('NativeApp.tsx');

  return (
    <Stack spacing="l">
      <Intro>
        Swipe a row for its actions, or hold it. Pull the page down. Open a job
        and swipe back from anywhere on the page. The pages are in the URL, so
        reload and Back work. On an iPhone, add the page to the home screen: a
        tab in Safari has a swipe back of its own.
      </Intro>
      <div>
        <Button
          as="a"
          href="/native-app"
          target="_blank"
          startIcon={<HiOutlineDevicePhoneMobile />}
        >
          Open on the whole screen
        </Button>
      </div>
      {/* Its own page: the app has a theme, a URL and a width of its own. A
          sandbox keeps nothing away from a page of the storybook itself. */}
      {/* oxlint-disable-next-line react/iframe-missing-sandbox */}
      <iframe className={styles.phone} src="/native-app" title="Jobs app" />
      <Stack spacing="s">
        <SegmentedControl
          aria-label="File"
          size="s"
          value={file}
          onChange={setFile}
          options={(Object.keys(files) as File[]).map((name) => ({
            value: name,
            label: name,
          }))}
        />
        <CopyableCode
          title={file}
          code={toAppSource(files[file])}
          language={file.endsWith('.scss') ? 'text' : undefined}
        />
      </Stack>
    </Stack>
  );
}
