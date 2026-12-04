// The accents of Latin, Greek and Cyrillic letters, once the letters are
// split from them with NFD. Marks in other scripts, like the dakuten in
// Japanese, change the letter, so they stay.
const accents = /[̀-ͯ]/g;

/**
 * Text made ready for search: lower case and without accents, so `cafe`
 * finds `Café`, `Malmo` finds `Malmö` and `a` finds `å`. Letters of their
 * own, like `ø` and `æ`, stay. Only for matching: show the original text.
 */
export function searchText(text: string) {
  return text
    .normalize('NFD')
    .replace(accents, '')
    .normalize('NFC')
    .toLocaleLowerCase();
}
