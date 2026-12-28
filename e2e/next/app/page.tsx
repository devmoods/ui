import { Stack } from '@devmoods/ui';

import { pageList } from './pageList';

import manifest from '../examples/manifest.json';

export default function Home() {
  return (
    <Stack as="ul" padding="l" spacing="s">
      {pageList.map((page) => (
        <li key={page}>
          <a href={page}>{page}</a>
        </li>
      ))}
      {manifest.map((example) => (
        <li key={example.path}>
          <a href={example.path}>llms.txt: {example.names.join(', ')}</a>
        </li>
      ))}
    </Stack>
  );
}
