import { RelativeTime } from '@devmoods/ui';

// Prerendered by `next build`, so the server text is as old as the build.
const builtAt = new Date().toISOString();

export default function Page() {
  return (
    <main>
      <p>
        Built <RelativeTime date={builtAt} />
      </p>
    </main>
  );
}
