import { useEffect, useLayoutEffect } from 'react';

import { canUseDOM } from './dom';

export const useSafeLayoutEffect = canUseDOM ? useLayoutEffect : useEffect;
