'use client';

// Gets a library function from a Server Component (/server). That only
// works when the function is a client reference.
export function DeepEqualResult({
  compare,
}: {
  compare: (a: unknown, b: unknown) => boolean;
}) {
  return (
    <p id="deep-equal">
      {compare({ a: [1] }, { a: [1] }) ? 'equal' : 'different'}
    </p>
  );
}
