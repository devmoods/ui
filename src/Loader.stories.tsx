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

export function Skeleton() {
  return (
    <div className="dmk-animate-pulse">
      <div
        style={{
          width: 150,
          height: 16,
          background: 'var(--colors-gray-10)',
          borderRadius: 'var(--border-radius-s)',
        }}
      />
      <div
        className="dmk-margin-top-m"
        style={{
          width: 250,
          height: 16,
          background: 'var(--colors-gray-10)',
          borderRadius: 'var(--border-radius-s)',
        }}
      />
      <div
        className="dmk-margin-top-s"
        style={{
          width: 200,
          height: 16,
          background: 'var(--colors-gray-10)',
          borderRadius: 'var(--border-radius-s)',
        }}
      />
    </div>
  );
}
