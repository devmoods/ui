import { RelativeTime } from '@devmoods/ui';

// Prerendered by `next build`, so the server text is as old as the build.
const builtAt = new Date().toISOString();

export default function Page() {
  return (
    <main>
      <p>
        Built <RelativeTime id="built" date={builtAt} />
      </p>
      <p>
        {/* A local time, without a time zone. */}
        Meeting <RelativeTime id="local" date="20261130T120000" />
      </p>
    </main>
  );
}
