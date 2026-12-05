import { createContext } from 'react';

/**
 * True when the calendar is in the date picker's popup. The popup is not
 * placed yet when the calendar first focuses a day, so scrolling to that
 * day would jump the page to the top. Not exported from the package.
 */
export const CalendarPopupContext = createContext(false);
