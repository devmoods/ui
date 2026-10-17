import { Stack } from './Layout';
import { Panel } from './Panel';
import { Skeleton, SkeletonText } from './Skeleton';

export function Basic() {
  return (
    <Stack>
      <Skeleton width={150} />
      <Skeleton width={250} />
      <Skeleton width={200} />
    </Stack>
  );
}

export function Variants() {
  return (
    <Stack horizontal alignItems="center">
      <Skeleton variant="circle" />
      <Skeleton variant="rect" width={160} />
      <Skeleton variant="text" width={120} />
      <Skeleton width={120} animate={false} />
    </Stack>
  );
}

export function Text() {
  return <SkeletonText lines={4} style={{ maxWidth: 400 }} />;
}

export function Card() {
  return (
    <Panel style={{ maxWidth: 400 }}>
      <Stack>
        <Stack horizontal alignItems="center">
          <Skeleton variant="circle" />
          <Stack spacing="xs" style={{ flex: 1 }}>
            <Skeleton width="40%" />
            <Skeleton width="25%" />
          </Stack>
        </Stack>
        <Skeleton variant="rect" />
        <SkeletonText />
      </Stack>
    </Panel>
  );
}
