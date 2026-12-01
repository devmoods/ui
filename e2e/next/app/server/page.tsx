// A Server Component (no 'use client') that renders library components
// with plain props, and calls the format functions on the server (#17).
import {
  Alert,
  Badge,
  Button,
  Card,
  DescriptionItem,
  DescriptionList,
  DropdownMenu,
  Footer,
  FooterColumn,
  Grid,
  Hero,
  isDeepEqual,
  LocaleProvider,
  Money,
  nbTexts,
  Panel,
  Rating,
  Stack,
} from '@devmoods/ui';
import { formatCurrency, formatDate, formatNumber } from '@devmoods/ui/format';

import { DeepEqualResult } from '../../components/DeepEqualResult';

export default async function Page() {
  const items = await Promise.resolve([1, 2, 3]);
  return (
    <Stack spacing="l" padding="m">
      <Hero
        title="Server page"
        description="Rendered by a Server Component"
        actions={
          <Button as="a" href="/kitchen">
            Go
          </Button>
        }
      />
      <p id="format">
        {formatCurrency(1234.5)} | {formatDate('2026-10-20')} |{' '}
        {formatNumber(1234.5)}
      </p>
      <Alert intent="info" title="Hello">
        From the server
      </Alert>
      <Grid minItemWidth={200}>
        {items.map((i) => (
          <Card
            key={i}
            title={`Card ${i}`}
            description={formatNumber(i * 1000)}
            actions={<Badge>New</Badge>}
          />
        ))}
      </Grid>
      <Panel title="Panel">
        <DescriptionList>
          <DescriptionItem label="Total">
            <Money value={2500} />
          </DescriptionItem>
        </DescriptionList>
      </Panel>
      <Button id="server-button">Server button</Button>
      <p id="server-texts">{nbTexts.close}</p>
      <DeepEqualResult compare={isDeepEqual} />
      <LocaleProvider locale="nb-NO" texts={nbTexts}>
        <DropdownMenu items={[]} />
        <LocaleProvider
          locale="nb-NO"
          texts={{
            'rating.stars': { one: '{count} fisk', other: '{count} fisker' },
          }}
        >
          <Rating value={1} max={2} />
        </LocaleProvider>
      </LocaleProvider>
      <Footer brand={<strong>Acme</strong>}>
        <FooterColumn title="Help">
          <a href="/">Home</a>
        </FooterColumn>
      </Footer>
    </Stack>
  );
}
