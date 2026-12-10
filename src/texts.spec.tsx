import { act, render, screen, waitFor, within } from '@testing-library/react';
import { userEvent } from '@testing-library/user-event';
import { type ReactNode, useState } from 'react';

import { Alert } from './Alert';
import { Calendar, DateRangeCalendar } from './Calendar';
import { CircularProgress } from './CircularProgress';
import { Combobox } from './Combobox';
import { ConfirmProvider, useConfirm } from './Confirm';
import { Counter } from './Counter';
import { DarkModeSwitch } from './DarkModeSwitch';
import { DatePicker } from './DatePicker';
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

  test('bokmål and nynorsk have the same keys and placeholders as English', () => {
    for (const texts of [nbTexts, nnTexts]) {
      expect(Object.keys(texts)).toHaveLength(Object.keys(enTexts).length);
    }
    for (const key of Object.keys(enTexts) as (keyof ComponentTexts)[]) {
      const [expected] = placeholders(enTexts[key]);
      for (const texts of [nbTexts, nnTexts]) {
        for (const actual of placeholders(texts[key])) {
          expect(actual, key).toEqual(expected);
        }
      }
    }
  });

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

  test('renders Norwegian texts across simple components', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(noop);
    function Broken(): ReactNode {
      throw new Error('broken');
    }

    try {
      const { unmount } = renderWithTexts(
        <>
          <Alert onClose={noop}>Hei</Alert>
          <Loader />
          <CircularProgress />
          <Counter aria-label="Antall" />
          <DropdownMenu items={[]} />
          <PaginationControlsRowLimitSelect
            value={1}
            onChange={noop}
            options={[1, 10]}
          />
          <div data-testid="rating">
            <Rating
              value={1}
              labels={['Dårlig', 'God']}
              max={3}
              onChange={noop}
            />
          </div>
          <SearchInput label="Søk" value="a" onChange={noop} />
          <ThemePicker
            label="Tema"
            options={[{ value: 'a', label: 'A', theme: createTheme({}) }]}
            value="a"
            onChange={noop}
          />
          <ErrorBoundary>
            <Broken />
          </ErrorBoundary>
        </>,
      );

      expect(button('Lukk')).toBeVisible();
      expect(
        screen.getByRole('status', { name: 'Laster' }),
      ).toBeInTheDocument();
      expect(
        screen.getByRole('progressbar', { name: 'Laster' }),
      ).toBeInTheDocument();
      expect(button('Reduser')).toBeVisible();
      expect(button('Øk')).toBeVisible();
      expect(button('Meny')).toBeVisible();
      expect(screen.getByRole('option', { name: '1 rad' })).toBeInTheDocument();
      expect(
        screen.getByRole('option', { name: '10 rader' }),
      ).toBeInTheDocument();
      expect(
        within(screen.getByTestId('rating'))
          .getAllByRole('radio')
          .map((radio) => radio.getAttribute('aria-label')),
      ).toEqual([
        'Ingen vurdering',
        '1 stjerne, Dårlig',
        '2 stjerner, God',
        '3 stjerner',
      ]);
      expect(button('Tøm søket')).toBeVisible();
      expect(screen.getByText('Knapp')).toBeInTheDocument();
      expect(screen.getByText('Feil')).toBeVisible();
      expect(screen.getByText('Det oppstod en feil')).toBeVisible();
      unmount();
    } finally {
      error.mockRestore();
    }

    // Calendar, outside-month day, and DateRangeCalendar.
    const { unmount: unmountCal } = renderWithTexts(
      <>
        <Calendar value={new Date()} />
        <Calendar value={new Date(2026, 7, 15)} />
        <DateRangeCalendar
          value={{ start: new Date(2020, 5, 10), end: new Date(2020, 5, 12) }}
        />
      </>,
    );
    expect(screen.getAllByRole('group', { name: 'Kalender' })).toHaveLength(2);
    expect(
      screen.getAllByRole('button', { name: 'Forrige måned' }),
    ).toHaveLength(3);
    expect(screen.getAllByRole('button', { name: 'Neste måned' })).toHaveLength(
      3,
    );
    expect(
      screen.getByRole('gridcell', { name: /, valgt, i dag$/ }),
    ).toBeInTheDocument();
    expect(
      screen.getAllByRole('gridcell', { name: /, utenfor denne måneden$/ })
        .length,
    ).toBeGreaterThan(0);
    const rangeCal = screen.getByRole('group', { name: 'Datoperiode' });
    const rangeDay = (name: RegExp) =>
      within(rangeCal).getByRole('gridcell', { name });
    expect(rangeDay(/, start på perioden$/)).toBeInTheDocument();
    expect(rangeDay(/, i perioden$/)).toBeInTheDocument();
    expect(rangeDay(/, slutt på perioden$/)).toBeInTheDocument();
    unmountCal();

    const spy = vi
      .spyOn(responsive, 'useResponsiveValue')
      .mockImplementation((value: any) =>
        Array.isArray(value) ? value[0] : value,
      );
    onTestFinished(() => spy.mockRestore());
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
    expect(
      await screen.findByText('10 til. Skriv for å begrense listen.'),
    ).toBeInTheDocument();
    expect(screen.getByRole('option', { name: 'Bruk a' })).toBeInTheDocument();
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

  test('DatePicker and TimePicker (24h and 12h)', async () => {
    Element.prototype.scrollIntoView = vi.fn();
    const { unmount } = renderWithTexts(
      <DatePicker label="Dato" value={new Date()} />,
    );
    await userEvent.click(button('Velg dato'));
    expect(screen.getByRole('group', { name: 'Velg dato' })).toBeVisible();
    unmount();

    const { unmount: unmount24 } = renderWithTexts(
      <TimePicker label="Tid" showSeconds value="14:30" />,
    );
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
    unmount24();

    renderWithTexts(<TimePicker label="Tid" use12Hour value="14:30" />);
    await userEvent.click(button('Velg klokkeslett'));
    expect(screen.getByRole('listbox', { name: 'Time' })).toBeInTheDocument();
    expect(screen.getByText('Del av døgnet')).toBeInTheDocument();
  });

  test('Dialog, useConfirm, ImageLightbox, PaginationControls, ShareButton, and TableFilterPanel', async () => {
    const { unmount: u1 } = renderWithTexts(<Dialog isOpen>Sikker?</Dialog>);
    await dialogIsReady();
    expect(button('Bekreft')).toBeInTheDocument();
    expect(button('Avbryt')).toBeInTheDocument();
    u1();

    function Delete() {
      const confirm = useConfirm();
      return (
        <button onClick={() => confirm({ title: 'Slette?' })}>Slett</button>
      );
    }
    const { unmount: u2 } = renderWithTexts(
      <ConfirmProvider>
        <Delete />
      </ConfirmProvider>,
    );
    await userEvent.click(button('Slett'));
    expect(
      await screen.findByRole('button', { name: 'Bekreft' }),
    ).toBeInTheDocument();
    expect(button('Avbryt')).toBeInTheDocument();
    u2();

    const { unmount: u3 } = renderWithTexts(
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
    u3();

    const { container, unmount: u4 } = renderWithTexts(pagination());
    expect(container).toHaveTextContent('1 til 10 av 50');
    expect(screen.getByRole('spinbutton', { name: 'Side' })).toBeVisible();
    await userEvent.click(button('10 per side'));
    expect(
      await screen.findByRole('menuitemcheckbox', { name: '50 per side' }),
    ).toBeVisible();
    u4();

    const user = userEvent.setup();
    const { unmount: u5 } = renderWithTexts(
      <ShareButton title="Oppskrift" url="https://a.no" />,
    );
    await user.hover(button('Del'));
    expect(await screen.findByText('Del')).toBeInTheDocument();
    await user.click(button('Del'));
    expect(await screen.findByText('Del Oppskrift')).toBeInTheDocument();
    expect(screen.getByLabelText('Lenke')).toBeInTheDocument();
    await user.click(button('Kopier lenken'));
    expect(
      await screen.findByRole('button', { name: 'Kopiert!' }),
    ).toBeInTheDocument();
    u5();

    renderWithTexts(<TableFilterPanel>Valg</TableFilterPanel>);
    await userEvent.click(button('Filtre'));
    expect(
      await screen.findByRole('heading', { name: 'Filtre' }),
    ).toBeInTheDocument();
  });
});

describe('where a text comes from', () => {
  test('a locale without texts keeps the English texts', () => {
    const { container } = render(
      <LocaleProvider locale="nb-NO">{pagination()}</LocaleProvider>,
    );
    expect(container).toHaveTextContent('1 to 10 of 50');
  });

  test('a text that is left out or undefined is English', () => {
    renderWithTexts(<Counter aria-label="Antall" />, {
      'counter.increase': 'Mer',
      'counter.decrease': undefined,
    });
    expect(button('Mer')).toBeVisible();
    expect(button('Decrease')).toBeVisible();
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

  test('a locale like undefined or unknown falls back to English plurals', () => {
    for (const tag of [undefined, 'qq']) {
      const { unmount } = render(
        <LocaleProvider
          locale={tag}
          texts={{ 'rating.stars': { one: 'one', other: 'more' } }}
        >
          <Rating value={1} max={2} onChange={noop} />
        </LocaleProvider>,
      );
      expect(starNames(), String(tag)).toEqual(['one', 'more']);
      unmount();
    }
  });

  test('values can have another order', () => {
    const { container } = renderWithTexts(pagination(), {
      'pagination.range': '{total} in total, {from}-{to}',
    });
    expect(container).toHaveTextContent('50 in total, 1-10');
  });

  test('a name that is not known is shown as it is', () => {
    const { container } = renderWithTexts(pagination(), {
      'pagination.range': '{from} {until}',
      'pagination.perPage': '{count} {rows}',
    });
    expect(container).toHaveTextContent('1 {until}');
    expect(button('10 {rows}')).toBeVisible();
  });

  test('braces and dollar signs in a value are kept', async () => {
    renderWithTexts(<ShareButton title="{title} $& {a}" url="https://a.no" />);
    await userEvent.click(button('Del'));
    expect(await screen.findByText('Del {title} $& {a}')).toBeInTheDocument();
  });
});
