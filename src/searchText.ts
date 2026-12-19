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
 * lower case is `ı`, so the server and the browser could disagree. One tag
 * as a string is much faster than a list, so resolve a list once.
 */
export function searchText(text: string, locale?: string | string[]) {
  // Lower case first: in Turkish, `İ` is `i`, but without its dot it
  // would be `I`, which is `ı`.
  return text
    .toLocaleLowerCase(locale)
    .normalize('NFD')
    .replace(accents, '')
    .normalize('NFC');
}
