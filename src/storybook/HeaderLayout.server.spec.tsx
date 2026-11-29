// @vitest-environment node
import { renderToString } from 'react-dom/server';

import { WithLayout } from './App';
import { Providers } from './HeaderLayout.testUtils';

test.each(['ResponsiveSidebarAppLayout', 'ResponsiveMobileAppLayout'] as const)(
  'the %s header renders on the server, with both button rows',
  (layout) => {
    expect(typeof window).toBe('undefined');

    const html = renderToString(
      <Providers>
        <WithLayout layout={layout}>Content</WithLayout>
      </Providers>,
    );

    expect(html).toContain('aria-label="Settings"');
    expect(html).toContain('aria-label="Theme"');
    expect(html).toContain('Content');
  },
);
