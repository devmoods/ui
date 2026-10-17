import { CircularProgress } from './CircularProgress';
import { Loader } from './Loader';
import { ViewSource } from './storybook/ViewSource';

export function Basic() {
  return (
    <ViewSource>
      <Loader delay={1500}>
        <CircularProgress />
      </Loader>
    </ViewSource>
  );
}

export function Inline() {
  return (
    <>
      Hello
      <Loader delay={1000} inline>
        <div className="dmk-animate-spin" style={{ backgroundColor: 'yellow' }}>
          World
        </div>
      </Loader>
    </>
  );
}
