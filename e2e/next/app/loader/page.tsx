import { Loader } from '@devmoods/ui';

// A Loader with a long delay. The status must be on the page at once, and
// only its content waits for the delay, or screen readers may not read it.
export default function Page() {
  return (
    <Loader delay={5000}>
      <span id="loader-child">Spinner</span>
    </Loader>
  );
}
