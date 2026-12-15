import { useState } from 'react';

import { Button } from './Button';
import { DatePicker } from './DatePicker';
import { Dialog } from './Dialog';
import { Grid } from './Grid';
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

// The app's own words. The components get theirs from `texts`.
const APP_WORDS = {
  en: {
    title: 'Recipes',
    search: 'Search recipes',
    rating: 'Your rating',
    date: 'Cook on',
    time: 'Dinner at',
    delete: 'Delete recipe',
    confirm: 'Delete “Fish soup”? You can not undo this.',
  },
  nb: {
    title: 'Oppskrifter',
    search: 'Søk i oppskrifter',
    rating: 'Din vurdering',
    date: 'Lag den',
    time: 'Middag klokka',
    delete: 'Slett oppskrift',
    confirm: 'Slette «Fiskesuppe»? Du kan ikke angre.',
  },
};

const languages = {
  en: { locale: 'en-GB', texts: enTexts, name: 'enTexts' },
  nb: { locale: 'nb-NO', texts: nbTexts, name: 'nbTexts' },
};

function RecipeList({ words }: { words: (typeof APP_WORDS)['en'] }) {
  const pagination = usePaginationControls(50);
  const dialog = useModal();
  const search = useInputState('fish');
  const rating = useRatingState(4);
  const [date, setDate] = useState<Date | null>(new Date(2026, 9, 20));
  const [time, setTime] = useState<string | null>('17:30');

  return (
    <Stack spacing="m">
      <h3 className="dmk-text-headline">{words.title}</h3>
      <Stack horizontal spacing="s" alignItems="center">
        <SearchInput aria-label={words.search} {...search} />
        <TableFilterPanel />
        <ShareButton title="Fish soup" url="https://example.com/fish-soup" />
      </Stack>
      <Stack spacing="xs">
        <span className="dmk-text-semibold">{words.rating}</span>
        <Rating {...rating} />
      </Stack>
      <Grid minItemWidth={180}>
        <DatePicker label={words.date} value={date} onChange={setDate} />
        <TimePicker label={words.time} value={time} onChange={setTime} />
      </Grid>
      <PaginationControls {...pagination.props} />
      <div>
        <Button variant="outlined" onClick={dialog.open}>
          {words.delete}
        </Button>
      </div>
      <Dialog
        intent="danger"
        title={words.delete}
        isOpen={dialog.isOpen}
        onCancel={dialog.dismiss}
        onConfirm={dialog.dismiss}
      >
        {words.confirm}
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
        <code>texts</code> is the words in the components. Your app gives its
        own words, like the labels here. Open the pickers and the dialog to see
        the words change. Many of them are only for screen readers, like the
        name of the button that clears the search.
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
          <RecipeList words={APP_WORDS[language]} />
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
            <h3 className="dmk-text-headline">Wedding guests</h3>
            <PaginationControls {...pagination.props} />
            <div style={{ maxWidth: 200 }}>
              <PaginationControlsRowLimitSelect
                label="Show"
                value={rows}
                onChange={setRows}
                options={[1, 10, 20]}
              />
            </div>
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
        TypeScript says which texts are missing. Texts added after 2.27 are
        optional, and use the library's texts until you add them.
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
