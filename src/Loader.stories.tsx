import * as React from 'react';

import { CircularProgress } from './CircularProgress';
import { Loader } from './Loader';

export default {
  title: 'Loader',
  component: Loader
};

export function Basic() {
  return (
    <Loader delay={1500}>
      <CircularProgress />
    </Loader>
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
