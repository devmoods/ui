/**
 * A text with one form per plural category, like
 * `{ one: '{count} star', other: '{count} stars' }`. The form is picked from
 * `count` with the plural rules of the locale. A category that is left out
 * uses `other`.
 */
export interface PluralText extends Partial<
  Record<'zero' | 'one' | 'two' | 'few' | 'many', string>
> {
  other: string;
}

/**
 * The texts in the components. Names in `{}`, like `{count}`, are replaced
 * with values. Texts with a count also take a `PluralText`.
 *
 * The texts are only strings and plain objects, so they can come from a JSON
 * file or a Server Component.
 */
export interface ComponentTexts {
  /** The close button in `Alert`, `Toast`, `Modal` and `ImageLightbox`. */
  close: string;
  /** The name of `Loader` and of `CircularProgress` without a value. */
  loading: string;

  'calendar.label': string;
  'calendar.rangeLabel': string;
  'calendar.previousMonth': string;
  'calendar.nextMonth': string;
  /** Hidden text on the selected day. */
  'calendar.selected': string;
  /** Hidden text on the days of a range. */
  'calendar.rangeStart': string;
  'calendar.rangeEnd': string;
  'calendar.inRange': string;
  /** Hidden text on today. */
  'calendar.today': string;
  /** Hidden text on a day in the month before or after. */
  'calendar.outsideMonth': string;

  /** The option that uses what the user typed. Takes `{value}`. */
  'combobox.create': string;
  /** Shown when the list is long. Takes `{count}`. */
  'combobox.more': string | PluralText;

  // Added after 2.27, so optional (see the zoom texts of ImageLightbox).
  /** The name of the `CommandPalette` dialog. */
  'commandPalette.label'?: string;
  /** The search field of `CommandPalette`, without `placeholder`. */
  'commandPalette.placeholder'?: string;
  /** Shown in `CommandPalette` when no item matches. */
  'commandPalette.noResults'?: string;

  'counter.decrease': string;
  'counter.increase': string;

  'darkMode.label': string;
  'darkMode.toLight': string;
  'darkMode.toDark': string;

  'datePicker.choose': string;

  // Added after 2.27, so optional (see the zoom texts of ImageLightbox).
  /** The button that opens the calendar of `DateRangePicker`. */
  'dateRangePicker.choose'?: string;
  /** The button that clears the range of a `clearable` `DateRangePicker`. */
  'dateRangePicker.clear'?: string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The names of the two fields in `DateTimePicker`. */
  'dateTimePicker.date'?: string;
  'dateTimePicker.time'?: string;
  /** The button that empties a `clearable` `DateTimePicker`. */
  'dateTimePicker.clear'?: string;

  'dialog.confirm': string;
  'dialog.cancel': string;
  // Added after 2.31, so optional (see the zoom texts of ImageLightbox).
  /** Shown in `Dialog` and `useConfirm` when `onConfirm` fails. */
  'dialog.failed'?: string;

  'dropdownMenu.label': string;

  'errorBoundary.title': string;
  'errorBoundary.message': string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /**
   * Shown in `FileInput` for files that were left out. Take `{files}`, the
   * names of the first files, and `{count}`, how many there are.
   */
  'fileInput.wrongType'?: string | PluralText;
  /** Also takes `{size}`, the largest size, like "20 MB". */
  'fileInput.tooLarge'?: string | PluralText;
  /** Also takes `{max}`, how many files there was room for. */
  'fileInput.tooMany'?: string | PluralText;

  /** The name of the `ImageLightbox` dialog. */
  'imageLightbox.label': string;
  /** The alt text of an image without one. Takes `{number}` and `{total}`. */
  'imageLightbox.image': string;
  'imageLightbox.previous': string;
  'imageLightbox.next': string;
  /** The label of the thumbnail strip. */
  'imageLightbox.thumbnails': string;
  // Texts added after 2.27 are optional, so a dictionary made for an older
  // version still compiles. Without them, the texts of the library in the
  // language of the locale are used.
  /** The label of the zoom buttons, with `zoom` on. */
  'imageLightbox.zoom'?: string;
  'imageLightbox.zoomIn'?: string;
  'imageLightbox.zoomOut'?: string;
  /** The button that shows the zoom level. Takes `{zoom}`, like "200%". */
  'imageLightbox.resetZoom'?: string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The handle of a `Modal` with more than one size. It is on or off. */
  'modal.fullHeight'?: string;
  // Added after 2.31, so optional (see the zoom texts of ImageLightbox).
  /** The question of a `Modal` with `hasChanges`, before it closes. */
  'modal.discardTitle'?: string;
  'modal.discardDescription'?: string;
  /** The buttons of the question. The first one closes the modal. */
  'modal.discard'?: string;
  'modal.keepEditing'?: string;
  /** The button in the bar of `MobilePage` that goes back. */
  'mobilePage.back'?: string;
  // Added after 2.31, so optional.
  /** The name of a `MobileTabBar`, for screen readers. */
  'mobileTabBar.label'?: string;
  /**
   * The button that opens the menu of a `ListGroupItem` with `actions`. The
   * title of the row is read after it.
   */
  'listGroup.actions'?: string;
  /**
   * The button of a swipe that opens the menu, when a row has no room for all
   * of its `actions`.
   */
  'listGroup.more'?: string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The title of a `LoadError` without one, and its button. */
  'loadError.title'?: string;
  'loadError.tryAgain'?: string;
  /** Read by screen readers when a new try in `LoadError` fails. */
  'loadError.failedAgain'?: string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The name of the send button in `MessageInput`. */
  'messageInput.send'?: string;

  'pagination.page': string;
  /** The rows that are shown. Takes `{from}`, `{to}` and `{total}`. */
  'pagination.range': string;
  /** Takes `{count}`. */
  'pagination.perPage': string | PluralText;
  /** The options in `PaginationControlsRowLimitSelect`. Takes `{count}`. */
  'pagination.rows': string | PluralText;
  /** The name of `PaginationControlsRowLimitSelect`. */
  'pagination.rowLimit': string;

  /** Shown in `Picker` when nothing is chosen and there is no placeholder. */
  'picker.placeholder': string;
  /** The search field and empty result in `Picker` and `useActionSheet`. */
  'picker.search': string;
  'picker.noMatches': string;
  /** The button that clears the value of `Picker`. */
  'picker.clear': string;
  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** In a `Picker` that loads its options, before the user types. */
  'picker.typeToSearch'?: string;
  /** Shown when `Picker` fails to load its options, and the button under it. */
  'picker.failed'?: string;
  'picker.tryAgain'?: string;

  'rating.none': string;
  /** Takes `{count}`. */
  'rating.stars': string | PluralText;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The text of `ScrollToEndButton`. */
  'scrollToEndButton.latest'?: string;

  'searchInput.clear': string;

  'shareButton.share': string;
  /** The title of the dialog. Takes `{title}`. */
  'shareButton.title': string;
  'shareButton.link': string;
  'shareButton.copy': string;
  'shareButton.copied': string;

  /** The name of `HamburgerButton`, also in `ResponsiveSidebarAppLayout`. */
  'sidebar.menu': string;

  /** What screen readers hear for a `NotificationBadge` with `dot`. */
  'notificationBadge.new': string;
  /**
   * What screen readers hear for a `NotificationBadge` with a number. Takes
   * `{count}`, which is `99+` above `max`.
   */
  'notificationBadge.count': string | PluralText;

  /** Shown in `Sparkline` for a value that is not a number, like `NaN`. */
  'sparkline.noValue': string;

  /**
   * The trend of a `Stat`, for screen readers, as the arrow is only a
   * picture. `stat.good` and `stat.bad` take `{trend}`, one of the first
   * three.
   */
  'stat.up': string;
  'stat.down': string;
  'stat.flat': string;
  'stat.good': string;
  'stat.bad': string;

  /** The name of the grid in `Spreadsheet`. */
  'spreadsheet.label': string;
  /** The field with the address of the selected cells, like `B3`. */
  'spreadsheet.cellAddress': string;
  /** The field with the content or formula of the cell. */
  'spreadsheet.cellContent': string;
  /** The field in the cell while it is edited. Takes `{address}`. */
  'spreadsheet.editCell': string;
  /**
   * What screen readers say for the active cell. Takes `{value}` and
   * `{address}`, like `B3`.
   */
  'spreadsheet.cell': string;
  /**
   * Read by screen readers when more than one cell is selected. Takes
   * `{range}`, like `B2:C4`.
   */
  'spreadsheet.selected': string;
  /**
   * Read by screen readers when the keys change the width of a column.
   * Takes `{column}`, like `B`, and `{width}` in pixels.
   */
  'spreadsheet.columnWidth': string;
  /**
   * Read by screen readers when the user tries to change a locked cell.
   * Takes `{address}`, like `B2`.
   */
  'spreadsheet.readOnlyCell': string;
  /** The corner above the row numbers, which selects all cells. */
  'spreadsheet.selectAll': string;
  /** In the status bar, for the selected numbers. Take `{value}`. */
  'spreadsheet.sum': string;
  'spreadsheet.average': string;
  'spreadsheet.count': string;

  'tableFilter.title': string;

  // Added after 2.27, so optional (see the zoom texts of ImageLightbox).
  /** The button of `TableColumnMenu`, which shows and hides columns. */
  'tableColumns.label'?: string;
  /**
   * The checkbox in the header of `SmartTable` that selects all rows on
   * the page.
   */
  'tableSelection.selectPage'?: string;
  /**
   * The checkbox on a row of `SmartTable`. Screen readers read it before
   * the text in the first column, like "Select Anna".
   */
  'tableSelection.selectRow'?: string;

  /**
   * Read by screen readers on a sort column after the first. Takes
   * `{priority}`.
   */
  'tableSort.ascending': string;
  'tableSort.descending': string;

  /** The button in the preview of a theme. */
  'themePicker.button': string;

  'timePicker.choose': string;
  'timePicker.label': string;
  /** Above the hours in a 12-hour picker. */
  'timePicker.hour': string;
  /** Above the hours in a 24-hour picker. */
  'timePicker.hours': string;
  'timePicker.minutes': string;
  'timePicker.seconds': string;
  /** The name of the list with AM and PM. */
  'timePicker.period': string;
  'timePicker.clear': string;
  'timePicker.now': string;
  'timePicker.ok': string;

  // Added after 2.29, so optional (see the zoom texts of ImageLightbox).
  /** The name of an `UploadList` without a label. */
  'uploadList.label'?: string;
  /** The button that removes a file. Takes `{file}`, its name. */
  'uploadList.remove'?: string;
  /** Shown on a file that did not upload, when it has no `error`. */
  'uploadList.failed'?: string;
  'uploadList.tryAgain'?: string;
  'uploadList.uploading'?: string;
  /** While a file uploads. Takes `{percent}`, like "45%". */
  'uploadList.progress'?: string;
  'uploadList.done'?: string;
}

/** The English texts. They are the default. */
export const enTexts: Required<ComponentTexts> = {
  close: 'Close',
  loading: 'Loading',

  'calendar.label': 'Calendar',
  'calendar.rangeLabel': 'Date range',
  'calendar.previousMonth': 'Previous month',
  'calendar.nextMonth': 'Next month',
  'calendar.selected': 'selected',
  'calendar.rangeStart': 'range start',
  'calendar.rangeEnd': 'range end',
  'calendar.inRange': 'in range',
  'calendar.today': 'today',
  'calendar.outsideMonth': 'outside current month',

  'combobox.create': 'Use {value}',
  'combobox.more': '{count} more. Type to narrow the list.',

  'commandPalette.label': 'Commands',
  'commandPalette.placeholder': 'Type a command or search',
  'commandPalette.noResults': 'No results',

  'counter.decrease': 'Decrease',
  'counter.increase': 'Increase',

  'darkMode.label': 'Dark mode',
  'darkMode.toLight': 'Switch to light mode',
  'darkMode.toDark': 'Switch to dark mode',

  'datePicker.choose': 'Choose date',

  'dateRangePicker.choose': 'Choose dates',
  'dateRangePicker.clear': 'Clear dates',

  'dateTimePicker.date': 'Date',
  'dateTimePicker.time': 'Time',
  'dateTimePicker.clear': 'Clear date and time',

  'dialog.confirm': 'Confirm',
  'dialog.cancel': 'Cancel',
  'dialog.failed': 'Something went wrong. Try again.',

  'dropdownMenu.label': 'Menu',

  'errorBoundary.title': 'Error',
  'errorBoundary.message': 'An error occurred',

  'fileInput.wrongType': {
    one: '{files} is the wrong type of file',
    other: '{count} files are the wrong type: {files}',
  },
  'fileInput.tooLarge': {
    one: '{files} is larger than {size}',
    other: '{count} files are larger than {size}: {files}',
  },
  'fileInput.tooMany': {
    one: '{files} was not added. There was only room for {max}.',
    other:
      '{count} files were not added, as there was only room for {max}: {files}',
  },

  'imageLightbox.label': 'Image viewer',
  'imageLightbox.image': 'Image {number} of {total}',
  'imageLightbox.previous': 'Previous image',
  'imageLightbox.next': 'Next image',
  'imageLightbox.thumbnails': 'Images',
  'imageLightbox.zoom': 'Zoom',
  'imageLightbox.zoomIn': 'Zoom in',
  'imageLightbox.zoomOut': 'Zoom out',
  'imageLightbox.resetZoom': 'Reset zoom ({zoom})',

  'modal.fullHeight': 'Full height',
  'modal.discardTitle': 'Close without saving?',
  'modal.discardDescription': 'Your changes will be lost.',
  'modal.discard': 'Close without saving',
  'modal.keepEditing': 'Keep editing',
  'mobilePage.back': 'Back',
  'mobileTabBar.label': 'Main pages',
  'listGroup.actions': 'Actions',
  'listGroup.more': 'More',

  'loadError.title': 'Could not load the content',
  'loadError.tryAgain': 'Try again',
  'loadError.failedAgain': 'It failed again',

  'messageInput.send': 'Send',

  'pagination.page': 'Page',
  'pagination.range': '{from} to {to} of {total}',
  'pagination.perPage': '{count} per page',
  'pagination.rows': { one: '{count} row', other: '{count} rows' },
  'pagination.rowLimit': 'Rows per page',

  'picker.placeholder': 'Choose',
  'picker.search': 'Search',
  'picker.noMatches': 'No matches',
  'picker.clear': 'Clear',
  'picker.typeToSearch': 'Type to search',
  'picker.failed': 'Could not load the options',
  'picker.tryAgain': 'Try again',
  'rating.none': 'No rating',
  'rating.stars': { one: '{count} star', other: '{count} stars' },

  'scrollToEndButton.latest': 'Latest',

  'searchInput.clear': 'Clear search',

  'shareButton.share': 'Share',
  'shareButton.title': 'Share {title}',
  'shareButton.link': 'Link',
  'shareButton.copy': 'Copy URL',
  'shareButton.copied': 'Copied!',

  'sidebar.menu': 'Menu',

  'notificationBadge.new': 'New',
  'notificationBadge.count': { one: '{count} new', other: '{count} new' },

  'sparkline.noValue': 'No value',

  'stat.up': 'Up',
  'stat.down': 'Down',
  'stat.flat': 'No change',
  'stat.good': '{trend}, good',
  'stat.bad': '{trend}, bad',

  'spreadsheet.label': 'Spreadsheet',
  'spreadsheet.cellAddress': 'Cell address',
  'spreadsheet.cellContent': 'Cell content',
  'spreadsheet.editCell': 'Edit {address}',
  'spreadsheet.cell': '{value} {address}',
  'spreadsheet.selected': '{range} selected',
  'spreadsheet.columnWidth': 'Column {column}, {width} pixels wide',
  'spreadsheet.readOnlyCell': '{address} is read only',
  'spreadsheet.selectAll': 'Select all',
  'spreadsheet.sum': 'Sum: {value}',
  'spreadsheet.average': 'Average: {value}',
  'spreadsheet.count': 'Count: {value}',

  'tableFilter.title': 'Filters',

  'tableColumns.label': 'Columns',
  'tableSelection.selectPage': 'Select all rows on this page',
  'tableSelection.selectRow': 'Select',

  'tableSort.ascending': 'sorted ascending, priority {priority}',
  'tableSort.descending': 'sorted descending, priority {priority}',

  'themePicker.button': 'Button',

  'timePicker.choose': 'Choose time',
  'timePicker.label': 'Time picker',
  'timePicker.hour': 'Hour',
  'timePicker.hours': 'HH',
  'timePicker.minutes': 'MM',
  'timePicker.seconds': 'SS',
  'timePicker.period': 'Period',
  'timePicker.clear': 'Clear',
  'timePicker.now': 'Now',
  'timePicker.ok': 'OK',

  'uploadList.label': 'Files',
  'uploadList.remove': 'Remove {file}',
  'uploadList.failed': 'Could not upload the file',
  'uploadList.tryAgain': 'Try again',
  'uploadList.uploading': 'Uploading',
  'uploadList.progress': 'Uploading, {percent}',
  'uploadList.done': 'Uploaded',
};

/** The texts in Norwegian (bokmål). */
export const nbTexts: Required<ComponentTexts> = {
  close: 'Lukk',
  loading: 'Laster',

  'calendar.label': 'Kalender',
  'calendar.rangeLabel': 'Datoperiode',
  'calendar.previousMonth': 'Forrige måned',
  'calendar.nextMonth': 'Neste måned',
  'calendar.selected': 'valgt',
  'calendar.rangeStart': 'start på perioden',
  'calendar.rangeEnd': 'slutt på perioden',
  'calendar.inRange': 'i perioden',
  'calendar.today': 'i dag',
  'calendar.outsideMonth': 'utenfor denne måneden',

  'combobox.create': 'Bruk {value}',
  'combobox.more': '{count} til. Skriv for å begrense listen.',

  'commandPalette.label': 'Kommandoer',
  'commandPalette.placeholder': 'Skriv en kommando eller søk',
  'commandPalette.noResults': 'Ingen treff',

  'counter.decrease': 'Reduser',
  'counter.increase': 'Øk',

  'darkMode.label': 'Mørk modus',
  'darkMode.toLight': 'Bytt til lys modus',
  'darkMode.toDark': 'Bytt til mørk modus',

  'datePicker.choose': 'Velg dato',

  'dateRangePicker.choose': 'Velg datoer',
  'dateRangePicker.clear': 'Tøm datoene',

  'dateTimePicker.date': 'Dato',
  'dateTimePicker.time': 'Klokkeslett',
  'dateTimePicker.clear': 'Tøm dato og klokkeslett',

  'dialog.confirm': 'Bekreft',
  'dialog.cancel': 'Avbryt',
  'dialog.failed': 'Noe gikk galt. Prøv igjen.',

  'dropdownMenu.label': 'Meny',

  'errorBoundary.title': 'Feil',
  'errorBoundary.message': 'Det oppstod en feil',

  'fileInput.wrongType': {
    one: '{files} er feil type fil',
    other: '{count} filer er av feil type: {files}',
  },
  'fileInput.tooLarge': {
    one: '{files} er større enn {size}',
    other: '{count} filer er større enn {size}: {files}',
  },
  'fileInput.tooMany': {
    one: '{files} ble ikke lagt til. Det var bare plass til {max}.',
    other:
      '{count} filer ble ikke lagt til, siden det bare var plass til {max}: {files}',
  },

  'imageLightbox.label': 'Bildevisning',
  'imageLightbox.image': 'Bilde {number} av {total}',
  'imageLightbox.previous': 'Forrige bilde',
  'imageLightbox.next': 'Neste bilde',
  'imageLightbox.thumbnails': 'Bilder',
  'imageLightbox.zoom': 'Zoom',
  'imageLightbox.zoomIn': 'Zoom inn',
  'imageLightbox.zoomOut': 'Zoom ut',
  'imageLightbox.resetZoom': 'Tilbakestill zoom ({zoom})',

  'modal.fullHeight': 'Full høyde',
  'modal.discardTitle': 'Lukke uten å lagre?',
  'modal.discardDescription': 'Endringene dine går tapt.',
  'modal.discard': 'Lukk uten å lagre',
  'modal.keepEditing': 'Fortsett å redigere',
  'mobilePage.back': 'Tilbake',
  'mobileTabBar.label': 'Hovedsider',
  'listGroup.actions': 'Handlinger',
  'listGroup.more': 'Mer',

  'loadError.title': 'Kunne ikke laste innholdet',
  'loadError.tryAgain': 'Prøv igjen',
  'loadError.failedAgain': 'Det feilet igjen',

  'messageInput.send': 'Send',

  'pagination.page': 'Side',
  'pagination.range': '{from} til {to} av {total}',
  'pagination.perPage': '{count} per side',
  'pagination.rows': { one: '{count} rad', other: '{count} rader' },
  'pagination.rowLimit': 'Rader per side',

  'picker.placeholder': 'Velg',
  'picker.search': 'Søk',
  'picker.noMatches': 'Ingen treff',
  'picker.clear': 'Tøm',
  'picker.typeToSearch': 'Skriv for å søke',
  'picker.failed': 'Kunne ikke laste valgene',
  'picker.tryAgain': 'Prøv igjen',
  'rating.none': 'Ingen vurdering',
  'rating.stars': { one: '{count} stjerne', other: '{count} stjerner' },

  'scrollToEndButton.latest': 'Nyeste',

  'searchInput.clear': 'Tøm søket',

  'shareButton.share': 'Del',
  'shareButton.title': 'Del {title}',
  'shareButton.link': 'Lenke',
  'shareButton.copy': 'Kopier lenken',
  'shareButton.copied': 'Kopiert!',

  'sidebar.menu': 'Meny',

  'notificationBadge.new': 'Nytt',
  'notificationBadge.count': { one: '{count} ny', other: '{count} nye' },

  'sparkline.noValue': 'Ingen verdi',

  'stat.up': 'Opp',
  'stat.down': 'Ned',
  'stat.flat': 'Uendret',
  'stat.good': '{trend}, bra',
  'stat.bad': '{trend}, dårlig',

  'spreadsheet.label': 'Regneark',
  'spreadsheet.cellAddress': 'Celleadresse',
  'spreadsheet.cellContent': 'Celleinnhold',
  'spreadsheet.editCell': 'Rediger {address}',
  'spreadsheet.cell': '{value} {address}',
  'spreadsheet.selected': '{range} merket',
  'spreadsheet.columnWidth': 'Kolonne {column}, {width} piksler bred',
  'spreadsheet.readOnlyCell': '{address} kan ikke endres',
  'spreadsheet.selectAll': 'Merk alt',
  'spreadsheet.sum': 'Sum: {value}',
  'spreadsheet.average': 'Gjennomsnitt: {value}',
  'spreadsheet.count': 'Antall: {value}',

  'tableFilter.title': 'Filtre',

  'tableColumns.label': 'Kolonner',
  'tableSelection.selectPage': 'Velg alle rader på denne siden',
  'tableSelection.selectRow': 'Velg',

  'tableSort.ascending': 'sortert stigende, prioritet {priority}',
  'tableSort.descending': 'sortert synkende, prioritet {priority}',

  'themePicker.button': 'Knapp',

  'timePicker.choose': 'Velg klokkeslett',
  'timePicker.label': 'Klokkeslett',
  'timePicker.hour': 'Time',
  'timePicker.hours': 'TT',
  'timePicker.minutes': 'MM',
  'timePicker.seconds': 'SS',
  'timePicker.period': 'Del av døgnet',
  'timePicker.clear': 'Tøm',
  'timePicker.now': 'Nå',
  'timePicker.ok': 'OK',

  'uploadList.label': 'Filer',
  'uploadList.remove': 'Fjern {file}',
  'uploadList.failed': 'Kunne ikke laste opp filen',
  'uploadList.tryAgain': 'Prøv igjen',
  'uploadList.uploading': 'Laster opp',
  'uploadList.progress': 'Laster opp, {percent}',
  'uploadList.done': 'Lastet opp',
};

/** The texts in Norwegian (nynorsk). */
export const nnTexts: Required<ComponentTexts> = {
  close: 'Lukk',
  loading: 'Lastar',

  'calendar.label': 'Kalender',
  'calendar.rangeLabel': 'Datoperiode',
  'calendar.previousMonth': 'Førre månad',
  'calendar.nextMonth': 'Neste månad',
  'calendar.selected': 'vald',
  'calendar.rangeStart': 'start på perioden',
  'calendar.rangeEnd': 'slutt på perioden',
  'calendar.inRange': 'i perioden',
  'calendar.today': 'i dag',
  'calendar.outsideMonth': 'utanfor denne månaden',

  'combobox.create': 'Bruk {value}',
  'combobox.more': '{count} til. Skriv for å avgrense lista.',

  'commandPalette.label': 'Kommandoar',
  'commandPalette.placeholder': 'Skriv ein kommando eller søk',
  'commandPalette.noResults': 'Ingen treff',

  'counter.decrease': 'Reduser',
  'counter.increase': 'Auk',

  'darkMode.label': 'Mørk modus',
  'darkMode.toLight': 'Byt til lys modus',
  'darkMode.toDark': 'Byt til mørk modus',

  'datePicker.choose': 'Vel dato',

  'dateRangePicker.choose': 'Vel datoar',
  'dateRangePicker.clear': 'Tøm datoane',

  'dateTimePicker.date': 'Dato',
  'dateTimePicker.time': 'Klokkeslett',
  'dateTimePicker.clear': 'Tøm dato og klokkeslett',

  'dialog.confirm': 'Stadfest',
  'dialog.cancel': 'Avbryt',
  'dialog.failed': 'Noko gjekk gale. Prøv igjen.',

  'dropdownMenu.label': 'Meny',

  'errorBoundary.title': 'Feil',
  'errorBoundary.message': 'Det oppstod ein feil',

  'fileInput.wrongType': {
    one: '{files} er feil type fil',
    other: '{count} filer er av feil type: {files}',
  },
  'fileInput.tooLarge': {
    one: '{files} er større enn {size}',
    other: '{count} filer er større enn {size}: {files}',
  },
  'fileInput.tooMany': {
    one: '{files} vart ikkje lagd til. Det var berre plass til {max}.',
    other:
      '{count} filer vart ikkje lagde til, sidan det berre var plass til {max}: {files}',
  },

  'imageLightbox.label': 'Biletvising',
  'imageLightbox.image': 'Bilete {number} av {total}',
  'imageLightbox.previous': 'Førre bilete',
  'imageLightbox.next': 'Neste bilete',
  'imageLightbox.thumbnails': 'Bilete',
  'imageLightbox.zoom': 'Zoom',
  'imageLightbox.zoomIn': 'Zoom inn',
  'imageLightbox.zoomOut': 'Zoom ut',
  'imageLightbox.resetZoom': 'Tilbakestill zoom ({zoom})',

  'modal.fullHeight': 'Full høgd',
  'modal.discardTitle': 'Lukke utan å lagre?',
  'modal.discardDescription': 'Endringane dine går tapt.',
  'modal.discard': 'Lukk utan å lagre',
  'modal.keepEditing': 'Hald fram å redigere',
  'mobilePage.back': 'Tilbake',
  'mobileTabBar.label': 'Hovudsider',
  'listGroup.actions': 'Handlingar',
  'listGroup.more': 'Meir',

  'loadError.title': 'Kunne ikkje laste innhaldet',
  'loadError.tryAgain': 'Prøv igjen',
  'loadError.failedAgain': 'Det feila igjen',

  'messageInput.send': 'Send',

  'pagination.page': 'Side',
  'pagination.range': '{from} til {to} av {total}',
  'pagination.perPage': '{count} per side',
  'pagination.rows': { one: '{count} rad', other: '{count} rader' },
  'pagination.rowLimit': 'Rader per side',

  'picker.placeholder': 'Vel',
  'picker.search': 'Søk',
  'picker.noMatches': 'Ingen treff',
  'picker.clear': 'Tøm',
  'picker.typeToSearch': 'Skriv for å søkje',
  'picker.failed': 'Kunne ikkje laste vala',
  'picker.tryAgain': 'Prøv igjen',
  'rating.none': 'Inga vurdering',
  'rating.stars': { one: '{count} stjerne', other: '{count} stjerner' },

  'scrollToEndButton.latest': 'Nyaste',

  'searchInput.clear': 'Tøm søket',

  'shareButton.share': 'Del',
  'shareButton.title': 'Del {title}',
  'shareButton.link': 'Lenkje',
  'shareButton.copy': 'Kopier lenkja',
  'shareButton.copied': 'Kopiert!',

  'sidebar.menu': 'Meny',

  'notificationBadge.new': 'Nytt',
  'notificationBadge.count': { one: '{count} ny', other: '{count} nye' },

  'sparkline.noValue': 'Ingen verdi',

  'stat.up': 'Opp',
  'stat.down': 'Ned',
  'stat.flat': 'Uendra',
  'stat.good': '{trend}, bra',
  'stat.bad': '{trend}, dårleg',

  'spreadsheet.label': 'Rekneark',
  'spreadsheet.cellAddress': 'Celleadresse',
  'spreadsheet.cellContent': 'Celleinnhald',
  'spreadsheet.editCell': 'Rediger {address}',
  'spreadsheet.cell': '{value} {address}',
  'spreadsheet.selected': '{range} merkt',
  'spreadsheet.columnWidth': 'Kolonne {column}, {width} pikslar brei',
  'spreadsheet.readOnlyCell': '{address} kan ikkje endrast',
  'spreadsheet.selectAll': 'Merk alt',
  'spreadsheet.sum': 'Sum: {value}',
  'spreadsheet.average': 'Gjennomsnitt: {value}',
  'spreadsheet.count': 'Tal: {value}',

  'tableFilter.title': 'Filter',

  'tableColumns.label': 'Kolonnar',
  'tableSelection.selectPage': 'Vel alle radene på denne sida',
  'tableSelection.selectRow': 'Vel',

  'tableSort.ascending': 'sortert stigande, prioritet {priority}',
  'tableSort.descending': 'sortert synkande, prioritet {priority}',

  'themePicker.button': 'Knapp',

  'timePicker.choose': 'Vel klokkeslett',
  'timePicker.label': 'Klokkeslett',
  'timePicker.hour': 'Time',
  'timePicker.hours': 'TT',
  'timePicker.minutes': 'MM',
  'timePicker.seconds': 'SS',
  'timePicker.period': 'Del av døgnet',
  'timePicker.clear': 'Tøm',
  'timePicker.now': 'No',
  'timePicker.ok': 'OK',

  'uploadList.label': 'Filer',
  'uploadList.remove': 'Fjern {file}',
  'uploadList.failed': 'Kunne ikkje laste opp fila',
  'uploadList.tryAgain': 'Prøv igjen',
  'uploadList.uploading': 'Lastar opp',
  'uploadList.progress': 'Lastar opp, {percent}',
  'uploadList.done': 'Lasta opp',
};
