import '@devmoods/ui/global.css';
import '@devmoods/ui/styles.css';
import { type AppProps } from 'next/app';

import { HydrationMarker } from '../components/HydrationMarker';
// The Setup example from llms.txt.
import { Providers } from '../examples/Providers';

export default function App({ Component, pageProps }: AppProps) {
  return (
    <Providers>
      <Component {...pageProps} />
      <HydrationMarker />
    </Providers>
  );
}
