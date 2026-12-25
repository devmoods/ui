import '../../global.scss';
import { createRoot } from 'react-dom/client';

import { Promo } from './Promo';

createRoot(document.getElementById('root')!).render(
  <Promo search={window.location.search} />,
);
