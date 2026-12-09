import { useState } from 'react';

import { Alert, Button, ErrorBoundary, Grid, Panel, Stack, Stat } from '.';

function SalesChart(): never {
  throw new Error('Could not read the sales data');
}

/**
 * A dashboard where one widget breaks. The ErrorBoundary around it shows
 * the default message in its place, and the rest of the page keeps working.
 * Put a boundary around each part that can fail on its own.
 */
export function Dashboard() {
  return (
    <Grid minItemWidth={300} style={{ maxWidth: 720 }}>
      <Panel>
        <Stat label="Sales today" value="8 450 kr" />
      </Panel>
      <Panel>
        <Stat label="Orders" value="12" />
      </Panel>
      <Panel style={{ gridColumn: '1 / -1' }}>
        <h2 className="dmk-text-headline">Sales this week</h2>
        <ErrorBoundary>
          <SalesChart />
        </ErrorBoundary>
      </Panel>
    </Grid>
  );
}

function Weather({ fail }: { fail: boolean }) {
  if (fail) {
    throw new Error('The weather service did not answer.');
  }
  return <Stat label="Tromsø now" value="−4 °C" description="Light snow" />;
}

/**
 * Your own `fallback` gets the `error` and a `resetErrorBoundary` function.
 * Here the weather fails at first, and "Try again" renders it again. Use
 * `onReset` to clear what made it fail, like a cached request.
 */
export function TryAgain() {
  const [fail, setFail] = useState(true);

  return (
    <Panel style={{ maxWidth: 400 }}>
      <h2 className="dmk-text-headline dmk-margin-bottom-s">Weather</h2>
      <ErrorBoundary
        onReset={() => setFail(false)}
        // A render function that ErrorBoundary calls, not a component.
        // oxlint-disable-next-line react/no-unstable-nested-components
        fallback={({ error, resetErrorBoundary }) => (
          <Alert intent="warning" title="No weather right now">
            <Stack spacing="s" alignItems="flex-start">
              <span>{error.message}</span>
              <Button variant="outlined" onClick={resetErrorBoundary}>
                Try again
              </Button>
            </Stack>
          </Alert>
        )}
      >
        <Stack spacing="s" alignItems="flex-start">
          <Weather fail={fail} />
          <Button variant="outlined" onClick={() => setFail(true)}>
            Break it again
          </Button>
        </Stack>
      </ErrorBoundary>
    </Panel>
  );
}
