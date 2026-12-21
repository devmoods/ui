'use client';
import {
  Alert,
  Button,
  DescriptionList,
  DescriptionItem,
  Footer,
  FooterColumn,
  Hero,
  ProgressBar,
  Sparkline,
  Stack,
  Table,
  ThemeScope,
  createTheme,
} from '@devmoods/ui';

const dense = createTheme({ spacing: { m: '8px', s: '4px' } });
export default function Page() {
  return (
    <Stack spacing="m">
      <Button as="a" href="#buy">
        Buy
      </Button>
      <Footer
        bottom={
          <Button as="a" href="#pay">
            Pay
          </Button>
        }
      >
        <FooterColumn title="Products">
          <Button as="a" href="#order">
            Order
          </Button>
        </FooterColumn>
      </Footer>
      <Footer bottom="Copyright">{false}</Footer>
      <DescriptionList divided alignValues="end">
        <DescriptionItem label="Account">Total</DescriptionItem>
        <DescriptionItem label="Details">
          <DescriptionList>
            <DescriptionItem label="First">Ada</DescriptionItem>
            <DescriptionItem label="Last">Lovelace</DescriptionItem>
          </DescriptionList>
        </DescriptionItem>
      </DescriptionList>
      <ThemeScope theme={dense}>
        <Alert title="Notice" onClose={() => {}}>
          <div>Message</div>
        </Alert>
      </ThemeScope>
      <ProgressBar value={0.5} aria-label="Done" />
      <Sparkline aria-label="Days" data={[1, 2, 3]} variant="bar" />
      <Table
        items={['Normal', 'Selected']}
        renderHeaderRow={() => (
          <tr>
            <th>Name</th>
            <th>Details</th>
          </tr>
        )}
        renderRow={(name) => (
          <tr key={name} data-selected={name === 'Selected' || undefined}>
            <th scope="row">{name}</th>
            <td>
              <table>
                <tbody>
                  <tr>
                    <td>{name} detail</td>
                  </tr>
                </tbody>
              </table>
            </td>
          </tr>
        )}
      />
      <Hero
        title={'X'.repeat(100)}
        description={'Y'.repeat(120)}
        media={<span>Media</span>}
      />
    </Stack>
  );
}
