import { Stack } from '@devmoods/ui';

import manifest from '../examples/manifest.json';

const pages = [
  '/server',
  '/kitchen',
  '/field-layout',
  '/file-input',
  '/upload-list',
  '/content-layout',
  '/images',
  '/bitmap',
  '/audio-buffer',
  '/chips',
  '/segmented',
  '/slider',
  '/toggle-group',
  '/hotkeys',
  '/error-styles',
  '/header-actions',
  '/header-actions/reversed',
  '/header-actions/link',
  '/header-actions/icon',
  '/header-scroll',
  '/header-scroll/wrapped',
  '/list-actions',
  '/list-actions/layouts',
  '/list-actions/sheet',
  '/list-actions/refresh',
  '/floating',
  '/floating/stack',
  '/floating/fixed',
  '/floating/modal',
  '/floating/actions',
  '/message-input',
  '/message-input/limits',
  '/message-input/thread',
  '/lightbox',
  '/lightbox-delete',
  '/lightbox-zoom',
  '/responsive',
  '/storage',
  '/dates',
  '/dates-samoa',
  '/dates-static',
  '/stream',
  '/legacy',
  '/links',
  '/toast',
  '/loader',
  '/mobile-layout',
  '/mobile-layout/long',
  '/mobile-menu',
  '/mobile-page',
  '/mobile-page/chat',
  '/mobile-page/columns',
  '/mobile-page/floating',
  '/mobile-page/floating-list',
  '/mobile-page/sheet',
  '/mobile-page/stack',
  '/mobile-page/thread',
  '/modal-stack',
  '/navigation-stack',
  '/navigation-stack-focus',
  '/popup-styles',
  '/prompt',
  '/popup-bars',
  '/relative-time-static',
  '/spreadsheet',
  '/spreadsheet/tall',
  '/stack-history',
  '/table-cards',
  '/tables',
  '/times',
  '/form-values',
  '/one-time-code',
  '/date-time',
  '/toast-overlays',
  '/top-layer',
  '/touch-sizes',
  '/travel',
  '/hover-rtl',
  '/in-view',
  '/element-size',
  '/drawer',
  '/picker',
  '/pull-to-refresh',
  '/pull-to-refresh/long',
  '/pull-to-refresh/mobile',
];

export default function Home() {
  return (
    <Stack as="ul" padding="l" spacing="s">
      {pages.map((page) => (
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
