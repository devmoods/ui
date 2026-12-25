import { type ComponentType } from 'react';

import { guideList } from './list';

type Slug = (typeof guideList)[number]['slug'];

const pages: Record<Slug, () => Promise<{ Content: ComponentType }>> = {
  'getting-started': () => import('./GettingStarted'),
  layouts: () => import('./Layouts'),
  theming: () => import('./Theming'),
  forms: () => import('./Forms'),
  overlays: () => import('./Overlays'),
  'loading-data': () => import('./LoadingData'),
  language: () => import('./Language'),
};

export const guides = guideList.map((guide) => ({
  ...guide,
  load: pages[guide.slug],
}));
