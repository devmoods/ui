// The accents of Latin, Greek and Cyrillic letters, once the letters are
// split from them with NFD. Marks in other scripts, like the dakuten in
// Japanese, change the letter, so they stay.
const accents = /[̀-ͯ]/g;

/**
 * Text made ready for search: lower case and without accents, so `cafe`
 * finds `Café`, `Malmo` finds `Malmö` and `a` finds `å`. Letters of their
 * own, like `ø` and `æ`, stay. Only for matching: show the original text.
 *
 * Lower case follows `locale`, or the language of the machine without one.
 * Pass a locale for text that the server renders too: in Turkish, `I` in
 * lower case is `ı`, so the server and the browser could disagree.
 */
export function searchText(text: string, locale?: string | string[]) {
  return text
    .normalize('NFD')
    .replace(accents, '')
    .normalize('NFC')
    .toLocaleLowerCase(locale);
}
