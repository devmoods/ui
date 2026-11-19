'use client';

import {
  Button,
  Card,
  DescriptionItem,
  DescriptionList,
  Grid,
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
  ResponsiveSidebarAppSidebarMenuItem,
  Stack,
} from '@devmoods/ui';

// Responsive props. At phone width the server HTML should already have the
// phone layout (#22).
export default function Page() {
  return (
    <ResponsiveSidebarAppLayout
      header={
        <ResponsiveSidebarAppHeader logo={<strong>Acme</strong>}>
          <span>Menu</span>
        </ResponsiveSidebarAppHeader>
      }
      sidebar={
        <>
          <ResponsiveSidebarAppSidebarMenuItem href="/responsive">
            Home
          </ResponsiveSidebarAppSidebarMenuItem>
          {/* Enough items to make the sidebar scroll. */}
          <div>
            {Array.from({ length: 40 }, (_, i) => (
              <ResponsiveSidebarAppSidebarMenuItem key={i} href="/responsive">
                Item {i + 1}
              </ResponsiveSidebarAppSidebarMenuItem>
            ))}
          </div>
        </>
      }
    >
      <Stack id="content" padding="m" spacing="m">
        <Stack id="row" horizontal={[false, true, true]} spacing="s">
          <span>First</span>
          <span>Second</span>
        </Stack>
        <DescriptionList id="details" horizontal={[false, true, true]}>
          <DescriptionItem label="Make">Volvo</DescriptionItem>
        </DescriptionList>
        <Button id="buy" size={['l', 'm', 'm']}>
          Buy
        </Button>
        <Grid minItemWidth={200}>
          {[1, 2, 3].map((i) => (
            <Card key={i} title={`Product ${i}`} />
          ))}
        </Grid>
      </Stack>
    </ResponsiveSidebarAppLayout>
  );
}
