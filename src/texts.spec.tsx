import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';

import { Alert } from './Alert';
import { Calendar, DateRangeCalendar } from './Calendar';
import { CircularProgress } from './CircularProgress';
import { Combobox } from './Combobox';
import { CommandPalette } from './CommandPalette';
import { ConfirmProvider, useConfirm } from './Confirm';
import { Counter } from './Counter';
import { DarkModeSwitch } from './DarkModeSwitch';
import { DatePicker } from './DatePicker';
import { DateRangePicker } from './DateRangePicker';
import { DateTimePicker } from './DateTimePicker';
import { Dialog } from './Dialog';
import { DropdownMenu } from './DropdownMenu';
import { ErrorBoundary } from './ErrorBoundary';
import { ImageLightbox } from './ImageLightbox';
import { Loader } from './Loader';
import { LocaleProvider } from './LocaleProvider';
import { Rating } from './Rating';
import {
  ResponsiveSidebarAppHeader,
  ResponsiveSidebarAppLayout,
} from './ResponsiveSidebarApp';
import { SearchInput } from './SearchInput';
import { ShareButton } from './ShareButton';
import {
  PaginationControls,
  PaginationControlsRowLimitSelect,
} from './Table/PaginationControls';
import { SmartTable } from './Table/Table';
import { TableFilterPanel } from './Table/TableFilterPanel';
import {
  type ComponentTexts,
  enTexts,
  nbTexts,
  nnTexts,
  type PluralText,
} from './texts';
import { createTheme, ThemeProvider } from './theme';
import { ThemePicker } from './ThemePicker';
import { TimePicker } from './TimePicker';
import { ToastProvider, useToast } from './Toast';
import * as responsive from './useResponsiveValue';

const noop = () => {};

function renderWithTexts(
  children: ReactNode,
  texts: Partial<ComponentTexts> | undefined = nbTexts,
  locale: string | undefined = 'nb-NO',
) {
  return render(
    <LocaleProvider locale={locale} texts={texts}>
      {children}
    </LocaleProvider>,
  );
}

const button = (name: string) => screen.getByRole('button', { name });

// A dialog takes focus after the next paint.
const dialogIsReady = () =>
  waitFor(() =>
    expect(screen.getByRole('dialog')).toContainElement(
      document.activeElement as HTMLElement,
    ),
  );

function pagination(total = 50) {
  return (
    <PaginationControls
      limit={10}
      onLimitChange={noop}
      page={1}
      onPageChange={noop}
      total={total}
    />
  );
}

describe('the Norwegian texts', () => {
  const placeholders = (text: string | PluralText) =>
    Object.values(typeof text === 'string' ? { other: text } : text).map(
      (form: string) => (form.match(/\{\w+\}/g) ?? []).sort(),
    );

  test.each(Object.keys(enTexts) as (keyof ComponentTexts)[])(
    '%s has the same values as the English text, in bokmål and nynorsk',
    (key) => {
      // Form by form, as a singular can leave out `{count}`.
      const expected = placeholders(enTexts[key]);

      for (const texts of [nbTexts, nnTexts]) {
        expect(Object.keys(texts)).toHaveLength(Object.keys(enTexts).length);

        expect(placeholders(texts[key])).toEqual(expected);
      }
    },
  );

  test('nynorsk is not bokmål where the words differ', () => {
    const nynorsk: Partial<ComponentTexts> = {
      loading: 'Lastar',
      'calendar.previousMonth': 'Førre månad',
      'calendar.nextMonth': 'Neste månad',
      'calendar.selected': 'vald',
      'errorBoundary.message': 'Det oppstod ein feil',
      'picker.placeholder': 'Vel',
      'spreadsheet.readOnlyCell': '{address} kan ikkje endrast',
      'timePicker.now': 'No',
    };

    for (const [key, text] of Object.entries(nynorsk)) {
      expect(nnTexts[key as keyof ComponentTexts]).toBe(text);
      expect(nbTexts[key as keyof ComponentTexts]).not.toBe(text);
    }

    // Same words, and the same plural forms.
    expect(nnTexts['picker.noMatches']).toBe('Ingen treff');
    expect(nnTexts['pagination.rows']).toEqual(nbTexts['pagination.rows']);
  });

  test('nynorsk in a component, with plural forms', () => {
    renderWithTexts(
      <>
        <Calendar value={new Date()} />
        <PaginationControlsRowLimitSelect
          value={1}
          onChange={noop}
          options={[1, 10]}
        />
      </>,
      nnTexts,
      'nn-NO',
    );

    expect(button('Førre månad')).toBeVisible();
    expect(screen.getByRole('option', { name: '1 rad' })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: '10 rader' }),
    ).toBeInTheDocument();
  });

  test('Alert', () => {
    renderWithTexts(<Alert onClose={noop}>Hei</Alert>);

    expect(button('Lukk')).toBeVisible();
  });

  test('Toast', async () => {
    function ShowToast() {
      const toast = useToast();
      return (
        <button onClick={() => toast({ title: 'Lagret', description: '' })}>
          Lagre
        </button>
      );
    }
    renderWithTexts(
      <ToastProvider>
        <ShowToast />
      </ToastProvider>,
    );
    await userEvent.click(button('Lagre'));

    expect(button('Lukk')).toBeVisible();

    // The toast measures its height in the next frame.
    await act(() => new Promise((resolve) => requestAnimationFrame(resolve)));
  });

  test('Loader and CircularProgress', () => {
    renderWithTexts(
      <>
        <Loader />
        <CircularProgress />
      </>,
    );

    expect(screen.getByRole('status', { name: 'Laster' })).toBeInTheDocument();
    expect(
      screen.getByRole('progressbar', { name: 'Laster' }),
    ).toBeInTheDocument();
  });

  test('Calendar', () => {
    renderWithTexts(<Calendar value={new Date()} />);

    expect(screen.getByRole('group', { name: 'Kalender' })).toBeVisible();
    expect(button('Forrige måned')).toBeVisible();
    expect(button('Neste måned')).toBeVisible();
    expect(
      screen.getByRole('gridcell', { name: /, valgt, i dag$/ }),
    ).toBeInTheDocument();
  });

  test('a day in another month in Calendar', () => {
    // August 2026 ends on a Monday.
    renderWithTexts(<Calendar value={new Date(2026, 7, 15)} />);

    expect(
      screen.getAllByRole('gridcell', { name: /, utenfor denne måneden$/ })
        .length,
    ).toBeGreaterThan(0);
  });

  test('DateRangeCalendar', () => {
    renderWithTexts(
      <DateRangeCalendar
        value={{ start: new Date(2020, 5, 10), end: new Date(2020, 5, 12) }}
      />,
    );
    const calendar = screen.getByRole('group', { name: 'Datoperiode' });
    const day = (name: RegExp) =>
      within(calendar).getByRole('gridcell', { name });

    expect(day(/, start på perioden$/)).toBeInTheDocument();
    expect(day(/, i perioden$/)).toBeInTheDocument();
    expect(day(/, slutt på perioden$/)).toBeInTheDocument();
    expect(button('Forrige måned')).toBeVisible();
    expect(button('Neste måned')).toBeVisible();
  });

  test('Combobox', async () => {
    function Example() {
      const [value, setValue] = useState('');
      return (
        <Combobox
          label="Vare"
          value={value}
          onChange={setValue}
          suggestions={Array.from({ length: 60 }, (_, i) => `a${i}`)}
        />
      );
    }
    renderWithTexts(<Example />);
    await userEvent.type(screen.getByLabelText('Vare'), 'a');

    // In the list, and in the status for screen readers.
    expect(
      await screen.findAllByText('10 til. Skriv for å begrense listen.'),
    ).toHaveLength(2);
    expect(screen.getByRole('option', { name: 'Bruk a' })).toBeInTheDocument();
  });

  test('Counter', () => {
    renderWithTexts(<Counter aria-label="Antall" />);

    expect(button('Reduser')).toBeVisible();
    expect(button('Øk')).toBeVisible();
  });

  test('DarkModeSwitch', async () => {
    renderWithTexts(
      <ThemeProvider allowDarkMode>
        <DarkModeSwitch />
      </ThemeProvider>,
    );
    const user = userEvent.setup();
    await user.hover(button('Mørk modus'));

    expect(await screen.findByText('Bytt til mørk modus')).toBeInTheDocument();

    await user.click(button('Mørk modus'));

    expect(await screen.findByText('Bytt til lys modus')).toBeInTheDocument();

    await user.click(button('Mørk modus'));
  });

  test('DatePicker', async () => {
    renderWithTexts(<DatePicker label="Dato" value={new Date()} />);
    await userEvent.click(button('Velg dato'));

    expect(screen.getByRole('dialog', { name: 'Dato' })).toBeVisible();
    expect(screen.getByRole('group', { name: 'Dato' })).toBeVisible();
  });

  test('Dialog', async () => {
    renderWithTexts(<Dialog isOpen>Sikker?</Dialog>);
    await dialogIsReady();

    expect(button('Bekreft')).toBeInTheDocument();
    expect(button('Avbryt')).toBeInTheDocument();
  });

  test('useConfirm', async () => {
    function Delete() {
      const confirm = useConfirm();
      return (
        <button onClick={() => confirm({ title: 'Slette?' })}>Slett</button>
      );
    }
    renderWithTexts(
      <ConfirmProvider>
        <Delete />
      </ConfirmProvider>,
    );
    await userEvent.click(button('Slett'));

    expect(
      await screen.findByRole('button', { name: 'Bekreft' }),
    ).toBeInTheDocument();
    expect(button('Avbryt')).toBeInTheDocument();
  });

  test('DropdownMenu', () => {
    renderWithTexts(<DropdownMenu items={[]} />);

    expect(button('Meny')).toBeVisible();
  });

  test('ErrorBoundary', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(noop);
    function Broken(): ReactNode {
      throw new Error('broken');
    }
    renderWithTexts(
      <ErrorBoundary>
        <Broken />
      </ErrorBoundary>,
    );

    expect(screen.getByText('Feil')).toBeVisible();
    expect(screen.getByText('Det oppstod en feil')).toBeVisible();

    error.mockRestore();
  });

  test('ImageLightbox', async () => {
    renderWithTexts(
      <ImageLightbox
        open
        onClose={noop}
        images={['a.png', 'b.png']}
        currentImage={1}
        onImageChange={noop}
      />,
    );
    await dialogIsReady();

    expect(screen.getByRole('dialog')).toHaveAccessibleName('Bildevisning');
    expect(screen.getByAltText('Bilde 2 av 2')).toBeInTheDocument();
    expect(button('Forrige bilde')).toBeInTheDocument();
    expect(button('Neste bilde')).toBeInTheDocument();
    expect(button('Lukk')).toBeInTheDocument();
  });

  test('ImageLightbox zoom, also with a dictionary from before zoom', async () => {
    // An app's own dictionary from 2.27 has no zoom texts, and must still
    // compile without a cast.
    const {
      'imageLightbox.zoom': _zoom,
      'imageLightbox.zoomIn': _zoomIn,
      'imageLightbox.zoomOut': _zoomOut,
      'imageLightbox.resetZoom': _resetZoom,
      ...before
    } = nbTexts;
    const dictionary: ComponentTexts = before;
    renderWithTexts(
      <ImageLightbox
        open
        onClose={noop}
        images={['a.png']}
        currentImage={0}
        onImageChange={noop}
        zoom
      />,
      dictionary,
    );
    await dialogIsReady();

    // The library's texts for the locale fill in.
    expect(screen.getByRole('group', { name: 'Zoom' })).toBeInTheDocument();
    expect(button('Zoom inn')).toBeInTheDocument();
    expect(button('Zoom ut')).toBeInTheDocument();
    // The zoom level is written like the locale writes percent.
    expect(
      screen.getByRole('button', { name: /^Tilbakestill zoom \(100\s%\)$/ }),
    ).toHaveTextContent(/^100\s%$/);
  });

  test('DateRangePicker, also with a dictionary from before it', async () => {
    // An app's own dictionary from 2.27 has no DateRangePicker texts, and
    // must still compile without a cast.
    const {
      'dateRangePicker.choose': _choose,
      'dateRangePicker.clear': _clear,
      ...before
    } = nbTexts;
    const dictionary: ComponentTexts = before;
    renderWithTexts(
      <DateRangePicker
        label="Periode"
        value={{ start: new Date(2026, 9, 17), end: new Date(2026, 9, 20) }}
        onChange={noop}
        clearable
      />,
      dictionary,
    );

    // The library's texts for the locale fill in.
    expect(button('Velg datoer')).toBeInTheDocument();
    expect(button('Tøm datoene')).toBeInTheDocument();
  });

  test('DateTimePicker, also with a dictionary from before it', () => {
    // An app's own dictionary from 2.29 has no DateTimePicker texts, and
    // must still compile without a cast.
    const {
      'dateTimePicker.date': _date,
      'dateTimePicker.time': _time,
      'dateTimePicker.clear': _clear,
      ...before
    } = nbTexts;
    const dictionary: ComponentTexts = before;
    renderWithTexts(
      <DateTimePicker label="Møte" value={null} onChange={noop} clearable />,
      dictionary,
    );

    // The library's texts for the locale fill in.
    expect(screen.getByLabelText('Dato')).toBeInTheDocument();
    expect(screen.getByLabelText('Klokkeslett')).toBeInTheDocument();
    expect(button('Tøm dato og klokkeslett')).toBeInTheDocument();
  });

  test('CommandPalette, also with a dictionary from before it', async () => {
    // An app's own dictionary from 2.27 has no CommandPalette texts, and
    // must still compile without a cast.
    const {
      'commandPalette.label': _label,
      'commandPalette.placeholder': _placeholder,
      'commandPalette.noResults': _noResults,
      ...before
    } = nbTexts;
    const dictionary: ComponentTexts = before;
    renderWithTexts(
      <CommandPalette items={[]} isOpen onDismiss={noop} />,
      dictionary,
    );

    // The library's texts for the locale fill in.
    expect(
      await screen.findByRole('dialog', { name: 'Kommandoer' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('combobox', { name: 'Skriv en kommando eller søk' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('status')).toHaveTextContent('Ingen treff');
  });

  test('SmartTable selection, also with a dictionary from before it', () => {
    // An app's own dictionary from 2.27 has no selection texts, and must
    // still compile without a cast.
    const {
      'tableSelection.selectPage': _page,
      'tableSelection.selectRow': _row,
      ...before
    } = nbTexts;
    const dictionary: ComponentTexts = before;
    renderWithTexts(
      <SmartTable
        items={[{ id: 1, name: 'Kari' }]}
        columns={[{ id: 'name', header: 'Navn', renderCell: (x) => x.name }]}
        selectedIds={[]}
      />,
      dictionary,
    );

    // The library's texts for the locale fill in.
    expect(
      screen.getByRole('checkbox', { name: 'Velg alle rader på denne siden' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('checkbox', { name: 'Velg Kari' }),
    ).toBeInTheDocument();
  });

  test('PaginationControls', async () => {
    const { container } = renderWithTexts(pagination());

    expect(container).toHaveTextContent('1 til 10 av 50');
    expect(screen.getByRole('spinbutton', { name: 'Side' })).toBeVisible();

    await userEvent.click(button('10 per side'));

    expect(
      await screen.findByRole('menuitemradio', { name: '50 per side' }),
    ).toBeVisible();
  });

  test('PaginationControlsRowLimitSelect', () => {
    renderWithTexts(
      <PaginationControlsRowLimitSelect
        value={1}
        onChange={noop}
        options={[1, 10]}
      />,
    );

    expect(screen.getByRole('option', { name: '1 rad' })).toBeInTheDocument();
    expect(
      screen.getByRole('option', { name: '10 rader' }),
    ).toBeInTheDocument();
  });

  test('Rating', () => {
    renderWithTexts(
      <Rating value={1} labels={['Dårlig', 'God']} max={3} onChange={noop} />,
    );
    const names = screen
      .getAllByRole('radio')
      .map((radio) => radio.getAttribute('aria-label'));

    expect(names).toEqual([
      'Ingen vurdering',
      '1 stjerne, Dårlig',
      '2 stjerner, God',
      '3 stjerner',
    ]);
  });

  test('SearchInput', () => {
    renderWithTexts(<SearchInput label="Søk" value="a" onChange={noop} />);

    expect(button('Tøm søket')).toBeVisible();
  });

  test('ShareButton', async () => {
    const user = userEvent.setup();
    renderWithTexts(<ShareButton title="Oppskrift" url="https://a.no" />);
    await user.hover(button('Del'));

    expect(await screen.findByText('Del')).toBeInTheDocument();

    await user.click(button('Del'));

    expect(await screen.findByText('Del Oppskrift')).toBeInTheDocument();
    expect(screen.getByLabelText('Lenke')).toBeInTheDocument();

    await user.click(button('Kopier lenken'));

    expect(
      await screen.findByRole('button', { name: 'Kopiert!' }),
    ).toBeInTheDocument();
  });

  test('ResponsiveSidebarAppLayout', () => {
    const spy = vi
      .spyOn(responsive, 'useResponsiveValue')
      .mockImplementation((value: unknown) =>
        Array.isArray(value) ? value[0] : value,
      );
    renderWithTexts(
      <ResponsiveSidebarAppLayout
        header={
          <ResponsiveSidebarAppHeader logo="Logo">
            {null}
          </ResponsiveSidebarAppHeader>
        }
        sidebar="Lenker"
      >
        Innhold
      </ResponsiveSidebarAppLayout>,
    );

    // One in the header and one in the closed menu.
    expect(screen.getAllByRole('button', { name: 'Meny' })).toHaveLength(2);

    spy.mockRestore();
  });

  test('TableFilterPanel', async () => {
    renderWithTexts(<TableFilterPanel>Valg</TableFilterPanel>);
    await userEvent.click(button('Filtre'));

    expect(
      await screen.findByRole('heading', { name: 'Filtre' }),
    ).toBeInTheDocument();
  });

  test('ThemePicker', () => {
    renderWithTexts(
      <ThemePicker
        label="Tema"
        options={[{ value: 'a', label: 'A', theme: createTheme({}) }]}
        value="a"
        onChange={noop}
      />,
    );

    expect(screen.getByText('Knapp')).toBeInTheDocument();
  });

  test('TimePicker with 24 hours', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithTexts(<TimePicker label="Tid" showSeconds value="14:30" />);
    await userEvent.click(button('Velg klokkeslett'));

    expect(
      screen.getByRole('dialog', { name: 'Klokkeslett' }),
    ).toBeInTheDocument();

    for (const name of ['TT', 'MM', 'SS']) {
      expect(screen.getByRole('listbox', { name })).toBeInTheDocument();
    }
    for (const name of ['Tøm', 'Nå', 'OK']) {
      expect(button(name)).toBeInTheDocument();
    }
  });

  test('TimePicker with 12 hours', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    renderWithTexts(<TimePicker label="Tid" use12Hour value="14:30" />);
    await userEvent.click(button('Velg klokkeslett'));

    expect(screen.getByRole('listbox', { name: 'Time' })).toBeInTheDocument();
    expect(screen.getByText('Del av døgnet')).toBeInTheDocument();
  });
});

describe('where a text comes from', () => {
  test.each([
    ['nb-NO', '1 til 10 av 50'],
    ['no', '1 til 10 av 50'],
    ['nn-NO', '1 til 10 av 50'],
    ['en-GB', '1 to 10 of 50'],
    ['de-DE', '1 to 10 of 50'],
    [undefined, '1 to 10 of 50'],
  ])(
    'a locale %s without texts gives the texts of its language',
    (locale, text) => {
      const { container } = render(
        <LocaleProvider locale={locale}>{pagination()}</LocaleProvider>,
      );

      expect(container).toHaveTextContent(text);
    },
  );

  test('a locale without texts gives the plural rules of its language', () => {
    render(
      <LocaleProvider locale="nb-NO">
        <Rating value={1} max={1} onChange={noop} />
      </LocaleProvider>,
    );

    expect(screen.getByLabelText('1 stjerne')).toBeInTheDocument();
  });

  test.each([
    ['enTexts', enTexts],
    ['a spread of enTexts', { ...enTexts }],
    // Like texts sent from a Server Component.
    ['a copy of enTexts', JSON.parse(JSON.stringify(enTexts))],
  ])('%s keeps the English plural rules with another locale', (_, texts) => {
    // Japanese has one plural form, so its rules would say "1 stars".
    render(
      <LocaleProvider locale="ja" texts={texts}>
        <Rating value={1} max={1} onChange={noop} />
      </LocaleProvider>,
    );

    expect(screen.getByLabelText('1 star')).toBeInTheDocument();
  });

  test('texts={enTexts} keeps English with the dates of another locale', () => {
    const { container } = render(
      <LocaleProvider locale="nb-NO" texts={enTexts}>
        {pagination()}
      </LocaleProvider>,
    );

    expect(container).toHaveTextContent('1 to 10 of 50');
  });

  test('a text that is left out or undefined is in the language of the locale', () => {
    renderWithTexts(<Counter aria-label="Antall" />, {
      'counter.increase': 'Mer',
      'counter.decrease': undefined,
    });

    expect(button('Mer')).toBeVisible();
    expect(button('Reduser')).toBeVisible();
  });

  test('a text that is left out is English with an English locale', () => {
    renderWithTexts(
      <Counter aria-label="Count" />,
      { 'counter.increase': 'More' },
      'en-GB',
    );

    expect(button('More')).toBeVisible();
    expect(button('Decrease')).toBeVisible();
  });

  test('an inner provider with only a locale changes the words that are not set', () => {
    render(
      <LocaleProvider locale="nb-NO">
        <LocaleProvider locale="en-GB">
          <Counter aria-label="Count" />
        </LocaleProvider>
      </LocaleProvider>,
    );

    expect(button('Increase')).toBeVisible();
  });

  test('an inner provider changes some texts and keeps the rest', () => {
    renderWithTexts(
      <LocaleProvider
        locale="nb-NO"
        texts={{ 'counter.increase': 'Flere gjester' }}
      >
        <Counter aria-label="Gjester" />
      </LocaleProvider>,
    );

    expect(button('Flere gjester')).toBeVisible();
    expect(button('Reduser')).toBeVisible();
  });

  test('an inner provider with only a locale keeps the texts', () => {
    renderWithTexts(
      <LocaleProvider locale="en-GB">
        <Rating value={1} max={1} onChange={noop} />
      </LocaleProvider>,
    );

    expect(screen.getByLabelText('1 stjerne')).toBeInTheDocument();
  });

  test('the texts follow a change of language', () => {
    const { rerender } = renderWithTexts(<Counter aria-label="Antall" />);

    expect(button('Øk')).toBeVisible();

    rerender(
      <LocaleProvider locale="en-GB" texts={enTexts}>
        <Counter aria-label="Antall" />
      </LocaleProvider>,
    );

    expect(button('Increase')).toBeVisible();
  });

  test('a prop on the component wins', async () => {
    renderWithTexts(
      <>
        <Dialog isOpen confirmLabel="Slett kunden" cancelLabel="Behold">
          Sikker?
        </Dialog>
        <Loader aria-label="Henter kunder" />
        <CircularProgress aria-label="Henter varer" />
        <Calendar aria-label="Ankomst" value={new Date()} />
        <DateRangeCalendar aria-label="Opphold" />
        <DropdownMenu label="Handlinger" items={[]} />
      </>,
    );
    await dialogIsReady();
    for (const name of ['Slett kunden', 'Behold']) {
      expect(button(name)).toBeInTheDocument();
    }
    for (const label of [
      'Henter kunder',
      'Henter varer',
      'Ankomst',
      'Opphold',
    ]) {
      expect(screen.getByLabelText(label)).toBeInTheDocument();
    }

    expect(screen.getByText('Handlinger')).toBeInTheDocument();
  });
});

describe('plurals and values', () => {
  const polishTexts = {
    'rating.stars': {
      one: '{count} gwiazdka',
      few: '{count} gwiazdki',
      other: '{count} gwiazdek',
    },
  };

  function starNames() {
    return screen
      .getAllByRole('radio')
      .slice(1)
      .map((radio) => radio.getAttribute('aria-label'));
  }

  test('the plural form follows the locale', () => {
    renderWithTexts(
      <Rating value={1} onChange={noop} />,
      polishTexts,
      // `5` is "many" in Polish. It is left out, so `other` is used.
      'pl',
    );

    expect(starNames()).toEqual([
      '1 gwiazdka',
      '2 gwiazdki',
      '3 gwiazdki',
      '4 gwiazdki',
      '5 gwiazdek',
    ]);
  });

  test('the plural form follows the locale that came with the text', () => {
    renderWithTexts(
      <LocaleProvider locale="ja-JP">
        <Rating value={1} max={2} onChange={noop} />
      </LocaleProvider>,
      polishTexts,
      'pl',
    );

    // Japanese has only `other`.
    expect(starNames()).toEqual(['1 gwiazdka', '2 gwiazdki']);
  });

  test('the English texts have English plurals in any locale', () => {
    render(
      <LocaleProvider locale="ja-JP">
        <Rating value={1} max={2} onChange={noop} />
      </LocaleProvider>,
    );

    expect(starNames()).toEqual(['1 star', '2 stars']);
  });

  test.each([undefined, 'qq'])(
    'a locale like %s has English plurals',
    (tag) => {
      render(
        <LocaleProvider
          locale={tag}
          texts={{ 'rating.stars': { one: 'one', other: 'more' } }}
        >
          <Rating value={1} max={2} onChange={noop} />
        </LocaleProvider>,
      );

      expect(starNames()).toEqual(['one', 'more']);
    },
  );

  test('values can have another order', () => {
    const { container } = renderWithTexts(pagination(), {
      'pagination.range': '{total} in total, {from}-{to}',
    });

    expect(container).toHaveTextContent('50 in total, 1-10');
  });

  test('a name that is not known is shown as it is', () => {
    const { container } = renderWithTexts(pagination(), {
      'pagination.range': '{from} {until} {toString}',
      'pagination.perPage': '{count} {rows}',
    });

    expect(container).toHaveTextContent('1 {until} {toString}');
    expect(button('10 {rows}')).toBeVisible();
  });

  test('braces and dollar signs in a value are kept', async () => {
    renderWithTexts(<ShareButton title="{title} $& {a}" url="https://a.no" />);
    await userEvent.click(button('Del'));

    expect(await screen.findByText('Del {title} $& {a}')).toBeInTheDocument();
  });
});
