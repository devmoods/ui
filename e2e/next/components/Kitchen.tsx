'use client';

import {
  Accordion,
  AccordionRow,
  Avatar,
  Badge,
  Button,
  Calendar,
  Checkbox,
  CheckboxGroup,
  CircularProgress,
  ClientOnly,
  Combobox,
  Counter,
  DatePicker,
  DateRangeCalendar,
  Divider,
  ErrorBoundary,
  FieldSet,
  FileInput,
  HamburgerButton,
  ImageLightbox,
  Input,
  Legend,
  Logo,
  Money,
  NotificationBadge,
  NumberInput,
  PaginationControls,
  ProgressBar,
  Rating,
  ResponsiveMobileAppContentView,
  ResponsiveMobileAppHeader,
  ResponsiveMobileAppLayout,
  SearchInput,
  ShareButton,
  Skeleton,
  Slider,
  Spacer,
  Stack,
  Table,
  TableContainer,
  TableFilterPanel,
  ThemeScope,
  TimePicker,
  Tooltip,
  VisuallyHidden,
  createTheme,
  useCheckboxGroupState,
  useDarkMode,
  useLocale,
  useMedia,
  usePaginationControls,
  useRatingState,
  useResponsiveValue,
  useSliderState,
  useStorageState,
} from '@devmoods/ui';
import { useState } from 'react';

const dark = createTheme({
  colors: { primary: '#22d3ee', surface: '#0b1020', base: '#0b1020' },
});

function Hooks() {
  const isWide = useMedia('(min-width: 600px)');
  const columns = useResponsiveValue([1, 2, 3]);
  const [darkMode] = useDarkMode();
  const [count, setCount] = useStorageState('kitchen-count', 0);
  return (
    <p id="hooks">
      wide={String(isWide)} columns={columns} dark={String(darkMode)} count=
      {count}{' '}
      <Button size="s" onClick={() => setCount((c) => c + 1)}>
        +1 stored
      </Button>{' '}
      locale={String(useLocale())}
    </p>
  );
}

export function Kitchen() {
  const group = useCheckboxGroupState(['a']);
  const rating = useRatingState(3);
  const slider = useSliderState(40);
  const [combo, setCombo] = useState('');
  const [search, setSearch] = useState('');
  const [time, setTime] = useState<string | null>('12:30');
  const [date, setDate] = useState<Date | null>(null);
  const [lightbox, setLightbox] = useState(false);
  const [image, setImage] = useState(0);
  const pagination = usePaginationControls(95);
  return (
    <ResponsiveMobileAppLayout
      header={
        <ResponsiveMobileAppHeader title="Kitchen">
          Kitchen
        </ResponsiveMobileAppHeader>
      }
    >
      <ResponsiveMobileAppContentView>
        <Stack spacing="l" padding="m">
          <Hooks />
          <Accordion>
            <AccordionRow title="One">First</AccordionRow>
            <AccordionRow title="Two">Second</AccordionRow>
          </Accordion>
          <Stack horizontal spacing="s" alignItems="center">
            <Avatar name="Kari Nordmann" />
            <Avatar src="/test.png" name="Image" />
            <NotificationBadge count={3}>
              <Badge>Inbox</Badge>
            </NotificationBadge>
            <Logo />
            <HamburgerButton open={false} aria-label="Menu" />
            <ShareButton title="Share" url="https://example.com" />
            <Money value={-1234.5} />
            <Tooltip title="Tip">
              <Button>With tooltip</Button>
            </Tooltip>
          </Stack>
          <Calendar value={date} onChange={setDate} />
          <DateRangeCalendar />
          <DatePicker label="Date" value={date} onChange={setDate} />
          <TimePicker label="Time" value={time} onChange={setTime} />
          <CheckboxGroup name="g" {...group}>
            <Checkbox value="a">A</Checkbox>
            <Checkbox value="b" disabled>
              B
            </Checkbox>
          </CheckboxGroup>
          <Combobox
            value={combo}
            onChange={setCombo}
            suggestions={['Apple', 'Banana']}
          />
          <SearchInput
            label="Search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <Counter aria-label="Count" defaultValue={2} />
          <NumberInput label="Number" defaultValue="1,5" />
          <Rating {...rating} />
          <Slider label="Volume" {...slider} />
          <FileInput label="Files" />
          <FieldSet>
            <Legend>
              Extra <VisuallyHidden>details</VisuallyHidden>
            </Legend>
            <TableFilterPanel filterCount={1}>
              <span>Filter body</span>
            </TableFilterPanel>
          </FieldSet>
          <ProgressBar value={0.4} aria-label="Progress" />
          <CircularProgress value={40} aria-label="Ring" />
          <Skeleton variant="rect" />
          <Divider horizontal title="Divider" />
          <Spacer height="l" />
          <ClientOnly fallback={<span>server fallback</span>}>
            <span>client only</span>
          </ClientOnly>
          <ErrorBoundary fallback="error fallback">
            <span>no error</span>
          </ErrorBoundary>
          <ThemeScope theme={dark}>
            <Stack padding="m">
              <Button>In dark scope</Button>
            </Stack>
          </ThemeScope>
          <Button onClick={() => setLightbox(true)}>Open lightbox</Button>
          <ImageLightbox
            open={lightbox}
            images={['/test.png', '/test.png']}
            currentImage={image}
            onImageChange={setImage}
            onClose={() => setLightbox(false)}
          />
          <TableContainer>
            <Table
              items={[{ a: 1, b: 2 }]}
              renderHeaderRow={() => (
                <tr>
                  <th>A</th>
                  <th>B</th>
                </tr>
              )}
              renderRow={(row: { a: number; b: number }) => (
                <tr key={row.a}>
                  <td>{row.a}</td>
                  <td>{row.b}</td>
                </tr>
              )}
            />
          </TableContainer>
          <PaginationControls {...pagination.props} />
          <Input label="Plain notes" multiline rows={2} />
          <Input
            label="Full notes"
            multiline
            rows={4}
            autoGrow
            autoGrowMaxHeight="none"
          />
          {/* Exercise the sizing fallback at the bottom of a long page. */}
          <style>{'#reply { field-sizing: fixed }'}</style>
          <Input
            id="reply"
            label="Reply"
            multiline
            rows={1}
            autoGrow
            autoGrowMaxHeight="8rem"
            defaultValue={'Hello\nthere'}
          />
        </Stack>
      </ResponsiveMobileAppContentView>
    </ResponsiveMobileAppLayout>
  );
}
