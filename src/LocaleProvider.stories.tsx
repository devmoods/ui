import { useState } from 'react';

import { Button } from './Button';
import { DatePicker } from './DatePicker';
import { Dialog } from './Dialog';
import { Input, useInputState } from './Input';
import { Stack } from './Layout';
import { LocaleProvider } from './LocaleProvider';
import { useModal } from './Modal';
import { Rating, useRatingState } from './Rating';
import { SearchInput } from './SearchInput';
import { ShareButton } from './ShareButton';
import { Control, Intro, Playground, Toggles } from './storybook/Playground';
import {
  PaginationControls,
  PaginationControlsRowLimitSelect,
  Table,
  TableContainer,
  TableFilterPanel,
  usePaginationControls,
} from './Table';
import { enTexts, nbTexts, type PluralText } from './texts';
import { TimePicker } from './TimePicker';

export const category = 'layout';

const languages = {
  en: { locale: 'en-GB', texts: enTexts, name: 'enTexts' },
  nb: { locale: 'nb-NO', texts: nbTexts, name: 'nbTexts' },
};

function Example() {
  const pagination = usePaginationControls(50);
  const dialog = useModal();
  const search = useInputState('fish');
  const rating = useRatingState(3);
  const [date, setDate] = useState<Date | null>(new Date(2026, 9, 20));
  const [time, setTime] = useState<string | null>('14:30');

  return (
    <Stack spacing="m">
      <Stack horizontal spacing="m" alignItems="center">
        <SearchInput aria-label="Search" {...search} />
        <TableFilterPanel />
        <ShareButton title="Fish soup" url="https://example.com/fish-soup" />
      </Stack>
      <Rating {...rating} />
      <DatePicker label="DatePicker" value={date} onChange={setDate} />
      <TimePicker label="TimePicker" value={time} onChange={setTime} />
      <PaginationControls {...pagination.props} />
      <div>
        <Button variant="outlined" onClick={dialog.open}>
          Dialog
        </Button>
      </div>
      <Dialog
        isOpen={dialog.isOpen}
        onCancel={dialog.dismiss}
        onConfirm={dialog.dismiss}
      >
        Dialog
      </Dialog>
    </Stack>
  );
}

export function Texts() {
  const [language, setLanguage] = useState<keyof typeof languages>('nb');
  const { locale, texts, name } = languages[language];

  return (
    <>
      <Intro>
        <code>LocaleProvider</code> sets two things for the whole app:{' '}
        <code>locale</code> is how dates, numbers and money are written, and{' '}
        <code>texts</code> is the words in the components. Open the pickers and
        the dialog to see the words change. Many of them are only for screen
        readers, like the name of the button that clears the search.
      </Intro>
      <Playground
        controls={
          <Control label="Language">
            <Toggles
              name="language"
              value={language}
              onChange={setLanguage}
              options={[
                ['nb', 'Norwegian'],
                ['en', 'English'],
              ]}
            />
          </Control>
        }
        code={`<LocaleProvider locale="${locale}" texts={${name}}>\n  <App />\n</LocaleProvider>`}
      >
        <LocaleProvider locale={locale} texts={texts}>
          <Example />
        </LocaleProvider>
      </Playground>
    </>
  );
}

export function YourOwnTexts() {
  const range = useInputState('{from}–{to} of {total} guests');
  const one = useInputState('{count} guest');
  const other = useInputState('{count} guests');
  const pagination = usePaginationControls(50);
  const [rows, setRows] = useState(1);

  const texts = {
    'pagination.range': range.value,
    'pagination.rows': { one: one.value, other: other.value },
  };

  return (
    <>
      <Intro>
        Give only the texts you want to change. The rest come from the provider
        around it, so a part of the app can have its own words. Names in braces
        are replaced with values. A text with a count can have one form per
        plural category of the language, like <code>one</code> and{' '}
        <code>other</code>.
      </Intro>
      <Playground
        controls={
          <>
            <Input label="pagination.range" {...range} />
            <Input label="pagination.rows, one" {...one} />
            <Input label="pagination.rows, other" {...other} />
          </>
        }
        code={`const texts = ${JSON.stringify(texts, null, 2)};

<LocaleProvider locale="en-GB" texts={texts}>
  <Guests />
</LocaleProvider>`}
      >
        <LocaleProvider locale="en-GB" texts={texts}>
          <Stack spacing="m">
            <PaginationControls {...pagination.props} />
            <PaginationControlsRowLimitSelect
              value={rows}
              onChange={setRows}
              options={[1, 10, 20]}
            />
          </Stack>
        </LocaleProvider>
      </Playground>
    </>
  );
}

const keys = Object.keys(enTexts) as (keyof typeof enTexts)[];

const show = (text: string | PluralText) =>
  typeof text === 'string' ? text : Object.values(text).join(' / ');

export function AllTexts() {
  return (
    <>
      <Intro>
        All the texts, with the two sets that come with the library. For another
        language, make an object of the type <code>ComponentTexts</code>.
        TypeScript says which texts are missing.
      </Intro>
      <TableContainer>
        <Table
          items={keys}
          renderHeaderRow={() => (
            <tr>
              <th>Key</th>
              <th>enTexts</th>
              <th>nbTexts</th>
            </tr>
          )}
          renderRow={(key) => (
            <tr key={key}>
              <td>
                <code>{key}</code>
              </td>
              <td>{show(enTexts[key])}</td>
              <td lang="nb">{show(nbTexts[key])}</td>
            </tr>
          )}
        />
      </TableContainer>
    </>
  );
}
