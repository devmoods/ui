import { CircularProgress } from './CircularProgress';
import { Stack } from './Layout';
import { Loader } from './Loader';

/** `delay` keeps the loader hidden at first, so a fast load does not flash a spinner. */
export function Basic() {
  return (
    <Loader delay={1500}>
      <CircularProgress />
    </Loader>
  );
}

/** `inline` keeps the loader in the line, for example next to a short status text. */
export function Inline() {
  return (
    <Stack horizontal spacing="s" alignItems="center">
      <span>Checking the address</span>
      <Loader delay={1000} inline>
        <CircularProgress size={20} thickness={3} />
      </Loader>
    </Stack>
  );
}
