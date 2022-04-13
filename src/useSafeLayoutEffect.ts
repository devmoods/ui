import * as React from 'react';

import { canUseDOM } from './dom';

export const useSafeLayoutEffect = canUseDOM
  ? React.useLayoutEffect
  : React.useEffect;
