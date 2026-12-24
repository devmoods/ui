import { StrictMode } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';

import { holdTransitions } from './holdTransitions';
import { Root } from './Root';

holdTransitions();

const root = createRoot(document.getElementById('root')!);

// Now, not in a task after this script. The browser may paint as soon as the
// script has run (`blocking="render"` in index.html).
flushSync(() => {
  root.render(
    <StrictMode>
      <Root />
    </StrictMode>,
  );
});
