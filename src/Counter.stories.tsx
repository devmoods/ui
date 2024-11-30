import { Counter, useCounterState } from './Counter';

export const category = 'forms';

export function Controlled() {
  const state = useCounterState(4);
  return (
    <>
      <Counter {...state} max={5} />

      <pre className="dmk-margin-top-m">
        value = {state.value} ({typeof state.value})
      </pre>
    </>
  );
}

export function Uncontrolled() {
  return <Counter max={1} defaultValue={1} min={-4} />;
}
