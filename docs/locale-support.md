# Locale support: status (December 2026)

What works, what is broken, what is missing, and what we leave out.
Findings marked "tested" were checked with a test run against the code on
`main` (41455e1). The rest come from reading the code.

## How it works today

- `LocaleProvider` takes a language tag (`nb-NO`, `en_US` works too) and
  optional `texts`. A `locale` prop on a component wins.
- Words in components come from `src/texts.ts` through `useText` and
  `RichText`. The library ships `enTexts` and `nbTexts`. Texts are plain
  data, and a text with `{count}` can have plural forms (`Intl.PluralRules`).
- `locale` and `texts` are set apart on purpose: `locale="nb-NO"` alone gives
  Norwegian dates and numbers, but English words.
- Dates (`src/dateLocale.ts`) use `Intl` for language tags and date-fns for
  date-fns locales. Without a locale the output is fixed (ISO dates, English,
  Monday, 24 hours), so the server and the browser agree.

These follow the locale: `Calendar`, `DatePicker`, `TimePicker` (12 or 24
hours), `Money`, `RelativeTime`, `Spreadsheet` (numbers in cells) and table
sorting (`Intl.Collator`).

## What works well

- No fixed English words left in components. All screen reader texts go
  through `texts.ts`.
- `DatePicker` writes and reads dates in the locale's order with any
  separator, and also reads ISO dates. Tested for `nb`, `en-US`, `en-GB`,
  `de`, `ar-EG`, `fa-IR`, `he`, `ja`, `ko`, `zh-CN`, `hu`, `bg`, `th-TH`,
  `hi-IN`, `nn`. All give back the same date.
- First day of the week comes from a fixed CLDR list, not from the runtime,
  so it is the same on server and browser.
- Weekday names that are too long (Arabic) fall back to one letter when the
  letters are unique.
- Bad tags (`"xx_!!"`) give the defaults and one warning, not a crash.
- Plural rules use the locale of the `texts`, with English as fallback.

## Not working properly (bugs)

1. **`NumberInput` reads thousands separators as decimals** (tested).
   `1,234.5` (en-US) gives `1.234`, and `1.234,5` (de) gives `1.234`. The
   value is 1000 times too small, with no error. `parseNumber` turns the first
   `,` into `.` and `parseFloat` stops at the second `.`. It does not take a
   `locale` either. Fix: read with the locale's decimal and group marks, like
   `numberStyleFor` in `Spreadsheet/formula.ts` does.
2. **`TimePicker` always shows English `AM` / `PM`** (tested). With `ko-KR`
   the field shows `02:30 PM`. Korean writes `오후 2:30`. The AM/PM list,
   the field text and the parser are all English only. Typed `오후 2:30` is
   not read. Fix: take the names and the order from
   `Intl.DateTimeFormat(locale, { hour: 'numeric' }).formatToParts`
   (`dayPeriod`), and read both those and `AM`/`PM`.
3. **`Counter` shows `.` after a step** (tested). Type `1,5` in Norwegian,
   press +, and the field shows `2.5`. Input takes a comma, output never
   uses one.
4. **`Money` without a locale is Norwegian** (tested). `<Money value={10} />`
   gives `10,00 kr`. Every other component falls back to English or ISO. With
   `locale="en-US"` and no `currency` it gives `NOK 10.00`. The defaults in
   `@devmoods/ui/format` do not agree either: `formatNumber` and
   `formatCurrency` use `no` and `NOK`, `formatRelativeTime` uses `en`, and
   `formatDate` has no locale at all. `llms.txt` (Setup) says that without a
   locale "names are English", but does not say numbers are Norwegian.
5. **Numbers inside texts are not formatted.** `pagination.range` shows
   `1 to 10 of 12345` also in Norwegian (should be `12 345`). Same for
   `combobox.more`, `rating.stars` and the `Badge` count. Small, but visible
   in every table with many rows.
6. **`Sparkline` shows raw numbers.** `formatValue` defaults to `String`, so
   the value reads `1234.5` in every language.
7. **`Avatar` initials use the runtime's language** (`toLocaleUpperCase()`
   with no locale). A Turkish server and an English browser can make
   different initials for names with `i`. Rare.

## Missing

1. **Right-to-left (RTL).** Nothing sets or reads `dir`. About 120 CSS rules
   use `left`/`right` (`Modal`, `Picker`, `Select`, `Switch`, `Input`
   adornments, `ResponsiveSidebarApp`), Only 2 files use start and
   end sides (`inline-start`, `inline-end`): `Divider` and `DropdownMenu`.
   Three more use `margin-inline`/`padding-inline`, which is the same on
   both sides. Back and forward icons do not flip
   (`Calendar`, `ImageLightbox`, `PaginationControls`). Arrow keys do not
   flip in `Calendar`, `TimePicker`, `ImageLightbox`, `Sparkline` and
   `Spreadsheet`. In RTL, Left should move forward. The storybook offers
   `ar-EG`, so today it shows Arabic text in a left-to-right layout. This is
   the biggest gap, and the biggest job.
2. **Locale-aware date formatting for apps.** `formatDate` and
   `formatDateTime` default to `yyyy-MM-dd` and `HH:mm`. They take a date-fns
   `format` string but no locale, so month names are always English, and
   `formatTime` is always `HH:mm`. An app that shows a date in a table must
   write its own `Intl` code, while `llms.txt` tells
   agents not to do that for numbers. Add a `locale` option (and
   `dateStyle`/`timeStyle`), or a `useFormat()` hook that reads
   `LocaleProvider`.
3. **`lang` on translated content.** `LocaleProvider` does not set `lang`.
   Screen readers then read Norwegian texts with an English voice, if the
   page says `lang="en"`. Our own Next.js test app has `lang="en"` with
   `nb-NO` (`e2e/next/app/layout.tsx`). It has no `nbTexts`, so only the
   month and weekday names are Norwegian there, and `lang="en"` is right for
   its words. At least say in
   `llms.txt` that the app must set `<html lang>` (and `dir`). Maybe give
   `LocaleProvider` an `as` prop that renders an element with `lang`.
4. **Nynorsk (`nnTexts`).** Norwegian has two written forms. A Norwegian
   public sector app needs both. Small job: 74 strings.
5. **Search that ignores accents.** `Picker` and `Combobox` match with
   `toLocaleLowerCase`. `Malmo` does not find `Malmö`, `e` does not find `é`.
   `Intl.Collator(locale, { sensitivity: 'base' })`, or `normalize('NFD')`
   and removing marks, fixes it.
6. **Week numbers in `Calendar`.** Common in Norway, Sweden and Germany.
   date-fns has `getISOWeek`. A feature, not a locale bug, but people ask for
   it in these markets.
7. **Texts that follow the locale.** Setting `locale="nb-NO"` without
   `texts` gives Norwegian dates next to English buttons. This is by design
   (no language data in the bundle you did not ask for), and documented. A
   dev warning when the locale's language has no matching `texts` could
   catch it. Low priority.

## Out of scope

- **Other calendars** (Persian, Buddhist, Hijri). The grid is Gregorian on
  purpose (`calendar: 'gregory'`).
- **Other digits in fields.** `DatePicker` writes Latin digits, so the text
  can be read back. `Money` and `formatNumber` may still show Arabic digits
  for `ar`. That is fine for display.
- **Time zones.** Dates are local. Apps convert before they pass values in.
- **Formulas in the language of the sheet.** `Spreadsheet` formulas always
  use `.` for decimals and English function names. Excel in Norwegian uses
  `,` and `SUMMER`. Cells follow the locale, formulas do not. Documented.
- **Message formats beyond plurals** (gender, select, ICU MessageFormat).
  Texts stay plain strings with `{name}` and plural forms.
- **More text packs.** The library ships English and Norwegian. Apps write
  `ComponentTexts` for other languages. Nynorsk is the one exception above.
- **Loading the user's language.** `navigator.language` is not read, so the
  server and the browser agree. The app picks the locale.
- **Different CLDR data on server and browser.** Node and the browser can
  have different `Intl` data, which can make the server HTML differ. We
  can not fix that in the library. Fixed defaults keep the risk small
  when no locale is set.

## Suggested order

1. `NumberInput` thousands separators (data bug, silent).
2. `TimePicker` day period from `Intl`.
3. One fallback for numbers and money (pick English or Norwegian, use it
   everywhere, and say it in `llms.txt`). Moving away from `no`/`NOK` changes
   a documented default, so it is a breaking change: a major release (made
   by hand, only when the user asks), or keep `no` and only document it.
4. `Counter`, pagination, `Sparkline`: format numbers with the locale.
5. `lang`/`dir` guidance in `llms.txt`.
6. Locale option on `formatDate` and friends.
7. `nnTexts`, accent-free search.
8. RTL: first decide if we want it. If yes, move CSS to logical properties,
   flip icons and arrow keys, and test in `ar` and `he`. If no, say so in
   `llms.txt` and drop `ar-EG` from the storybook picker.
