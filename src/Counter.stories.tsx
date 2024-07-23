import { Counter, useCounterState } from './Counter';

export const category = 'forms';

export function Controlled() {
  const state = useCounterState();
  return (
    <>
      <Counter {...state} />

      <pre className="dmk-margin-top-m">
        value = {state.value} ({typeof state.value})
      </pre>
    </>
  );
}

export function Uncontrolled() {
  return <Counter max={2} defaultValue={1} />;
}
